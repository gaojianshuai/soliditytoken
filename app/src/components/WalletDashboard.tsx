import { useEffect, useMemo, useState } from "react";
import { useAccount, useChainId } from "wagmi";
import { createPublicClientWithFallback } from "../lib/rpcHelper";
import { getNetworkConfigByChainId } from "../lib/rpcConfig";
import { getAssets, type LaunchpadAsset } from "../lib/launchpadStorage";
import { ERC20_ABI } from "../lib/erc20Abi";
import { TOKEN_PRICE_ABI } from "../lib/tokenPriceAbi";
import type { Address } from "viem";

interface AssetPortfolioItem {
  asset: LaunchpadAsset;
  balance: bigint;
  decimals?: number;
  symbol?: string;
  priceInWei?: bigint;
  valueInWei?: bigint;
}

function getDexUrl(chainId: number, tokenAddress: string): string | null {
  const addr = tokenAddress.toLowerCase();
  switch (chainId) {
    case 1:
      return `https://app.uniswap.org/explore/tokens/ethereum/${addr}`;
    case 11155111:
      // Sepolia 目前主流 DEX 支持有限，这里提供 Uniswap 测试环境占位链接
      return `https://app.uniswap.org/explore/tokens/sepolia/${addr}`;
    case 137:
      return `https://app.uniswap.org/explore/tokens/polygon/${addr}`;
    case 42161:
      return `https://app.uniswap.org/explore/tokens/arbitrum/${addr}`;
    case 10:
      return `https://app.uniswap.org/explore/tokens/optimism/${addr}`;
    default:
      return null;
  }
}

export function WalletDashboard() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const [items, setItems] = useState<AssetPortfolioItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const networkConfig = getNetworkConfigByChainId(chainId);

  useEffect(() => {
    if (!address || !networkConfig) {
      setItems([]);
      return;
    }

    async function loadPortfolio() {
      setIsLoading(true);
      setError(null);
      try {
        const assets = getAssets(chainId, address as `0x${string}`);
        if (assets.length === 0) {
          setItems([]);
          setIsLoading(false);
          return;
        }

        const publicClient = await createPublicClientWithFallback(networkConfig!);

        const result: AssetPortfolioItem[] = [];

        for (const asset of assets) {
          if (asset.kind === "ERC20") {
            try {
              const balance = (await publicClient.readContract({
                address: asset.address,
                abi: ERC20_ABI,
                functionName: "balanceOf",
                args: [address as Address],
              })) as bigint;

              const decimals = Number(
                (await publicClient.readContract({
                  address: asset.address,
                  abi: ERC20_ABI,
                  functionName: "decimals",
                })) as number
              );

              let symbol = asset.symbol;
              if (!symbol) {
                try {
                  symbol = (await publicClient.readContract({
                    address: asset.address,
                    abi: ERC20_ABI,
                    functionName: "symbol",
                  })) as string;
                } catch {
                  // ignore
                }
              }

              let priceInWei: bigint | undefined;
              let valueInWei: bigint | undefined;
              try {
                const [price] = (await publicClient.readContract({
                  address: asset.address,
                  abi: TOKEN_PRICE_ABI,
                  functionName: "getPrice",
                })) as [bigint, Address];
                priceInWei = price;
                valueInWei = balance * price;
              } catch {
                // 没有价格功能时，保持 undefined
              }

              result.push({
                asset,
                balance,
                decimals,
                symbol,
                priceInWei,
                valueInWei,
              });
            } catch {
              // 单个资产失败不影响整体
              result.push({
                asset,
                balance: 0n,
              });
            }
          } else {
            // ERC721 / ERC1155 / Custom：暂不估值，只展示占位信息
            result.push({
              asset,
              balance: 0n,
            });
          }
        }

        setItems(result);
      } catch (e: any) {
        setError(e?.message || "加载资产信息失败");
      } finally {
        setIsLoading(false);
      }
    }

    loadPortfolio();
  }, [address, chainId, networkConfig]);

  const { totalValueEth, chartItems } = useMemo(() => {
    const priced = items.filter((i) => i.valueInWei !== undefined && i.valueInWei > 0n);
    const totalWei = priced.reduce((acc, cur) => acc + (cur.valueInWei || 0n), 0n);
    const totalEth = Number(totalWei) / Math.pow(10, 18);

    const data = priced.map((item) => {
      const value = Number(item.valueInWei || 0n) / Math.pow(10, 18);
      const pct = totalWei === 0n ? 0 : Number(item.valueInWei || 0n) / Number(totalWei);
      const label = item.symbol || item.asset.symbol || item.asset.address.slice(0, 6) + "..." + item.asset.address.slice(-4);
      return {
        label,
        value,
        percent: pct,
      };
    });

    return {
      totalValueEth: totalEth,
      chartItems: data,
    };
  }, [items]);

  if (!isConnected || !address) {
    return (
      <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-5xl w-full mx-auto p-6 md:p-8 text-sm text-slate-300 space-y-3">
        <div className="text-lg font-semibold text-slate-100">钱包资产看板</div>
        <div>请先在右上角使用钱包连接按钮连接钱包，然后即可查看当前网络下的 Launchpad 资产分布。</div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-6xl w-full mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-lg font-semibold text-slate-100">钱包资产看板</div>
          <div className="text-xs text-slate-400">
            地址 {address.slice(0, 6)}...{address.slice(-4)} · 网络{" "}
            {networkConfig?.name ?? `Chain ${chainId}`}
          </div>
        </div>
        <div className="text-right space-y-1">
          <div className="text-xs text-slate-400">基于 Launchpad 代币价格的估算总值</div>
          <div className="text-2xl font-bold text-emerald-300">
            {totalValueEth.toFixed(4)} {networkConfig?.currency ?? "ETH"}
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/5 px-4 py-3 text-sm text-rose-100">
          {error}
        </div>
      )}

      {isLoading && (
        <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 px-4 py-3 text-sm text-sky-100 flex items-center gap-2">
          <span className="inline-block h-4 w-4 border-2 border-sky-200 border-t-transparent rounded-full animate-spin" />
          <span>正在加载资产信息...</span>
        </div>
      )}

      {!isLoading && items.length === 0 && (
        <div className="rounded-xl border border-slate-800/70 bg-black/40 px-4 py-6 text-sm text-slate-300">
          当前网络下暂无通过本平台发布或记录的资产。
          <br />
          你可以先在“发布中心”中创建 ERC20 / ERC721 / ERC1155 代币，完成后这里会自动展示持仓分布。
        </div>
      )}

      {!isLoading && items.length > 0 && (
        <>
          {/* 金额分布条形图 */}
          <div className="space-y-3">
            <div className="text-sm font-semibold text-slate-200">金额占比</div>
            {chartItems.length === 0 ? (
              <div className="text-xs text-slate-500">
                当前资产尚未设置价格（或价格为 0），无法计算金额占比。你可以在“价格管理”中为代币设置价格。
              </div>
            ) : (
              <>
                <div className="h-3 w-full rounded-full bg-slate-900/80 overflow-hidden flex">
                  {chartItems.map((item, idx) => (
                    <div
                      key={item.label + idx}
                      style={{ width: `${Math.max(item.percent * 100, 2)}%` }}
                      className="h-full first:rounded-l-full last:rounded-r-full"
                    >
                      <div
                        className={`h-full ${
                          idx % 4 === 0
                            ? "bg-sky-500"
                            : idx % 4 === 1
                            ? "bg-emerald-400"
                            : idx % 4 === 2
                            ? "bg-violet-400"
                            : "bg-amber-400"
                        }`}
                      />
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  {chartItems.map((item, idx) => (
                    <div key={item.label + idx} className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`inline-block h-2 w-2 rounded-full ${
                            idx % 4 === 0
                              ? "bg-sky-500"
                              : idx % 4 === 1
                              ? "bg-emerald-400"
                              : idx % 4 === 2
                              ? "bg-violet-400"
                              : "bg-amber-400"
                          }`}
                        />
                        <span className="truncate">{item.label}</span>
                      </div>
                      <div className="text-right text-slate-400">
                        {(item.percent * 100).toFixed(2)}% · {item.value.toFixed(4)}{" "}
                        {networkConfig?.currency ?? "ETH"}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* 明细表格 */}
          <div className="space-y-2">
            <div className="text-sm font-semibold text-slate-200">资产明细</div>
            <div className="rounded-xl border border-slate-800/80 bg-black/40 overflow-hidden">
              <table className="min-w-full text-xs">
                <thead className="bg-slate-900/70 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">资产</th>
                    <th className="px-3 py-2 text-right font-medium">类型</th>
                    <th className="px-3 py-2 text-right font-medium">数量</th>
                    <th className="px-3 py-2 text-right font-medium">
                      单价 ({networkConfig?.currency ?? "ETH"})
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      估算金额 ({networkConfig?.currency ?? "ETH"})
                    </th>
                    <th className="px-3 py-2 text-right font-medium">DEX</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => {
                    const decimals = item.decimals ?? 18;
                    const balanceNum =
                      item.balance > 0n
                        ? Number(item.balance) / Math.pow(10, decimals)
                        : 0;
                    const priceNum =
                      item.priceInWei && item.priceInWei > 0n
                        ? Number(item.priceInWei) / Math.pow(10, 18)
                        : 0;
                    const valueNum =
                      item.valueInWei && item.valueInWei > 0n
                        ? Number(item.valueInWei) / Math.pow(10, 18)
                        : 0;

                    const label =
                      item.symbol ||
                      item.asset.symbol ||
                      item.asset.name ||
                      item.asset.address.slice(0, 6) + "..." + item.asset.address.slice(-4);

                    const dexUrl =
                      item.asset.kind === "ERC20" && networkConfig
                        ? getDexUrl(networkConfig.chainId, item.asset.address)
                        : null;

                    return (
                      <tr key={item.asset.id} className="border-t border-slate-800/60">
                        <td className="px-3 py-2 align-top">
                          <div className="flex flex-col">
                            <span className="text-slate-100">{label}</span>
                            <span className="text-[10px] text-slate-500 break-all">
                              {item.asset.address}
                            </span>
                          </div>
                        </td>
                        <td className="px-3 py-2 text-right text-slate-400">
                          {item.asset.kind}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {balanceNum === 0 ? "-" : balanceNum.toFixed(4)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {priceNum === 0 ? "-" : priceNum.toFixed(6)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {valueNum === 0 ? "-" : valueNum.toFixed(4)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          {dexUrl ? (
                            <a
                              href={dexUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center justify-center rounded-full px-2.5 py-1 bg-slate-800/80 text-[10px] text-sky-300 hover:bg-slate-700 hover:text-sky-200 transition-colors"
                            >
                              在 DEX 打开
                            </a>
                          ) : (
                            <span className="text-[10px] text-slate-500">暂不支持</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      <div className="text-[10px] text-slate-500">
        * 本看板仅统计通过本平台记录的资产，价格数据来自代币合约中的 on-chain 价格字段，可能与实际市场价格存在差异，仅供参考。
      </div>
    </div>
  );
}

