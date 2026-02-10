/**
 * NFT 部署工具函数
 * 验证并部署 NFT 合约
 */

import { encodeAbiParameters } from "viem";
import { LAUNCH_NFT_BYTECODE, LAUNCH_NFT_CONSTRUCTOR_ABI } from "./nftBytecode";

export interface DeployNFTParams {
  name: string;
  symbol: string;
  baseURI: string;
  maxSupply: string;
  ownerAddress: `0x${string}`;
}

/**
 * 准备 NFT 部署数据
 */
export function prepareNFTDeployData(params: DeployNFTParams): {
  deployData: `0x${string}`;
  bytecodeLength: number;
  argsLength: number;
  totalLength: number;
} {
  const { name, symbol, baseURI, maxSupply, ownerAddress } = params;

  const maxSupplyBigInt = BigInt(maxSupply.replace(/,/g, "").replace(/_/g, "").trim());

  // 编码构造函数参数
  const constructorArgs = encodeAbiParameters(
    LAUNCH_NFT_CONSTRUCTOR_ABI[0].inputs,
    [
      name.trim(),
      symbol.trim().toUpperCase(),
      baseURI.trim(),
      maxSupplyBigInt,
      ownerAddress,
    ]
  );

  // 移除 0x 前缀
  let bytecodeHex = LAUNCH_NFT_BYTECODE.startsWith("0x")
    ? LAUNCH_NFT_BYTECODE.slice(2)
    : LAUNCH_NFT_BYTECODE;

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
  if (!bytecodeHex.startsWith("6080")) {
    console.warn(`警告：NFT 字节码不以 6080 开头，实际开头: ${bytecodeHex.substring(0, 4)}`);
  }

  const deployData = `0x${combined}` as `0x${string}`;

  // 最终验证部署数据格式
  if (!deployData.startsWith("0x6080")) {
    console.error(`错误：NFT 部署数据格式异常！`);
    console.error(`期望: 0x6080...`);
    console.error(`实际: ${deployData.substring(0, 20)}...`);
    throw new Error(`NFT 部署数据格式错误：应以 0x6080 开头，实际为 ${deployData.substring(0, 20)}`);
  }

  return {
    deployData,
    bytecodeLength: bytecodeHex.length,
    argsLength: argsHex.length,
    totalLength: combined.length,
  };
}
