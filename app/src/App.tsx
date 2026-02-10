import { useState } from "react";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { SimpleTokenDeployer } from "./components/SimpleTokenDeployer";
import { WalletDashboard } from "./components/WalletDashboard";
import { HistoryPanel } from "./components/HistoryPanel";
import { TokenEconomyTab } from "./components/TokenEconomyTab";
import { GovernanceTab } from "./components/GovernanceTab";
import { ExplorerTab } from "./components/ExplorerTab";
import { CommunityTab } from "./components/CommunityTab";
import { DexIntegrationTab } from "./components/DexIntegrationTab";
import { AdvancedFeaturesTab } from "./components/AdvancedFeaturesTab";

type AppMainTab =
  | "launch"
  | "dashboard"
  | "history"
  | "tokenomics"
  | "governance"
  | "dex"
  | "advanced"
  | "explorer"
  | "community";

function App() {
  const [mainTab, setMainTab] = useState<AppMainTab>("launch");

  return (
    <div className="min-h-screen bg-gradient-to-b from-black via-bg-deep to-black text-slate-100">
      <div className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.2),_transparent_50%),_radial-gradient(circle_at_bottom,_rgba(34,197,94,0.15),_transparent_55%)]" />
      <header className="flex items-center justify-between px-6 md:px-12 py-5 border-b border-slate-800/70 bg-black/40 backdrop-blur-xs">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-2xl bg-gradient-to-br from-accent-neon to-accent-neon-soft shadow-neon flex items-center justify-center text-black font-black text-xl">
            L
          </div>
          <div>
            <div className="text-lg md:text-xl font-semibold tracking-tight">
              Launchpad Studio
            </div>
            <div className="text-xs text-slate-400">
              Launch ERC20, ERC721 & more on mainnet & testnet
            </div>
          </div>
        </div>
        <ConnectButton />
      </header>

      <main className="px-6 md:px-12 py-8 md:py-12">
        <section className="max-w-6xl mx-auto space-y-8">
          {/* 介绍区域 */}
          <div className="space-y-6">
            <div className="text-center space-y-4">
              <h1 className="text-4xl md:text-5xl font-bold tracking-tight">
                <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                  专业的代币发布与管理平台
                </span>
              </h1>
              <p className="text-base md:text-lg text-slate-300 leading-relaxed max-w-2xl mx-auto">
                一键发布 ERC20、ERC721、ERC1155 以及自定义合约，并通过资产看板与历史记录全面掌控你的
                Web3 项目。
              </p>
            </div>

            {/* 顶部主导航 Tab */}
            <div className="flex items-center justify-center">
              <div className="inline-flex rounded-full border border-slate-800/80 bg-black/40 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => setMainTab("launch")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "launch"
                      ? "bg-sky-500 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🚀 发布中心
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("dashboard")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "dashboard"
                      ? "bg-emerald-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  📊 资产看板
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("history")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "history"
                      ? "bg-violet-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  📜 操作历史
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("tokenomics")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "tokenomics"
                      ? "bg-emerald-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  📦 代币经济
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("governance")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "governance"
                      ? "bg-violet-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🏛️ 治理
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("dex")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "dex"
                      ? "bg-cyan-300 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🧩 DEX
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("advanced")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "advanced"
                      ? "bg-amber-300 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🛡️ 高级
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("explorer")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "explorer"
                      ? "bg-sky-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  🌐 浏览器
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab("community")}
                  className={`px-4 py-1.5 rounded-full transition-all ${
                    mainTab === "community"
                      ? "bg-amber-400 text-black font-semibold shadow-neon"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  💬 社区
                </button>
              </div>
            </div>
          </div>

          {/* 主功能区域：三个大模块切换 */}
          {mainTab === "launch" && <SimpleTokenDeployer />}
          {mainTab === "dashboard" && <WalletDashboard />}
          {mainTab === "history" && <HistoryPanel />}
          {mainTab === "tokenomics" && <TokenEconomyTab />}
          {mainTab === "governance" && <GovernanceTab />}
          {mainTab === "dex" && <DexIntegrationTab />}
          {mainTab === "advanced" && <AdvancedFeaturesTab />}
          {mainTab === "explorer" && <ExplorerTab />}
          {mainTab === "community" && <CommunityTab />}
        </section>
      </main>
    </div>
  );
}

export default App;

