/**
 * 前端部署流程测试脚本
 * 模拟浏览器中的部署流程，验证所有步骤
 */

const { createWalletClient, createPublicClient, http, encodeAbiParameters } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');

// 从编译后的合约获取字节码
const fs = require('fs');
const path = require('path');

// 读取字节码
const contractPath = path.join(__dirname, 'hardhat/artifacts/contracts/TokenFactory.sol/LaunchToken.json');
const contractData = JSON.parse(fs.readFileSync(contractPath, 'utf8'));
const LAUNCH_TOKEN_BYTECODE = contractData.bytecode;

// 构造函数 ABI
const LAUNCH_TOKEN_CONSTRUCTOR_ABI = [
  {
    inputs: [
      { internalType: "string", name: "name_", type: "string" },
      { internalType: "string", name: "symbol_", type: "string" },
      { internalType: "uint8", name: "decimals_", type: "uint8" },
      { internalType: "uint256", name: "initialSupply_", type: "uint256" },
      { internalType: "address", name: "owner_", type: "address" },
    ],
    stateMutability: "nonpayable",
    type: "constructor",
  },
];

// 测试参数
const TEST_PARAMS = {
  privateKey: process.env.TEST_PRIVATE_KEY || "0x0000000000000000000000000000000000000000000000000000000000000001", // 测试用，实际需要真实私钥
  network: {
    name: "Sepolia Testnet",
    chainId: 11155111,
    rpcUrls: [
      "https://ethereum-sepolia-rpc.publicnode.com",
      "https://rpc.sepolia.org",
    ],
    explorerUrl: "https://sepolia.etherscan.io",
    currency: "ETH",
  },
  token: {
    name: "Test Token",
    symbol: "TEST",
    decimals: 18,
    initialSupply: "1000000",
  },
};

async function testDeploy() {
  console.log("\n🧪 开始测试前端部署流程...\n");
  
  try {
    // 1. 创建账户
    console.log("1️⃣ 创建账户...");
    const account = privateKeyToAccount(TEST_PARAMS.privateKey);
    console.log("   ✅ 账户地址:", account.address);
    
    // 2. 创建客户端
    console.log("\n2️⃣ 创建 RPC 客户端...");
    const publicClient = createPublicClient({
      transport: http(TEST_PARAMS.network.rpcUrls[0]),
    });
    
    const walletClient = createWalletClient({
      account,
      transport: http(TEST_PARAMS.network.rpcUrls[0]),
    });
    console.log("   ✅ 客户端创建成功");
    
    // 3. 检查余额
    console.log("\n3️⃣ 检查账户余额...");
    const balance = await publicClient.getBalance({ address: account.address });
    console.log("   ✅ 余额:", balance.toString(), "wei");
    if (balance === 0n) {
      console.log("   ⚠️  余额为 0，无法支付 gas");
      return;
    }
    
    // 4. 准备部署数据
    console.log("\n4️⃣ 准备部署数据...");
    const supplyBigInt = BigInt(TEST_PARAMS.token.initialSupply.replace(/,/g, "").replace(/_/g, "").trim());
    
    console.log("   编码构造函数参数...");
    const constructorArgs = encodeAbiParameters(
      LAUNCH_TOKEN_CONSTRUCTOR_ABI[0].inputs,
      [
        TEST_PARAMS.token.name.trim(),
        TEST_PARAMS.token.symbol.trim().toUpperCase(),
        TEST_PARAMS.token.decimals,
        supplyBigInt,
        account.address,
      ]
    );
    
    console.log("   组合字节码和参数...");
    let bytecodeHex = LAUNCH_TOKEN_BYTECODE.startsWith("0x")
      ? LAUNCH_TOKEN_BYTECODE.slice(2)
      : LAUNCH_TOKEN_BYTECODE;
    
    let argsHex = constructorArgs.startsWith("0x")
      ? constructorArgs.slice(2)
      : constructorArgs;
    
    // 确保长度是偶数
    if (bytecodeHex.length % 2 !== 0) {
      bytecodeHex = "0" + bytecodeHex;
    }
    if (argsHex.length % 2 !== 0) {
      argsHex = "0" + argsHex;
    }
    
    const combined = bytecodeHex + argsHex;
    
    if (combined.length % 2 !== 0) {
      throw new Error(`组合后的十六进制字符串长度为奇数: ${combined.length}`);
    }
    
    const deployData = `0x${combined}`;
    
    console.log("   ✅ 字节码长度:", bytecodeHex.length);
    console.log("   ✅ 参数长度:", argsHex.length);
    console.log("   ✅ 总长度:", combined.length, "(偶数)");
    console.log("   ✅ 部署数据长度:", deployData.length);
    console.log("   ✅ 部署数据前20字符:", deployData.substring(0, 20));
    console.log("   ✅ 部署数据后20字符:", deployData.substring(deployData.length - 20));
    
    // 5. 估算 Gas
    console.log("\n5️⃣ 估算 Gas...");
    try {
      const gasEstimate = await publicClient.estimateGas({
        account,
        data: deployData,
      });
      console.log("   ✅ Gas 估算:", gasEstimate.toString());
    } catch (error) {
      console.log("   ❌ Gas 估算失败:", error.message);
      console.log("   错误详情:", error);
      throw error;
    }
    
    // 6. 发送交易（注释掉，避免实际部署）
    console.log("\n6️⃣ 准备发送交易...");
    console.log("   ⚠️  测试模式：不实际发送交易");
    console.log("   ✅ 所有验证通过！部署流程正常。\n");
    
  } catch (error) {
    console.error("\n❌ 测试失败:", error.message);
    console.error("错误详情:", error);
    process.exit(1);
  }
}

// 运行测试
testDeploy().catch(console.error);
