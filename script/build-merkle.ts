import { keccak256, encodePacked } from "viem";

type Payout = {
  marketId: bigint;
  wallet: `0x${string}`;
  amount: bigint;
};

function leafOf(item: Payout): `0x${string}` {
  return keccak256(
    encodePacked(["uint256", "address", "uint256"], [item.marketId, item.wallet, item.amount])
  );
}

function hashPair(a: `0x${string}`, b: `0x${string}`): `0x${string}` {
  const [x, y] = a.toLowerCase() < b.toLowerCase() ? [a, b] : [b, a];
  return keccak256(encodePacked(["bytes32", "bytes32"], [x, y]));
}

function rootFromLeaves(leaves: `0x${string}`[]): `0x${string}` {
  if (leaves.length === 0) {
    throw new Error("No leaves");
  }

  let layer = [...leaves];
  while (layer.length > 1) {
    const next: `0x${string}`[] = [];
    for (let i = 0; i < layer.length; i += 2) {
      const left = layer[i];
      const right = layer[i + 1] ?? layer[i];
      next.push(hashPair(left, right));
    }
    layer = next;
  }

  return layer[0];
}

const payouts: Payout[] = [
  {
    marketId: 1n,
    wallet: "0xBEEF000000000000000000000000000000000001",
    amount: 120_000000n
  },
  {
    marketId: 1n,
    wallet: "0xBEEF000000000000000000000000000000000002",
    amount: 80_000000n
  }
];

const leaves = payouts.map(leafOf);
const root = rootFromLeaves(leaves);

console.log({ root, leaves, payouts });
