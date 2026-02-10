import { createPublicClient, createWalletClient, http, type PublicClient, type WalletClient } from "viem";
import type { NetworkConfig } from "./rpcConfig";

/**
 * 创建 PublicClient（带自动切换 RPC）
 */
export async function createPublicClientWithFallback(
  networkConfig: NetworkConfig,
  timeout: number = 10000
): Promise<PublicClient> {
  const errors: Error[] = [];

  for (let i = 0; i < networkConfig.rpcUrls.length; i++) {
    const rpcUrl = networkConfig.rpcUrls[i];
    
    try {
      const transport = http(rpcUrl, {
        timeout,
        retryCount: 1,
        retryDelay: 500,
      });

      const client = createPublicClient({
        transport,
      });
      
      // 测试连接
      await client.getChainId();
      return client;
    } catch (error: any) {
      console.warn(`RPC ${i + 1}/${networkConfig.rpcUrls.length} (${rpcUrl}) 失败:`, error.message);
      errors.push(error);
      
      if (i < networkConfig.rpcUrls.length - 1) {
        continue;
      }
    }
  }

  throw new Error(
    `所有 RPC 端点都失败了。\n` +
    `尝试的端点：\n${networkConfig.rpcUrls.map((url, i) => `  ${i + 1}. ${url}`).join("\n")}\n\n` +
    `错误信息：\n${errors.map((e, i) => `  ${i + 1}. ${e.message}`).join("\n")}\n\n` +
    `建议：检查网络连接，或稍后重试。`
  );
}

/**
 * 创建 WalletClient（带自动切换 RPC）
 */
export async function createWalletClientWithFallback(
  networkConfig: NetworkConfig,
  account: any,
  timeout: number = 10000
): Promise<WalletClient> {
  const errors: Error[] = [];

  for (let i = 0; i < networkConfig.rpcUrls.length; i++) {
    const rpcUrl = networkConfig.rpcUrls[i];
    
    try {
      const transport = http(rpcUrl, {
        timeout,
        retryCount: 1,
        retryDelay: 500,
      });

      const client = createWalletClient({
        account,
        transport,
      });
      
      // 测试连接
      await client.getChainId();
      return client;
    } catch (error: any) {
      console.warn(`RPC ${i + 1}/${networkConfig.rpcUrls.length} (${rpcUrl}) 失败:`, error.message);
      errors.push(error);
      
      if (i < networkConfig.rpcUrls.length - 1) {
        continue;
      }
    }
  }

  throw new Error(
    `所有 RPC 端点都失败了。\n` +
    `尝试的端点：\n${networkConfig.rpcUrls.map((url, i) => `  ${i + 1}. ${url}`).join("\n")}\n\n` +
    `错误信息：\n${errors.map((e, i) => `  ${i + 1}. ${e.message}`).join("\n")}\n\n` +
    `建议：检查网络连接，或稍后重试。`
  );
}
