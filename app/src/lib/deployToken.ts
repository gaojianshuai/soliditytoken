/**
 * 代币部署工具函数
 * 验证并部署代币合约
 */

import { encodeAbiParameters, type Hex } from "viem";
import { LAUNCH_TOKEN_BYTECODE, LAUNCH_TOKEN_CONSTRUCTOR_ABI } from "./tokenBytecode";

export interface DeployTokenParams {
  name: string;
  symbol: string;
  decimals: number;
  initialSupply: string;
  ownerAddress: `0x${string}`;
  initialPrice: string; // 初始价格（以 ETH/BNB 等计价，单位：wei）
  priceToken: `0x${string}`; // 计价代币地址（0x0 表示原生代币）
}

/**
 * 准备部署数据
 */
export function prepareDeployData(params: DeployTokenParams): {
  deployData: `0x${string}`;
  bytecodeLength: number;
  argsLength: number;
  totalLength: number;
} {
  const { name, symbol, decimals, initialSupply, ownerAddress, initialPrice, priceToken } = params;

  // 清理发行量字符串
  const supplyBigInt = BigInt(initialSupply.replace(/,/g, "").replace(/_/g, "").trim());
  
  // 清理价格字符串并转换为 wei（1 ETH = 10^18 wei）
  // 如果用户输入的是 ETH 数量，需要转换为 wei
  const priceValue = parseFloat(initialPrice.replace(/,/g, "").replace(/_/g, "").trim());
  const priceInWei = BigInt(Math.floor(priceValue * Math.pow(10, 18)));

  // 编码构造函数参数
  const constructorArgs = encodeAbiParameters(
    LAUNCH_TOKEN_CONSTRUCTOR_ABI[0].inputs,
    [
      name.trim(),
      symbol.trim().toUpperCase(),
      decimals,
      supplyBigInt,
      ownerAddress,
      priceInWei,
      priceToken,
    ]
  );

  // 移除 0x 前缀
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

  // 组合字节码和参数
  const combined = bytecodeHex + argsHex;

  // 最终验证
  if (combined.length % 2 !== 0) {
    throw new Error(`组合后的十六进制字符串长度为奇数: ${combined.length}`);
  }

  // 确保组合后的数据以正确的格式开始
  // 字节码应该以 0x60a0 开头（移除 0x 前缀后是 60a0）
  if (!bytecodeHex.startsWith("60a0")) {
    console.warn(`警告：字节码不以 60a0 开头，实际开头: ${bytecodeHex.substring(0, 4)}`);
  }

  const deployData = `0x${combined}` as `0x${string}`;

  // 最终验证部署数据格式
  if (!deployData.startsWith("0x60a0")) {
    console.error(`错误：部署数据格式异常！`);
    console.error(`期望: 0x60a0...`);
    console.error(`实际: ${deployData.substring(0, 20)}...`);
    throw new Error(`部署数据格式错误：应以 0x60a0 开头，实际为 ${deployData.substring(0, 20)}`);
  }

  return {
    deployData,
    bytecodeLength: bytecodeHex.length,
    argsLength: argsHex.length,
    totalLength: combined.length,
  };
}
