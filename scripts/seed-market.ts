import hre from "hardhat";

async function main() {
  const { ethers } = hre;
  const marketAddress = process.env.MARKET_ADDRESS;
  if (!marketAddress) {
    throw new Error("Missing MARKET_ADDRESS env var");
  }

  const market = await ethers.getContractAt("SwipePredictionMarket", marketAddress);
  const closeTs = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 3;
  const tx = await market.createMarket("Will BTC trade above $125,000 by Feb 28, 2026 UTC?", closeTs);
  await tx.wait();
  console.log("Seed market created", tx.hash);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
