import { useState } from "react";
import { useAccount, useChainId, useWaitForTransactionReceipt } from "wagmi";
import { FACTORY_ADDRESSES } from "../lib/factoryAddresses";
import { getExplorerBaseUrl } from "../lib/networks";
import { useWriteContract } from "wagmi";
import { parseUnits } from "viem";

const factoryAbi = [
  {
    inputs: [
      { internalType: "string", name: "name_", type: "string" },
      { internalType: "string", name: "symbol_", type: "string" },
      { internalType: "uint8", name: "decimals_", type: "uint8" },
      { internalType: "uint256", name: "initialSupply_", type: "uint256" },
    ],
    name: "createToken",
    outputs: [{ internalType: "address", name: "tokenAddr", type: "address" }],
    stateMutability: "nonpayable",
    type: "function",
  },
] as const;

export function TokenDeployer() {
  const { isConnected, address } = useAccount();
  const chainId = useChainId();

  const [name, setName] = useState("My Pro Token");
  const [symbol, setSymbol] = useState("MPT");
  const [decimals, setDecimals] = useState(18);
  const [supply, setSupply] = useState("1_000_000");

  const [createdToken, setCreatedToken] = useState<`0x${string}` | null>(null);

  const factoryAddress = FACTORY_ADDRESSES[chainId];

  const {
    data: hash,
    isPending,
    error,
    writeContractAsync,
  } = useWriteContract();

  const { isLoading: isConfirming, isSuccess: isConfirmed } =
    useWaitForTransactionReceipt({
      hash,
    });

  const explorerBase = getExplorerBaseUrl(chainId);

  async function handleDeploy() {
    if (!isConnected) return;
    if (!factoryAddress) {
      alert("当前网络暂未配置工厂合约地址，请先在前端配置文件中添加。");
      return;
    }
    if (!name.trim() || !symbol.trim()) return;

    const normalizedSupply = supply.replace(/_/g, "").trim();

    try {
      setCreatedToken(null);
      const value = parseUnits(normalizedSupply, 0);

      const txHash = await writeContractAsync({
        abi: factoryAbi,
        address: factoryAddress,
        functionName: "createToken",
        args: [name.trim(), symbol.trim(), decimals, value],
      });

      console.log("tx hash:", txHash);
    } catch (e) {
      console.error(e);
    }
  }

  return (
    <div className="rounded-3xl border border-slate-800/70 bg-bg-elevated/80 backdrop-blur-md shadow-neon max-w-md w-full mx-auto p-5 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold tracking-wide text-slate-200 uppercase">
            Token Factory
          </div>
          <div className="text-xs text-slate-400">
            在当前网络发行一枚全新的 ERC20 代币
          </div>
        </div>
        <div className="h-9 px-3 rounded-full border border-sky-500/40 bg-sky-500/10 text-[10px] uppercase tracking-wide flex items-center gap-1 text-sky-300 shadow-neon-soft">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>On-chain Launch</span>
        </div>
      </div>

      <div className="space-y-3 text-xs">
        <div className="space-y-1.5">
          <label className="flex items-center justify-between text-slate-300">
            <span>代币名称（Name）</span>
            <span className="text-[10px] text-slate-500">例如: Galaxy Credit</span>
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="flex items-center justify-between text-slate-300">
              <span>符号（Symbol）</span>
              <span className="text-[10px] text-slate-500">3-6 个字符</span>
            </label>
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              maxLength={10}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>

          <div className="space-y-1.5">
            <label className="flex items-center justify-between text-slate-300">
              <span>小数位（Decimals）</span>
              <span className="text-[10px] text-slate-500">通常为 18</span>
            </label>
            <input
              type="number"
              min={0}
              max={30}
              value={decimals}
              onChange={(e) => setDecimals(Number(e.target.value))}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="flex items-center justify-between text-slate-300">
            <span>初始发行量</span>
            <span className="text-[10px] text-slate-500">
              不含 10^decimals，例如填写 1_000_000
            </span>
          </label>
          <input
            value={supply}
            onChange={(e) => setSupply(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-slate-800/60 space-y-3">
        <button
          disabled={!isConnected || isPending || isConfirming}
          onClick={handleDeploy}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 text-black font-semibold text-sm py-2.5 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {!isConnected
            ? "请先连接钱包"
            : isPending || isConfirming
            ? "交易确认中..."
            : "发行代币（Deploy Token）"}
        </button>

        <div className="text-[11px] text-slate-400 space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-sky-400" />
            <span>你将成为代币的初始持有人，全部初始发行量都会打到你的地址。</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-400" />
            <span>所有逻辑完全在链上执行，你可以在区块浏览器中随时验证。</span>
          </div>
        </div>

        {hash && (
          <div className="mt-2 rounded-xl border border-sky-500/40 bg-sky-500/5 px-3 py-2 text-[11px] text-sky-100 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">交易已发出</span>
              {explorerBase && (
                <a
                  href={`${explorerBase}/tx/${hash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-300 hover:text-sky-200 underline underline-offset-4"
                >
                  在浏览器中查看
                </a>
              )}
            </div>
            <div className="text-slate-300">
              {isConfirming && "等待区块确认中..."}
              {isConfirmed && "交易已确认，稍后你可在 Etherscan 上查看新代币。"}
            </div>
          </div>
        )}

        {createdToken && (
          <div className="mt-1 rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-3 py-2 text-[11px] text-emerald-100 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold">代币已创建</span>
              {explorerBase && (
                <a
                  href={`${explorerBase}/token/${createdToken}`}
                  target="_blank"
                  rel="noreferrer"
                  className="text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
                >
                  在链上浏览
                </a>
              )}
            </div>
            <div className="break-all text-emerald-200">
              合约地址：{createdToken}
            </div>
          </div>
        )}

        {error && (
          <div className="mt-1 text-[11px] text-rose-300">
            交易失败：{error.shortMessage || error.message}
          </div>
        )}

        <div className="mt-1 text-[10px] text-slate-500">
          * 本工具只负责部署标准 ERC20 代币合约，不包含税费、自动做市等复杂逻辑，更适合作为专业项目的基础设施。
        </div>
      </div>
    </div>
  );
}

