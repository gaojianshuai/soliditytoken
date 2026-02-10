/**
 * 预配置的 RPC 端点
 * 用户选择网络后自动使用对应的 RPC
 */

export interface NetworkConfig {
  name: string;
  chainId: number;
  rpcUrls: string[]; // 多个备选 RPC，如果第一个失败会自动尝试下一个
  explorerUrl: string;
  currency: string;
}

export const NETWORK_CONFIGS: Record<string, NetworkConfig> = {
  sepolia: {
    name: "Sepolia Testnet",
    chainId: 11155111,
    // 多个备选 RPC，如果第一个失败会自动尝试下一个
    rpcUrls: [
      "https://ethereum-sepolia-rpc.publicnode.com", // PublicNode - 免费公共 RPC
      "https://rpc.sepolia.org", // 官方 Sepolia RPC
      "https://sepolia.gateway.tenderly.co", // Tenderly RPC
      "https://sepolia.infura.io/v3/demo", // Infura 演示端点（可能有速率限制）
    ],
    explorerUrl: "https://sepolia.etherscan.io",
    currency: "ETH",
  },
  mainnet: {
    name: "Ethereum Mainnet",
    chainId: 1,
    rpcUrls: [
      "https://mainnet.infura.io/v3/6b566157f6b5477c9e5c99930e02240a", // Infura (用户提供)
      "https://ethereum-rpc.publicnode.com", // PublicNode
      "https://eth.llamarpc.com", // LlamaRPC
      "https://rpc.ankr.com/eth", // Ankr
      "https://eth.merkle.io", // Merkle
    ],
    explorerUrl: "https://etherscan.io",
    currency: "ETH",
  },
  goerli: {
    name: "Goerli Testnet",
    chainId: 5,
    rpcUrls: [
      "https://ethereum-goerli-rpc.publicnode.com",
      "https://rpc.ankr.com/eth_goerli",
      "https://goerli.infura.io/v3/demo",
    ],
    explorerUrl: "https://goerli.etherscan.io",
    currency: "ETH",
  },
  mumbai: {
    name: "Polygon Mumbai",
    chainId: 80001,
    rpcUrls: [
      "https://polygon-mumbai-rpc.publicnode.com",
      "https://rpc-mumbai.maticvigil.com",
      "https://matic-mumbai.chainstacklabs.com",
    ],
    explorerUrl: "https://mumbai.polygonscan.com",
    currency: "MATIC",
  },
  bscTestnet: {
    name: "BSC Testnet",
    chainId: 97,
    rpcUrls: [
      "https://bsc-testnet-rpc.publicnode.com",
      "https://data-seed-prebsc-1-s1.binance.org:8545",
      "https://data-seed-prebsc-2-s1.binance.org:8545",
    ],
    explorerUrl: "https://testnet.bscscan.com",
    currency: "BNB",
  },
  polygon: {
    name: "Polygon Mainnet",
    chainId: 137,
    rpcUrls: [
      "https://polygon-rpc.com",
      "https://polygon.llamarpc.com",
      "https://rpc-mainnet.matic.network",
    ],
    explorerUrl: "https://polygonscan.com",
    currency: "MATIC",
  },
  arbitrum: {
    name: "Arbitrum One",
    chainId: 42161,
    rpcUrls: [
      "https://arb1.arbitrum.io/rpc",
      "https://arbitrum.llamarpc.com",
      "https://rpc.ankr.com/arbitrum",
    ],
    explorerUrl: "https://arbiscan.io",
    currency: "ETH",
  },
  optimism: {
    name: "Optimism",
    chainId: 10,
    rpcUrls: [
      "https://mainnet.optimism.io",
      "https://optimism.llamarpc.com",
      "https://rpc.ankr.com/optimism",
    ],
    explorerUrl: "https://optimistic.etherscan.io",
    currency: "ETH",
  },
};

export function getNetworkConfig(networkKey: string): NetworkConfig | undefined {
  return NETWORK_CONFIGS[networkKey];
}

export function getAllNetworks(): NetworkConfig[] {
  return Object.values(NETWORK_CONFIGS);
}

export function getNetworkConfigByChainId(chainId: number): NetworkConfig | undefined {
  return Object.values(NETWORK_CONFIGS).find((n) => n.chainId === chainId);
}

