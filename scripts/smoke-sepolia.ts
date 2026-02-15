import fs from "node:fs";
import path from "node:path";
import hre from "hardhat";
import { ZeroHash, parseUnits } from "ethers";

type Deployment = {
  chainId: string;
  deployer: string;
  collateral: `0x${string}`;
  market: `0x${string}`;
};

async function main() {
  const deploymentPath = path.join(process.cwd(), "app", "config", "deployment.json");
  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8")) as Deployment;

  const { ethers } = hre;
  const [signer] = await ethers.getSigners();
  const signerAddress = await signer.getAddress();

  console.log("Smoke test signer:", signerAddress);
  console.log("Market:", deployment.market);
  console.log("Collateral:", deployment.collateral);

  const market = await ethers.getContractAt("SwipePredictionMarket", deployment.market, signer);
  const collateral = await ethers.getContractAt("MockUSDC", deployment.collateral, signer);

  const owner = await market.owner();
  if (owner.toLowerCase() !== signerAddress.toLowerCase()) {
    throw new Error(`Signer is not owner. Owner=${owner}, signer=${signerAddress}`);
  }

  const nextMarketIdBefore = await market.nextMarketId();
  console.log("nextMarketId(before):", nextMarketIdBefore.toString());

  const mintAmount = parseUnits("20", 6);
  const approveAmount = parseUnits("20", 6);
  const depositAmount = parseUnits("10", 6);
  const buyAmount = parseUnits("2", 6);

  const mintTx = await collateral.mint(signerAddress, mintAmount);
  await mintTx.wait();
  console.log("mint tx:", mintTx.hash);

  const approveTx = await collateral.approve(deployment.market, approveAmount);
  await approveTx.wait();
  console.log("approve tx:", approveTx.hash);

  const depositTx = await market.deposit(depositAmount);
  await depositTx.wait();
  console.log("deposit tx:", depositTx.hash);

  const closesAt = Math.floor(Date.now() / 1000) + 3600 * 24 * 2;
  const createTx = await market.createMarket("Smoke test market: Will ETH stay above $2500 this week?", closesAt);
  await createTx.wait();
  console.log("create tx:", createTx.hash);

  const createdMarketId = nextMarketIdBefore;
  const buyTx = await market.buyYes(createdMarketId, buyAmount);
  await buyTx.wait();
  console.log("buyYes tx:", buyTx.hash);

  const resolveTx = await market.resolveMarket(createdMarketId, 1, ZeroHash);
  await resolveTx.wait();
  console.log("resolve tx:", resolveTx.hash);

  const [walletBalance, yesStake, marketData] = await Promise.all([
    market.walletBalance(signerAddress),
    market.yesStake(createdMarketId, signerAddress),
    market.markets(createdMarketId)
  ]);

  console.log("walletBalance(after):", walletBalance.toString());
  console.log("yesStake(after):", yesStake.toString());
  console.log("market.resolved:", marketData.resolved, "market.outcome:", marketData.outcome.toString());

  if (!marketData.resolved) {
    throw new Error("Smoke test failed: created market not resolved.");
  }

  console.log("Smoke test completed successfully.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
