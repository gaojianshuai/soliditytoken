import { ethers } from "hardhat";

/**
 * 测试代币部署脚本
 * 验证部署流程是否正确
 */
async function main() {
  console.log("\n🧪 开始测试代币部署流程...\n");

  const [deployer] = await ethers.getSigners();
  console.log("部署账户:", deployer.address);

  // 测试参数
  const testParams = {
    name: "Test Token",
    symbol: "TEST",
    decimals: 18,
    initialSupply: BigInt("1000000"),
    owner: deployer.address,
  };

  console.log("\n测试参数:");
  console.log("  名称:", testParams.name);
  console.log("  符号:", testParams.symbol);
  console.log("  小数位:", testParams.decimals);
  console.log("  发行量:", testParams.initialSupply.toString());
  console.log("  所有者:", testParams.owner);

  try {
    // 获取合约工厂
    const TokenFactory = await ethers.getContractFactory("LaunchToken");

    console.log("\n⏳ 正在部署代币合约...");

    // 部署合约
    const token = await TokenFactory.deploy(
      testParams.name,
      testParams.symbol,
      testParams.decimals,
      testParams.initialSupply,
      testParams.owner
    );

    console.log("⏳ 等待交易确认...");
    await token.waitForDeployment();

    const tokenAddress = await token.getAddress();
    const deployTx = token.deploymentTransaction();
    const txHash = deployTx?.hash || "未知";

    console.log("\n✅ 部署成功！\n");
    console.log("代币地址:", tokenAddress);
    console.log("交易哈希:", txHash);

    // 验证代币信息
    console.log("\n🔍 验证代币信息...");
    const name = await token.name();
    const symbol = await token.symbol();
    const tokenDecimals = await token.decimals();
    const totalSupply = await token.totalSupply();
    const ownerBalance = await token.balanceOf(deployer.address);

    console.log("  ✅ 名称:", name);
    console.log("  ✅ 符号:", symbol);
    console.log("  ✅ 小数位:", tokenDecimals);
    console.log("  ✅ 总供应量:", ethers.formatUnits(totalSupply, tokenDecimals));
    console.log("  ✅ 所有者余额:", ethers.formatUnits(ownerBalance, tokenDecimals));

    // 验证参数
    if (name !== testParams.name) {
      throw new Error(`名称不匹配: 期望 ${testParams.name}, 实际 ${name}`);
    }
    if (symbol !== testParams.symbol) {
      throw new Error(`符号不匹配: 期望 ${testParams.symbol}, 实际 ${symbol}`);
    }
    if (tokenDecimals !== testParams.decimals) {
      throw new Error(`小数位不匹配: 期望 ${testParams.decimals}, 实际 ${tokenDecimals}`);
    }

    console.log("\n🎉 所有验证通过！代币部署功能正常。\n");
  } catch (error: any) {
    console.error("\n❌ 部署失败:", error.message);
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error("❌ 发生错误:", error);
  process.exitCode = 1;
});
