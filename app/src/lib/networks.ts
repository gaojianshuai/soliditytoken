import type { Chain } from "wagmi/chains";
import { mainnet, sepolia } from "wagmi/chains";

export const SUPPORTED_CHAINS: Chain[] = [mainnet, sepolia];

export function getExplorerBaseUrl(chainId: number): string | undefined {
  switch (chainId) {
    case mainnet.id:
      return "https://etherscan.io";
    case sepolia.id:
      return "https://sepolia.etherscan.io";
    default:
      return undefined;
  }
}

