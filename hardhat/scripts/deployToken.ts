import { ethers } from "hardhat";
import * as readline from "readline";

// 创建命令行输入接口
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function question(prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, resolve);
  });
}

async function main() {
  console.log("\n🚀 ========================================");
  console.log("   一键代币部署工具 - 超级简化版");
  console.log("========================================\n");

  // 获取部署账户
  const [deployer] = await ethers.getSigners();
  const network = await ethers.provider.getNetwork();
  
  console.log("📋 当前配置：");
  console.log(`   部署账户: ${deployer.address}`);
  console.log(`   网络: ${network.name} (Chain ID: ${network.chainId})`);
  
  const balance = await deployer.getBalance();
  console.log(`   账户余额: ${ethers.formatEther(balance)} ETH\n`);

  if (balance === 0n) {
    console.log("⚠️  警告：账户余额为 0，无法支付 gas 费用！\n");
  }

  // 交互式输入代币参数
  console.log("📝 请输入代币信息：\n");
  
  const name = await question("代币名称 (Name): ");
  if (!name.trim()) {
    console.log("❌ 代币名称不能为空！");
    rl.close();
    return;
  }

  const symbol = await question("代币符号 (Symbol): ");
  if (!symbol.trim()) {
    console.log("❌ 代币符号不能为空！");
    rl.close();
    return;
  }

  const decimalsInput = await question("小数位数 (Decimals，默认18): ");
  const decimals = decimalsInput.trim() ? parseInt(decimalsInput) : 18;

  const supplyInput = await question("初始发行量 (不含小数位，例如输入 1000000 表示 1,000,000 个代币): ");
  if (!supplyInput.trim()) {
    console.log("❌ 发行量不能为空！");
    rl.close();
    return;
  }

  const supply = supplyInput.replace(/,/g, "").replace(/_/g, "").trim();
  const supplyBigInt = BigInt(supply);

  console.log("\n📊 代币信息确认：");
  console.log(`   名称: ${name}`);
  console.log(`   符号: ${symbol.toUpperCase()}`);
  console.log(`   小数位: ${decimals}`);
  console.log(`   发行量: ${supply} (实际: ${supply} * 10^${decimals})\n`);

  const confirm = await question("确认部署？(y/n): ");
  if (confirm.toLowerCase() !== "y" && confirm.toLowerCase() !== "yes") {
    console.log("❌ 已取消部署");
    rl.close();
    return;
  }

  console.log("\n⏳ 正在部署代币合约...\n");

  try {
    // 直接部署 LaunchToken 合约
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
    console.log("📋 代币信息：");
    console.log(`   名称: ${name}`);
    console.log(`   符号: ${symbol.toUpperCase()}`);
    console.log(`   小数位: ${decimals}`);
    console.log(`   发行量: ${supply} * 10^${decimals}\n`);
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

  } catch (error: any) {
    console.log("\n❌ ========================================");
    console.log("   部署失败！");
    console.log("========================================\n");
    console.log("错误信息：");
    console.log(error.message || error);
    console.log("\n");
  }

  rl.close();
}

main().catch((error) => {
  console.error("❌ 发生错误:", error);
  rl.close();
  process.exitCode = 1;
});
