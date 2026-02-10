import { NETWORK_CONFIGS } from "../lib/rpcConfig";

export function WalletGuideTab() {
  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 px-4 py-3 text-sm text-sky-100">
        <div className="font-semibold mb-2">📱 OKX 钱包使用指南</div>
        <div className="text-sky-200/90 space-y-2 text-xs">
          <p>以下是在 OKX 钱包中查看代币和添加自定义网络的详细步骤。</p>
        </div>
      </div>

      {/* 查看代币 */}
      <div className="space-y-4">
        <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
          <span>👁️</span>
          <span>如何在 OKX 钱包中查看代币</span>
        </h3>
        
        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-emerald-300">方法一：自动显示（推荐）</div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-400 ml-2">
              <li>打开 OKX 钱包插件</li>
              <li>确保已连接到正确的网络（Sepolia、Mainnet 等）</li>
              <li>如果代币符合标准，会自动显示在资产列表中</li>
              <li>如果未显示，请使用方法二手动添加</li>
            </ol>
          </div>

          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-emerald-300">方法二：手动添加代币</div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-400 ml-2">
              <li>打开 OKX 钱包插件</li>
              <li>点击资产页面底部的 <span className="text-sky-300">"导入代币"</span> 或 <span className="text-sky-300">"添加代币"</span></li>
              <li>选择 <span className="text-sky-300">"自定义代币"</span></li>
              <li>输入代币合约地址（部署成功后显示的地址）</li>
              <li>系统会自动填充代币符号和小数位数</li>
              <li>点击 <span className="text-sky-300">"添加"</span> 完成</li>
            </ol>
          </div>
        </div>
      </div>

      {/* 查看 ERC1155 多代币 / NFT */}
      <div className="space-y-4 pt-4 border-t border-slate-800/60">
        <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
          <span>🧩</span>
          <span>如何在 OKX 钱包中查看 ERC1155 多代币</span>
        </h3>

        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-emerald-300">步骤：</div>
            <ol className="list-decimal list-inside space-y-1 text-xs text-slate-400 ml-2">
              <li>确保钱包当前网络与部署时一致（例如 Sepolia 或 Ethereum Mainnet）</li>
              <li>打开 OKX 钱包插件，切换到 NFT / 收藏品 页面，而不是「代币」页面</li>
              <li>在 NFT 页面中选择 <span className="text-sky-300">"添加 NFT"</span> 或 <span className="text-sky-300">"导入 NFT"</span></li>
              <li>输入 ERC1155 合约地址（平台部署完成后返回的地址）</li>
              <li>输入具体的 TokenId（例如 1、2、3），OKX 会针对某个 TokenId 显示持仓</li>
              <li>确认添加后，如果该地址在该 TokenId 上有余额，就可以在 NFT 页面看到对应资产</li>
            </ol>
          </div>

          <div className="rounded-lg border border-amber-500/40 bg-amber-500/5 p-4 space-y-2">
            <div className="font-semibold text-amber-300">常见问题：</div>
            <div className="text-xs text-slate-400 space-y-1">
              <div>• 如果在「导入代币」里填 ERC1155 合约地址，OKX 可能会提示「地址不正确」，因为那里只支持 ERC20。</div>
              <div>• 如果 TokenId 没有被铸造过（余额为 0），即使地址正确，钱包里也不会显示任何 NFT。</div>
            </div>
          </div>
        </div>
      </div>

      {/* 添加自定义网络 */}
      <div className="space-y-4 pt-4 border-t border-slate-800/60">
        <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
          <span>🌐</span>
          <span>如何添加自定义网络到 OKX 钱包</span>
        </h3>
        
        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-3">
            <div className="font-semibold text-emerald-300">步骤说明：</div>
            <ol className="list-decimal list-inside space-y-2 text-xs text-slate-400 ml-2">
              <li>
                打开 OKX 钱包插件，点击右上角的 <span className="text-sky-300">网络选择器</span>
              </li>
              <li>
                滚动到底部，点击 <span className="text-sky-300">"添加网络"</span> 或 <span className="text-sky-300">"自定义 RPC"</span>
              </li>
              <li>填写以下网络信息：</li>
            </ol>
            
            <div className="mt-4 space-y-3">
              {Object.entries(NETWORK_CONFIGS).map(([key, config]) => (
                <div key={key} className="rounded-lg border border-slate-700/50 bg-black/20 p-3 space-y-2">
                  <div className="font-semibold text-sky-300 text-xs">{config.name}</div>
                  <div className="grid grid-cols-1 gap-1.5 text-[10px] font-mono text-slate-400">
                    <div>
                      <span className="text-slate-500">网络名称:</span>{" "}
                      <span className="text-slate-300">{config.name}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">RPC URL:</span>{" "}
                      <span className="text-slate-300 break-all">{config.rpcUrls[0]}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Chain ID:</span>{" "}
                      <span className="text-slate-300">{config.chainId}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">货币符号:</span>{" "}
                      <span className="text-slate-300">{config.currency}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">区块浏览器:</span>{" "}
                      <a
                        href={config.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-sky-400 hover:text-sky-300 underline break-all"
                      >
                        {config.explorerUrl}
                      </a>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 常见问题 */}
      <div className="space-y-4 pt-4 border-t border-slate-800/60">
        <h3 className="text-lg font-semibold text-slate-200 flex items-center gap-2">
          <span>❓</span>
          <span>常见问题</span>
        </h3>
        
        <div className="space-y-3 text-sm text-slate-300">
          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-amber-300">Q: 转账后为什么看不到代币？</div>
            <div className="text-xs text-slate-400">
              A: 请确保：
              <ul className="list-disc list-inside ml-3 mt-1 space-y-0.5">
                <li>已连接到正确的网络（Sepolia、Mainnet 等）</li>
                <li>代币合约地址正确</li>
                <li>已手动添加代币到钱包（如果未自动显示）</li>
                <li>等待几分钟让网络同步</li>
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-amber-300">Q: 如何确认转账是否成功？</div>
            <div className="text-xs text-slate-400">
              A: 可以通过以下方式确认：
              <ul className="list-disc list-inside ml-3 mt-1 space-y-0.5">
                <li>在区块浏览器查看交易状态（交易哈希链接）</li>
                <li>在 OKX 钱包中查看交易历史</li>
                <li>检查接收地址的代币余额</li>
              </ul>
            </div>
          </div>

          <div className="rounded-lg border border-slate-700/50 bg-slate-900/30 p-4 space-y-2">
            <div className="font-semibold text-amber-300">Q: 添加网络时提示错误怎么办？</div>
            <div className="text-xs text-slate-400">
              A: 请检查：
              <ul className="list-disc list-inside ml-3 mt-1 space-y-0.5">
                <li>RPC URL 是否正确且可访问</li>
                <li>Chain ID 是否与网络匹配</li>
                <li>网络名称是否已存在（避免重复）</li>
                <li>尝试使用备选 RPC URL</li>
              </ul>
            </div>
          </div>
        </div>
      </div>

      {/* 提示 */}
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-200">
        <div className="font-semibold mb-1">💡 提示</div>
        <div className="text-emerald-300/80 space-y-1">
          <div>• 首次使用某个网络时，建议先添加网络再操作</div>
          <div>• 测试网代币仅用于测试，没有实际价值</div>
          <div>• 主网操作需要真实 ETH，请谨慎操作</div>
          <div>• 保存好代币合约地址，方便后续使用</div>
        </div>
      </div>
    </div>
  );
}
