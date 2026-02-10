import launchNftArtifact from "../../../hardhat/artifacts/contracts/NFTFactory.sol/LaunchNFT.json";

// 直接复用 Hardhat 生成的 ABI
// 这里只在前端用于 mint 调用
export const LAUNCH_NFT_ABI = launchNftArtifact.abi as any;

