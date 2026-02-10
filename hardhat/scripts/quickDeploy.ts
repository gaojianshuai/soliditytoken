import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("\n🚀 开始部署 TokenFactory...\n");
  console.log("部署账户:", deployer.address);
  
  const balance = await deployer.getBalance();
  console.log("账户余额:", ethers.formatEther(balance), "ETH\n");

  const Factory = await ethers.getContractFactory("TokenFactory");
  console.log("正在部署合约...");
  const factory = await Factory.deploy();
  await factory.waitForDeployment();

  const address = await factory.getAddress();
  const network = await ethers.provider.getNetwork();
  
  console.log("\n✅ 部署成功！\n");
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━");
  console.log("📋 请复制以下信息到前端配置：\n");
  console.log(`网络 Chain ID: ${network.chainId.toString()}`);
  console.log(`工厂合约地址: ${address}\n`);
  console.log("━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n");
  console.log("📝 下一步：");
  console.log("1. 打开 app/src/lib/factoryAddresses.ts");
  console.log(`2. 添加：${network.chainId.toString()}: "${address}"`);
  console.log("3. 重启前端开发服务器\n");
}

main().catch((error) => {
  console.error("❌ 部署失败:", error);
  process.exitCode = 1;
});
