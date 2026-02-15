import fs from "node:fs";
import path from "node:path";
import hre from "hardhat";

async function main() {
  const { ethers } = hre;
  const [deployer] = await ethers.getSigners();

  const mockFactory = await ethers.getContractFactory("MockUSDC");
  const mock = await mockFactory.deploy();
  await mock.waitForDeployment();

  const marketFactory = await ethers.getContractFactory("SwipePredictionMarket");
  const market = await marketFactory.deploy(await deployer.getAddress(), await mock.getAddress());
  await market.waitForDeployment();

  const output = {
    chainId: (await deployer.provider.getNetwork()).chainId.toString(),
    deployer: await deployer.getAddress(),
    collateral: await mock.getAddress(),
    market: await market.getAddress()
  };

  const outPath = path.join(process.cwd(), "app", "config", "deployment.json");
  fs.writeFileSync(outPath, JSON.stringify(output, null, 2));

  console.log("Deployment complete");
  console.log(output);
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
