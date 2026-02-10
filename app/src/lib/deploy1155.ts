/**
 * ERC1155 部署工具函数
 */

import { encodeAbiParameters } from "viem";
import { LAUNCH_1155_BYTECODE, LAUNCH_1155_CONSTRUCTOR_ABI } from "./erc1155Bytecode";

export interface Deploy1155Params {
  name: string;
  symbol: string;
  uri: string;
  ownerAddress: `0x${string}`;
}

export function prepare1155DeployData(params: Deploy1155Params): {
  deployData: `0x${string}`;
  bytecodeLength: number;
  argsLength: number;
  totalLength: number;
} {
  const { name, symbol, uri, ownerAddress } = params;

  const constructorArgs = encodeAbiParameters(
    LAUNCH_1155_CONSTRUCTOR_ABI[0].inputs,
    [name.trim(), symbol.trim().toUpperCase(), uri.trim(), ownerAddress]
  );

  let bytecodeHex = LAUNCH_1155_BYTECODE.startsWith("0x")
    ? LAUNCH_1155_BYTECODE.slice(2)
    : LAUNCH_1155_BYTECODE;

  let argsHex = constructorArgs.startsWith("0x")
    ? constructorArgs.slice(2)
    : constructorArgs;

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

  const deployData = `0x${combined}` as `0x${string}`;

  return {
    deployData,
    bytecodeLength: bytecodeHex.length,
    argsLength: argsHex.length,
    totalLength: combined.length,
  };
}

