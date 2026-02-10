import { useMemo } from "react";
import { useAccount, useChainId } from "wagmi";
import { getActivities, type LaunchpadActivity } from "../lib/launchpadStorage";
import { getNetworkConfigByChainId } from "../lib/rpcConfig";

function groupByDate(activities: LaunchpadActivity[]): Record<string, LaunchpadActivity[]> {
  return activities.reduce((acc, act) => {
    const date = act.createdAt.slice(0, 10);
    if (!acc[date]) acc[date] = [];
    acc[date].push(act);
    return acc;
  }, {} as Record<string, LaunchpadActivity[]>);
}

export function HistoryPanel() {
  const { address, isConnected } = useAccount();
  const chainId = useChainId();
  const networkConfig = getNetworkConfigByChainId(chainId);

  const activities = useMemo(
    () => (address ? getActivities(chainId, address as `0x${string}`) : []),
    [address, chainId]
  );

  const grouped = useMemo(() => groupByDate(activities), [activities]);
  const dates = useMemo(() => Object.keys(grouped).sort((a, b) => (a < b ? 1 : -1)), [grouped]);

  if (!isConnected || !address) {
    return (
      <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-5xl w-full mx-auto p-6 md:p-8 text-sm text-slate-300 space-y-3">
        <div className="text-lg font-semibold text-slate-100">操作历史</div>
        <div>请先连接钱包，以查看在当前浏览器中通过本平台发起的部署、转账和价格设置记录。</div>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-5xl w-full mx-auto p-6 md:p-8 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-lg font-semibold text-slate-100">操作历史</div>
          <div className="text-xs text-slate-400">
            地址 {address.slice(0, 6)}...{address.slice(-4)} · 网络{" "}
            {networkConfig?.name ?? `Chain ${chainId}`}
          </div>
        </div>
        <div className="text-[11px] text-slate-500">
          仅显示在本设备、本浏览器中通过本平台发起的真实链上交易记录。
        </div>
      </div>

      {activities.length === 0 ? (
        <div className="rounded-xl border border-slate-800/70 bg-black/40 px-4 py-6 text-sm text-slate-300">
          暂无记录。你可以先在“发布中心”中部署代币，或在“钱包看板”中进行转账和价格管理，这里会自动记录相关交易。
        </div>
      ) : (
        <div className="space-y-4 text-xs">
          {dates.map((date) => (
            <div key={date} className="space-y-2">
              <div className="text-slate-400 text-[11px]">{date}</div>
              <div className="rounded-xl border border-slate-800/70 bg-black/40 divide-y divide-slate-800/70">
                {grouped[date].map((act) => (
                  <div key={act.id} className="px-4 py-3 flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span>
                          {act.kind === "DEPLOY_ERC20"
                            ? "🪙"
                            : act.kind === "DEPLOY_ERC721"
                            ? "🖼️"
                            : act.kind === "DEPLOY_ERC1155"
                            ? "📦"
                            : act.kind === "DEPLOY_CUSTOM"
                            ? "⚙️"
                            : act.kind === "TRANSFER"
                            ? "💸"
                            : "💰"}
                        </span>
                        <span className="font-semibold text-slate-100">{act.summary}</span>
                      </div>
                      <span className="text-[10px] text-slate-500">
                        {new Date(act.createdAt).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-[10px] text-slate-500">
                      {act.assetAddress && (
                        <span className="break-all">
                          合约: {act.assetAddress.slice(0, 8)}...
                          {act.assetAddress.slice(-4)}
                        </span>
                      )}
                      {act.txHash && networkConfig && (
                        <a
                          href={`${networkConfig.explorerUrl}/tx/${act.txHash}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sky-400 hover:text-sky-300 underline"
                        >
                          查看交易
                        </a>
                      )}
                      <span className="text-slate-600">
                        类型: {act.kind.replace("DEPLOY_", "DEPLOY ").replace("_", " ")}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

