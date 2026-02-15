"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  formatUnits,
  isAddress,
  parseUnits,
  type Address,
  type Hex,
  zeroHash
} from "viem";
import { useAccount, useConnect, useDisconnect, usePublicClient, useWalletClient } from "wagmi";
import { sepolia } from "wagmi/chains";
import { COLLATERAL_ADDRESS, MARKET_ADDRESS } from "@/app/lib/deployment";
import { ERC20_ABI, SWIPE_MARKET_ABI, ZERO_ADDRESS } from "@/app/lib/contracts";
import { Market, Outcome, Position } from "@/app/lib/types";

interface AppContextValue {
  connectedWallet: string | null;
  connectedChainId: number | null;
  walletTokenBalanceUsd: number;
  balanceUsd: number;
  markets: Market[];
  positions: Position[];
  isAdmin: boolean;
  adminAddress: string | null;
  isLoading: boolean;
  contractReady: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
  refresh: () => Promise<void>;
  deposit: (amount: number) => Promise<string | null>;
  withdraw: (amount: number) => Promise<string | null>;
  placeBet: (marketId: bigint, side: Outcome, stakeUsd: number) => Promise<string | null>;
  createMarket: (question: string, closesAt: string) => Promise<string | null>;
  resolveMarket: (marketId: bigint, outcome: Outcome, merkleRoot: string) => Promise<string | null>;
  claim: (marketId: bigint, amountUsd: number, proofCsv: string) => Promise<string | null>;
  faucet: (amount: number) => Promise<string | null>;
}

const AppContext = createContext<AppContextValue | null>(null);

function parseOutcome(raw: number): Outcome | null {
  if (raw === 1) return "YES";
  if (raw === 2) return "NO";
  return null;
}

function toUsdNumber(amount: bigint): number {
  return Number(formatUnits(amount, 6));
}

function parseProofCsv(value: string): Hex[] {
  if (!value.trim()) return [];
  return value
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => part as Hex);
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { address, chainId } = useAccount();
  const { connectAsync, connectors } = useConnect();
  const { disconnect } = useDisconnect();
  const publicClient = usePublicClient({ chainId: sepolia.id });
  const { data: walletClient } = useWalletClient();

  const [markets, setMarkets] = useState<Market[]>([]);
  const [positions, setPositions] = useState<Position[]>([]);
  const [walletTokenBalanceUsd, setWalletTokenBalanceUsd] = useState(0);
  const [balanceUsd, setBalanceUsd] = useState(0);
  const [adminAddress, setAdminAddress] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const contractReady = isAddress(MARKET_ADDRESS) && MARKET_ADDRESS !== ZERO_ADDRESS && isAddress(COLLATERAL_ADDRESS) && COLLATERAL_ADDRESS !== ZERO_ADDRESS;

  const refresh = useCallback(async () => {
    if (!publicClient || !contractReady) {
      setMarkets([]);
      setPositions([]);
      setBalanceUsd(0);
      setWalletTokenBalanceUsd(0);
      setAdminAddress(null);
      return;
    }

    setIsLoading(true);
    try {
      const [owner, nextMarketIdRaw] = await Promise.all([
        publicClient.readContract({
          address: MARKET_ADDRESS,
          abi: SWIPE_MARKET_ABI,
          functionName: "owner"
        }),
        publicClient.readContract({
          address: MARKET_ADDRESS,
          abi: SWIPE_MARKET_ABI,
          functionName: "nextMarketId"
        })
      ]);

      setAdminAddress(owner);

      const nextMarketId = Number(nextMarketIdRaw);
      const marketReads = Array.from({ length: nextMarketId }, (_, index) =>
        publicClient.readContract({
          address: MARKET_ADDRESS,
          abi: SWIPE_MARKET_ABI,
          functionName: "markets",
          args: [BigInt(index)]
        })
      );

      const rawMarkets = await Promise.all(marketReads);

      const parsedMarkets: Market[] = rawMarkets
        .map((raw, idx) => ({
          id: BigInt(idx),
          question: raw[0],
          createdAt: raw[1],
          closesAt: raw[2],
          resolved: raw[3],
          outcome: parseOutcome(Number(raw[4])),
          yesPool: raw[5],
          noPool: raw[6],
          merkleRoot: raw[7]
        }))
        .filter((mkt) => mkt.question.trim().length > 0)
        .sort((a, b) => Number(b.id - a.id));

      setMarkets(parsedMarkets);

      if (!address) {
        setPositions([]);
        setBalanceUsd(0);
        setWalletTokenBalanceUsd(0);
        return;
      }

      const [inAppBalanceRaw, walletTokenRaw] = await Promise.all([
        publicClient.readContract({
          address: MARKET_ADDRESS,
          abi: SWIPE_MARKET_ABI,
          functionName: "walletBalance",
          args: [address]
        }),
        publicClient.readContract({
          address: COLLATERAL_ADDRESS,
          abi: ERC20_ABI,
          functionName: "balanceOf",
          args: [address]
        })
      ]);

      setBalanceUsd(toUsdNumber(inAppBalanceRaw));
      setWalletTokenBalanceUsd(toUsdNumber(walletTokenRaw));

      const positionReads = parsedMarkets.map(async (market) => {
        const [yesStake, noStake, claimed] = await Promise.all([
          publicClient.readContract({
            address: MARKET_ADDRESS,
            abi: SWIPE_MARKET_ABI,
            functionName: "yesStake",
            args: [market.id, address]
          }),
          publicClient.readContract({
            address: MARKET_ADDRESS,
            abi: SWIPE_MARKET_ABI,
            functionName: "noStake",
            args: [market.id, address]
          }),
          publicClient.readContract({
            address: MARKET_ADDRESS,
            abi: SWIPE_MARKET_ABI,
            functionName: "hasClaimed",
            args: [market.id, address]
          })
        ]);

        return {
          marketId: market.id,
          yesStake,
          noStake,
          claimed,
          resolved: market.resolved,
          outcome: market.outcome,
          question: market.question
        } satisfies Position;
      });

      const rawPositions = await Promise.all(positionReads);
      setPositions(rawPositions.filter((pos) => pos.yesStake > 0n || pos.noStake > 0n));
    } catch (error) {
      console.error("Failed to refresh on-chain state", error);
      setMarkets([]);
      setPositions([]);
      setBalanceUsd(0);
      setWalletTokenBalanceUsd(0);
    } finally {
      setIsLoading(false);
    }
  }, [publicClient, address, contractReady]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const connectWallet = async () => {
    const connector = connectors.find((item) => item.type === "injected") ?? connectors[0];
    if (!connector) {
      throw new Error("No injected wallet connector found. Install/enable MetaMask.");
    }

    const provider = await connector.getProvider();
    if (!provider) {
      throw new Error("MetaMask provider not detected. Open this site in a browser with MetaMask enabled.");
    }

    const ethereum = (window as Window & { ethereum?: { request: (args: { method: string }) => Promise<unknown> } }).ethereum;
    if (ethereum) {
      await ethereum.request({ method: "eth_requestAccounts" });
    }
    await connectAsync({ connector });
  };

  const disconnectWallet = () => {
    disconnect();
  };

  const waitTx = async (hash: Hex) => {
    if (!publicClient) return;
    await publicClient.waitForTransactionReceipt({ hash });
    await refresh();
  };

  const requireTxReady = () => {
    if (!contractReady) return "Set deployment addresses first (app/config/deployment.json or NEXT_PUBLIC_*).";
    if (!walletClient || !address || !publicClient) return "Connect wallet first.";
    return null;
  };

  const deposit = async (amount: number): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (amount <= 0) return "Amount must be greater than zero.";

    const amountUnits = parseUnits(amount.toString(), 6);

    const approveHash = await walletClient!.writeContract({
      address: COLLATERAL_ADDRESS,
      abi: ERC20_ABI,
      functionName: "approve",
      args: [MARKET_ADDRESS, amountUnits],
      account: address as Address,
      chain: walletClient!.chain
    });
    await waitTx(approveHash);

    const depositHash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: "deposit",
      args: [amountUnits],
      account: address as Address,
      chain: walletClient!.chain
    });
    await waitTx(depositHash);

    return null;
  };

  const withdraw = async (amount: number): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (amount <= 0) return "Amount must be greater than zero.";

    const hash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: "withdraw",
      args: [parseUnits(amount.toString(), 6)],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const placeBet = async (marketId: bigint, side: Outcome, stakeUsd: number): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (stakeUsd <= 0) return "Stake must be greater than zero.";

    const hash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: side === "YES" ? "buyYes" : "buyNo",
      args: [marketId, parseUnits(stakeUsd.toString(), 6)],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const createMarket = async (question: string, closesAt: string): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (!question.trim()) return "Question is required.";

    const ts = Math.floor(new Date(closesAt).getTime() / 1000);
    if (!Number.isFinite(ts) || ts <= 0) return "Invalid close date.";

    const hash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: "createMarket",
      args: [question.trim(), BigInt(ts)],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const resolveMarket = async (marketId: bigint, outcome: Outcome, merkleRoot: string): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    const cleanRoot = (merkleRoot.trim() || zeroHash) as Hex;
    if (!cleanRoot.startsWith("0x") || cleanRoot.length !== 66) return "Merkle root must be a 32-byte hex string.";

    const hash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: "resolveMarket",
      args: [marketId, outcome === "YES" ? 1 : 2, cleanRoot],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const claim = async (marketId: bigint, amountUsd: number, proofCsv: string): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (amountUsd <= 0) return "Claim amount must be greater than zero.";

    const hash = await walletClient!.writeContract({
      address: MARKET_ADDRESS,
      abi: SWIPE_MARKET_ABI,
      functionName: "claim",
      args: [marketId, parseUnits(amountUsd.toString(), 6), parseProofCsv(proofCsv)],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const faucet = async (amount: number): Promise<string | null> => {
    const err = requireTxReady();
    if (err) return err;
    if (amount <= 0) return "Amount must be greater than zero.";

    const hash = await walletClient!.writeContract({
      address: COLLATERAL_ADDRESS,
      abi: ERC20_ABI,
      functionName: "mint",
      args: [address as Address, parseUnits(amount.toString(), 6)],
      account: address as Address,
      chain: walletClient!.chain
    });

    await waitTx(hash);
    return null;
  };

  const value: AppContextValue = {
    connectedWallet: address ?? null,
    connectedChainId: chainId ?? null,
    walletTokenBalanceUsd,
    balanceUsd,
    markets,
    positions,
    isAdmin: !!address && !!adminAddress && address.toLowerCase() === adminAddress.toLowerCase(),
    adminAddress,
    isLoading,
    contractReady,
    connectWallet,
    disconnectWallet,
    refresh,
    deposit,
    withdraw,
    placeBet,
    createMarket,
    resolveMarket,
    claim,
    faucet
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
