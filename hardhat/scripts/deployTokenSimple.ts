#!/usr/bin/env node
/**
 * 超级简化版代币部署脚本
 * 用法：npx hardhat run scripts/deployTokenSimple.ts --network <network>
 * 
 * 只需要在 .env 中配置 PRIVATE_KEY，然后运行此脚本即可
 */

import { ethers } from "hardhat";

// 代币配置 - 在这里修改你的代币参数
const TOKEN_CONFIG = {
  name: "My Awesome Token",        // 代币名称
  symbol: "MAT",                   // 代币符号
  decimals: 18,                    // 小数位数
  initialSupply: "1000000",        // 初始发行量（不含小数位，例如 1000000 表示 1,000,000 个代币）
};

async function main() {
  console.log("\n🚀 ========================================");
  console.log("   一键代币部署工具 - 超级简化版");
  console.log("========================================\n");

  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  
  console.log("📋 当前配置：");
  console.log(`   部署账户: ${deployer.address}`);
  console.log(`   网络: ${network.name} (Chain ID: ${network.chainId})`);
  
  const balance = await deployer.getBalance();
  console.log(`   账户余额: ${ethers.formatEther(balance)} ETH\n`);

  if (balance === 0n) {
    console.log("⚠️  警告：账户余额为 0，无法支付 gas 费用！\n");
    console.log("💡 如果是测试网，请先获取测试币：");
    if (network.chainId === 11155111n) {
      console.log("   Sepolia: https://sepoliafaucet.com\n");
    }
    return;
  }

  // 使用配置的代币参数
  const { name, symbol, decimals, initialSupply } = TOKEN_CONFIG;
  const supplyBigInt = BigInt(initialSupply.replace(/,/g, "").replace(/_/g, "").trim());

  console.log("📊 代币信息：");
  console.log(`   名称: ${name}`);
  console.log(`   符号: ${symbol.toUpperCase()}`);
  console.log(`   小数位: ${decimals}`);
  console.log(`   发行量: ${initialSupply} (实际: ${initialSupply} * 10^${decimals})\n`);

  console.log("⏳ 正在部署代币合约...\n");

  try {
    const TokenFactory = await ethers.getContractFactory("LaunchToken");
    
    const token = await TokenFactory.deploy(
      name.trim(),
      symbol.trim().toUpperCase(),
      decimals,
      supplyBigInt,
      deployer.address
    );

    console.log("⏳ 等待交易确认...");
    await token.waitForDeployment();

    const tokenAddress = await token.getAddress();
    const deployTx = token.deploymentTransaction();
    const txHash = deployTx?.hash || "未知";

    console.log("\n✅ ========================================");
    console.log("   部署成功！");
    console.log("========================================\n");
    console.log("📍 合约地址：");
    console.log(`   ${tokenAddress}\n`);
    console.log("🔗 交易哈希：");
    console.log(`   ${txHash}\n`);

    // 根据网络显示浏览器链接
    if (network.chainId === 1n) {
      console.log("🌐 在 Etherscan 查看：");
      console.log(`   https://etherscan.io/token/${tokenAddress}`);
      console.log(`   https://etherscan.io/tx/${txHash}\n`);
    } else if (network.chainId === 11155111n) {
      console.log("🌐 在 Sepolia Etherscan 查看：");
      console.log(`   https://sepolia.etherscan.io/token/${tokenAddress}`);
      console.log(`   https://sepolia.etherscan.io/tx/${txHash}\n`);
    } else if (network.chainId === 31337n) {
      console.log("💡 本地网络部署，无法在浏览器查看\n");
    } else {
      console.log(`💡 Chain ID: ${network.chainId}，请手动在对应浏览器查看\n`);
    }

    // 验证代币信息
    console.log("🔍 验证代币信息...");
    const tokenName = await token.name();
    const tokenSymbol = await token.symbol();
    const tokenDecimals = await token.decimals();
    const totalSupply = await token.totalSupply();
    const ownerBalance = await token.balanceOf(deployer.address);

    console.log(`   ✅ 名称: ${tokenName}`);
    console.log(`   ✅ 符号: ${tokenSymbol}`);
    console.log(`   ✅ 小数位: ${tokenDecimals}`);
    console.log(`   ✅ 总供应量: ${ethers.formatUnits(totalSupply, decimals)}`);
    console.log(`   ✅ 你的余额: ${ethers.formatUnits(ownerBalance, decimals)}\n`);

    console.log("🎉 代币部署完成！你现在可以在钱包中添加这个代币了。\n");
    console.log("💡 提示：修改 scripts/deployTokenSimple.ts 中的 TOKEN_CONFIG 可以自定义代币参数\n");

  } catch (error: any) {
    console.log("\n❌ ========================================");
    console.log("   部署失败！");
    console.log("========================================\n");
    console.log("错误信息：");
    console.log(error.message || error);
    console.log("\n");
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("❌ 发生错误:", error);
  process.exitCode = 1;
});
