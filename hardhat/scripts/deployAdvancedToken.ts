import { ethers } from "hardhat";
import { appendDeployment } from "./indexWriter";

/**
 * 部署 LaunchTokenAdvanced（Burn + 白名单 + AccessControl + Pausable）。
 *
 * 使用方式：
 * npx hardhat run scripts/deployAdvancedToken.ts --network sepolia
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying LaunchTokenAdvanced with account:", deployer.address);
  console.log("Deployer balance:", ethers.formatEther(await deployer.getBalance()), "ETH");

  // TODO: 根据项目需要修改参数
  const name = "Advanced Launch Token";
  const symbol = "ALT";
  const decimals = 18;
  const initialSupply = 1_000_000n;
  const owner = deployer.address; // 也可以填多签或 TimelockController 地址

  const Token = await ethers.getContractFactory("LaunchTokenAdvanced");
  const token = await Token.deploy(name, symbol, decimals, initialSupply, owner);

  await token.waitForDeployment();
  const address = await token.getAddress();

  console.log("LaunchTokenAdvanced deployed to:", address);
  const network = await ethers.provider.getNetwork();
  console.log("Network chainId:", network.chainId.toString());

  appendDeployment({
    network: network.name || "unknown",
    chainId: network.chainId.toString(),
    kind: "advanced-token",
    address,
    meta: {
      name,
      symbol,
      decimals,
      initialSupply,
      owner,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

