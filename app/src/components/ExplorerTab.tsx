import { useMemo } from "react";
import { getAllAssetsForExplorer, getAllActivitiesForExplorer } from "../lib/launchpadStorage";
import { getNetworkConfigByChainId } from "../lib/rpcConfig";

export function ExplorerTab() {
  const assetsByKey = useMemo(() => getAllAssetsForExplorer(), []);
  const activitiesByKey = useMemo(() => getAllActivitiesForExplorer(), []);

  const hasData = assetsByKey.length > 0 || activitiesByKey.length > 0;

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-6xl w-full mx-auto p-6 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <div className="text-lg font-semibold text-slate-100">Launchpad 代币浏览器</div>
          <div className="text-xs text-slate-400">
            基于本浏览器的 LocalStorage 聚合展示，通过本平台发布的所有资产与操作记录。
          </div>
        </div>
      </div>

      {!hasData && (
        <div className="rounded-xl border border-slate-800/80 bg-black/40 px-4 py-6 text-sm text-slate-300">
          当前浏览器中尚未记录任何 Launchpad 资产或操作。
          <br />
          你可以先在“发布中心”中创建代币，并在“资产看板 / 操作历史”查看详情，本页会自动汇总这些数据。
        </div>
      )}

      {assetsByKey.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">已发布资产一览</h3>
          <div className="rounded-xl border border-slate-800/80 bg-black/40 overflow-hidden">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">账户 / 网络</th>
                  <th className="px-3 py-2 text-left font-medium">资产</th>
                  <th className="px-3 py-2 text-right font-medium">类型</th>
                  <th className="px-3 py-2 text-right font-medium">创建时间</th>
                  <th className="px-3 py-2 text-right font-medium">交易</th>
                </tr>
              </thead>
              <tbody>
                {assetsByKey.map(({ key, assets }) => {
                  const [chainIdStr, account] = key.split(":");
                  const chainId = Number(chainIdStr || "0");
                  const network = getNetworkConfigByChainId(chainId);

                  return assets.map((asset) => (
                    <tr key={asset.id} className="border-t border-slate-800/60">
                      <td className="px-3 py-2 align-top text-[11px] text-slate-400">
                        <div>{account.slice(0, 6)}...{account.slice(-4)}</div>
                        <div>{network?.name ?? `Chain ${chainId}`}</div>
                      </td>
                      <td className="px-3 py-2 align-top">
                        <div className="flex flex-col">
                          <span className="text-slate-100">{asset.name || asset.symbol || "未命名资产"}</span>
                          <span className="text-[10px] text-slate-500 break-all">
                            {asset.address}
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right text-slate-400">{asset.kind}</td>
                      <td className="px-3 py-2 text-right text-slate-400">
                        {new Date(asset.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right text-[11px]">
                        {asset.txHash && network ? (
                          <a
                            href={`${network.explorerUrl}/tx/${asset.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-sky-300 break-all"
                          >
                            查看交易
                          </a>
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {activitiesByKey.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">操作记录总览</h3>
          <div className="rounded-xl border border-slate-800/80 bg-black/40 overflow-hidden">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-900/70 text-slate-400">
                <tr>
                  <th className="px-3 py-2 text-left font-medium">账户 / 网络</th>
                  <th className="px-3 py-2 text-left font-medium">摘要</th>
                  <th className="px-3 py-2 text-right font-medium">类型</th>
                  <th className="px-3 py-2 text-right font-medium">时间</th>
                  <th className="px-3 py-2 text-right font-medium">交易</th>
                </tr>
              </thead>
              <tbody>
                {activitiesByKey.map(({ key, activities }) => {
                  const [chainIdStr, account] = key.split(":");
                  const chainId = Number(chainIdStr || "0");
                  const network = getNetworkConfigByChainId(chainId);

                  return activities.map((activity) => (
                    <tr key={activity.id} className="border-t border-slate-800/60">
                      <td className="px-3 py-2 align-top text-[11px] text-slate-400">
                        <div>{account.slice(0, 6)}...{account.slice(-4)}</div>
                        <div>{network?.name ?? `Chain ${chainId}`}</div>
                      </td>
                      <td className="px-3 py-2 align-top">
                        <div className="flex flex-col">
                          <span className="text-slate-100">{activity.summary}</span>
                          {activity.assetAddress && (
                            <span className="text-[10px] text-slate-500 break-all">
                              {activity.assetAddress}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right text-slate-400">
                        {activity.kind}
                        {activity.assetKind ? ` · ${activity.assetKind}` : ""}
                      </td>
                      <td className="px-3 py-2 text-right text-slate-400">
                        {new Date(activity.createdAt).toLocaleString()}
                      </td>
                      <td className="px-3 py-2 text-right text-[11px]">
                        {activity.txHash && network ? (
                          <a
                            href={`${network.explorerUrl}/tx/${activity.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="underline hover:text-sky-300 break-all"
                          >
                            查看交易
                          </a>
                        ) : (
                          <span className="text-slate-500">-</span>
                        )}
                      </td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

