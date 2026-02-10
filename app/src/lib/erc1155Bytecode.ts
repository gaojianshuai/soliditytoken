import type { AbiParameter } from "viem";
import launch1155Artifact from "../../../hardhat/artifacts/contracts/MultiTokenFactory.sol/Launch1155.json";

// 从 Hardhat artifact 中直接导出字节码和构造函数 ABI
export const LAUNCH_1155_BYTECODE = launch1155Artifact.bytecode as `0x${string}`;

export const LAUNCH_1155_CONSTRUCTOR_ABI: { inputs: AbiParameter[] }[] = [
  {
    // constructor(
    //   string memory name_,
    //   string memory symbol_,
    //   string memory uri_,
    //   address owner_
    // )
    inputs: [
      { name: "name_", type: "string" } as AbiParameter,
      { name: "symbol_", type: "string" } as AbiParameter,
      { name: "uri_", type: "string" } as AbiParameter,
      { name: "owner_", type: "address" } as AbiParameter,
    ],
  },
];

