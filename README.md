# Swipe Prediction Market (Real On-Chain MVP)

Dating-app style prediction market:
- Swipe left => buy NO
- Swipe right => buy YES

This version is real contract-backed (no local mock ledger).

## Features

- Wallet connect (MetaMask/injected)
- In-app collateral wallet on-chain (`deposit`, `withdraw`)
- Admin creates markets on-chain
- Users buy YES/NO on-chain
- Admin resolves markets with Merkle root on-chain
- Users claim payouts on-chain with Merkle proof

## Contracts

- `contracts/MockUSDC.sol`
- `contracts/SwipePredictionMarket.sol`

## Frontend

- Next.js app under `app/`
- Reads/writes blockchain state through `wagmi` + `viem`

## Quick Start (Local Real Chain)

1. Install

```bash
npm install --legacy-peer-deps
```

2. Start local chain (terminal 1)

```bash
npm run chain
```

3. Deploy contracts (terminal 2)

```bash
npm run compile:contracts
npm run deploy:local
```

This writes deployed addresses to:
- `app/config/deployment.json`

4. Start app (terminal 2)

```bash
npm run dev
```

5. In MetaMask

- Add network `http://127.0.0.1:8545` chainId `31337`
- Import one of Hardhat test private keys from `npm run chain` output

Then use app:
- `Profile` -> `Faucet Mint` to mint test USDC
- `Deposit` into in-app wallet
- `Predict` to buy YES/NO
- Admin wallet opens `Admin Console` to `CREATE`/`RESOLVE`

## Sepolia Deploy

Set env vars:
- `SEPOLIA_RPC_URL`
- `PRIVATE_KEY`

Then:

```bash
npm run compile:contracts
npm run deploy:sepolia
```

Set frontend env if needed:
- `NEXT_PUBLIC_MARKET_ADDRESS`
- `NEXT_PUBLIC_COLLATERAL_ADDRESS`
- `NEXT_PUBLIC_SEPOLIA_RPC_URL`

## Merkle settlement

Admin resolves with a Merkle root.
Users claim via:
- `claim(marketId, amount, proof)`

A helper example exists at:
- `script/build-merkle.ts`

## Notes

- This is real on-chain state and tx execution.
- For production, add robust oracle/dispute/compliance controls.
