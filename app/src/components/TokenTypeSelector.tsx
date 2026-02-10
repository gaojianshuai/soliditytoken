import { useState } from "react";

export type TokenType = "ERC20" | "ERC721" | "ERC1155" | "Custom";

interface TokenTypeSelectorProps {
  selectedType: TokenType;
  onTypeChange: (type: TokenType) => void;
}

export function TokenTypeSelector({ selectedType, onTypeChange }: TokenTypeSelectorProps) {
  const tokenTypes: { type: TokenType; label: string; icon: string; description: string; available: boolean }[] = [
    {
      type: "ERC20",
      label: "ERC20 代币",
      icon: "🪙",
      description: "标准可替代代币，用于支付和交易",
      available: true,
    },
    {
      type: "ERC721",
      label: "ERC721 NFT",
      icon: "🖼️",
      description: "非同质化代币，每个代币都是唯一的",
      available: true,
    },
    {
      type: "ERC1155",
      label: "ERC1155 多代币",
      icon: "📦",
      description: "单合约管理多种 TokenId，适合游戏、道具等场景",
      available: true,
    },
    {
      type: "Custom",
      label: "自定义合约",
      icon: "⚙️",
      description: "字节码或 Artifact JSON + 参数表单部署",
      available: true,
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-3">
      {tokenTypes.map((tokenType) => (
        <button
          key={tokenType.type}
          onClick={() => tokenType.available && onTypeChange(tokenType.type)}
          disabled={!tokenType.available}
          className={`relative rounded-xl border-2 p-4 text-left transition-all ${
            selectedType === tokenType.type
              ? "border-sky-500 bg-sky-500/10 shadow-lg shadow-sky-500/20"
              : tokenType.available
              ? "border-slate-700/50 bg-slate-900/30 hover:border-slate-600 hover:bg-slate-900/50"
              : "border-slate-800/30 bg-slate-900/10 opacity-50 cursor-not-allowed"
          }`}
        >
          <div className="flex items-start gap-3">
            <div className="text-2xl">{tokenType.icon}</div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-slate-200 mb-1">
                {tokenType.label}
                {!tokenType.available && (
                  <span className="ml-2 text-[10px] text-slate-500 bg-slate-800/50 px-1.5 py-0.5 rounded">
                    即将推出
                  </span>
                )}
              </div>
              <div className="text-xs text-slate-400">{tokenType.description}</div>
            </div>
            {selectedType === tokenType.type && (
              <div className="absolute top-2 right-2">
                <div className="h-2 w-2 rounded-full bg-sky-400"></div>
              </div>
            )}
          </div>
        </button>
      ))}
    </div>
  );
}
