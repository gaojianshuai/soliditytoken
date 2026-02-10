import { useState } from "react";
import { TokenTypeSelector, type TokenType } from "./TokenTypeSelector";
import { TokenDeployTab } from "./TokenDeployTab";
import { ERC721DeployTab } from "./ERC721DeployTab";
import { ERC1155DeployTab } from "./ERC1155DeployTab";
import { TokenTransferTab } from "./TokenTransferTab";
import { TokenPriceTab } from "./TokenPriceTab";
import { WalletGuideTab } from "./WalletGuideTab";
import { CustomContractDeployTab } from "./CustomContractDeployTab";

type MainTabType = "deploy" | "transfer" | "price" | "guide";

export function SimpleTokenDeployer() {
  const [activeMainTab, setActiveMainTab] = useState<MainTabType>("deploy");
  const [selectedTokenType, setSelectedTokenType] = useState<TokenType>("ERC20");
  const [deployedTokenAddress, setDeployedTokenAddress] = useState("");
  const [deployedTokenType, setDeployedTokenType] = useState<TokenType>("ERC20");

  const mainTabs = [
    { id: "deploy" as MainTabType, label: "🚀 发布代币", icon: "🚀" },
    { id: "transfer" as MainTabType, label: "💸 转账代币", icon: "💸" },
    { id: "price" as MainTabType, label: "💰 价格管理", icon: "💰" },
    { id: "guide" as MainTabType, label: "📱 钱包指南", icon: "📱" },
  ];

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-5xl w-full mx-auto overflow-hidden">
      {/* 头部 */}
      <div className="border-b border-slate-800/70 bg-black/40 px-6 py-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-lg font-semibold tracking-wide text-slate-200 uppercase mb-1">
              Pro Token Launchpad
            </div>
            <div className="text-xs text-slate-400">
              专业的代币发布与管理平台 - 支持 ERC20、ERC721 等多种标准
            </div>
          </div>
          <div className="h-9 px-3 rounded-full border border-emerald-500/40 bg-emerald-500/10 text-[10px] uppercase tracking-wide flex items-center gap-1 text-emerald-300 shadow-neon-soft">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            <span>Professional</span>
          </div>
        </div>
      </div>

      {/* 主标签页导航 */}
      <div className="flex border-b border-slate-800/70 bg-black/20">
        {mainTabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveMainTab(tab.id)}
            className={`flex-1 px-4 py-3 text-sm font-medium transition-all relative ${
              activeMainTab === tab.id
                ? "text-sky-300 bg-sky-500/10"
                : "text-slate-400 hover:text-slate-300 hover:bg-slate-900/30"
            }`}
          >
            <span className="flex items-center justify-center gap-2">
              <span>{tab.icon}</span>
              <span className="hidden sm:inline">{tab.label}</span>
              <span className="sm:hidden">{tab.label.split(" ")[1]}</span>
            </span>
            {activeMainTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400" />
            )}
          </button>
        ))}
      </div>

      {/* 标签页内容 */}
      <div className="p-6 md:p-8 space-y-4">
        {/* 最近部署的合约快捷入口 */}
        {deployedTokenAddress && (
          <div className="rounded-2xl border border-slate-800/70 bg-black/40 px-4 py-3 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-slate-200">
                <span className="text-base">📡</span>
                <span className="font-semibold">
                  最近部署的{deployedTokenType === "ERC721" ? " NFT 合约" : "代币合约"}
                </span>
              </div>
              <div className="font-mono text-[11px] text-slate-400 break-all">
                {deployedTokenAddress}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <button
                type="button"
                onClick={() => setActiveMainTab("transfer")}
                className="inline-flex items-center justify-center rounded-full px-3 py-1.5 bg-slate-800/80 text-slate-100 hover:bg-slate-700 text-[11px] transition-colors"
              >
                💸 去转账
              </button>
              {deployedTokenType === "ERC20" && (
                <button
                  type="button"
                  onClick={() => setActiveMainTab("price")}
                  className="inline-flex items-center justify-center rounded-full px-3 py-1.5 bg-sky-600/80 text-white hover:bg-sky-500 text-[11px] transition-colors"
                >
                  💰 管理价格
                </button>
              )}
            </div>
          </div>
        )}

        {activeMainTab === "deploy" && (
          <div className="space-y-6">
            {/* 代币类型选择器 */}
            <div className="space-y-3">
              <div className="text-sm font-semibold text-slate-300">选择代币类型</div>
              <TokenTypeSelector
                selectedType={selectedTokenType}
                onTypeChange={setSelectedTokenType}
              />
            </div>

            {/* 根据选择的类型显示对应的部署表单 */}
            {selectedTokenType === "ERC20" && (
              <div className="pt-4 border-t border-slate-800/60">
                <div className="text-sm font-semibold text-slate-300 mb-4">ERC20 代币部署</div>
                <TokenDeployTab
                  onDeploySuccess={(tokenAddress) => {
                    setDeployedTokenAddress(tokenAddress);
                    setDeployedTokenType("ERC20");
                  }}
                />
              </div>
            )}

            {selectedTokenType === "ERC721" && (
              <div className="pt-4 border-t border-slate-800/60">
                <div className="text-sm font-semibold text-slate-300 mb-4">ERC721 NFT 部署</div>
                <ERC721DeployTab
                  onDeploySuccess={(nftAddress) => {
                    setDeployedTokenAddress(nftAddress);
                    setDeployedTokenType("ERC721");
                  }}
                />
              </div>
            )}

            {selectedTokenType === "ERC1155" && (
              <div className="pt-4 border-t border-slate-800/60">
                <div className="text-sm font-semibold text-slate-300 mb-4">ERC1155 多代币部署</div>
                <ERC1155DeployTab
                  onDeploySuccess={(addr) => {
                    setDeployedTokenAddress(addr);
                    setDeployedTokenType("ERC1155");
                  }}
                />
              </div>
            )}

            {selectedTokenType === "Custom" && (
              <div className="pt-4 border-t border-slate-800/60">
                <div className="text-sm font-semibold text-slate-300 mb-4">自定义合约部署</div>
                <CustomContractDeployTab />
              </div>
            )}
          </div>
        )}

        {activeMainTab === "transfer" && (
          <TokenTransferTab defaultTokenAddress={deployedTokenAddress} />
        )}

        {activeMainTab === "price" && (
          <TokenPriceTab defaultTokenAddress={deployedTokenAddress} />
        )}

        {activeMainTab === "guide" && <WalletGuideTab />}
      </div>
    </div>
  );
}
