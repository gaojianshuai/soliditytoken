import { useMemo, useState } from "react";
import type { Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { ERC20_ABI } from "../lib/erc20Abi";
import { UNISWAP_V2_FACTORY_ABI, UNISWAP_V2_ROUTER02_ABI } from "../lib/uniswapV2Abi";

type DexConfig = {
  name: string;
  factory: Address;
  router: Address;
  wrappedNative: Address; // WETH/WMATIC
  addLiquidityUrl: (token: string) => string;
};

const DEX_BY_CHAIN: Record<number, DexConfig> = {
  1: {
    name: "Uniswap V2 (Ethereum)",
    factory: "0x5C69bEe701ef814a2B6a3EDD4B1652CB9cc5aA6f",
    router: "0x7a250d5630B4cF539739dF2C5dAcb4c659F2488D",
    wrappedNative: "0xC02aaA39b223FE8D0A0e5C4F27eAD9083C756Cc2",
    addLiquidityUrl: (token) => `https://app.uniswap.org/add/v2/${token}/ETH`,
  },
  137: {
    name: "QuickSwap V2 (Polygon)",
    factory: "0x5757371414417b8c6caad45baef941abc7d3ab32",
    router: "0xa5E0829CaCEd8fFDD4De3c43696c57F7D7A678ff",
    wrappedNative: "0x0d500B1d8E8eF31E21C99d1Db9A6444d3ADf1270",
    addLiquidityUrl: (token) => `https://quickswap.exchange/#/add/${token}/ETH`,
  },
};

function toWeiFromNumber(amount: string, decimals: number): bigint {
  const v = Number(amount);
  if (!Number.isFinite(v) || v < 0) throw new Error("数量必须是非负数字");
  return BigInt(Math.floor(v * Math.pow(10, decimals)));
}

function applySlippage(amount: bigint, slippagePct: string): bigint {
  const s = Number(slippagePct);
  if (!Number.isFinite(s) || s < 0 || s > 50) throw new Error("滑点必须是 0~50 之间的数字");
  const bps = Math.floor(s * 100); // 1% => 100 bps
  const numerator = 10_000 - bps;
  return (amount * BigInt(numerator)) / 10_000n;
}

export function DexIntegrationTab() {
  const [selectedNetwork, setSelectedNetwork] = useState("mainnet");
  const [privateKey, setPrivateKey] = useState("");

  const [tokenAddress, setTokenAddress] = useState("");
  const [tokenAmount, setTokenAmount] = useState("1000");
  const [nativeAmount, setNativeAmount] = useState("0.1");
  const [slippagePct, setSlippagePct] = useState("1"); // 1%

  const [isLoading, setIsLoading] = useState(false);
  const [isCreatingPair, setIsCreatingPair] = useState(false);
  const [isAddingLiquidity, setIsAddingLiquidity] = useState(false);

  const [info, setInfo] = useState<{
    tokenSymbol?: string;
    tokenDecimals?: number;
    pair?: Address;
    allowance?: bigint;
  } | null>(null);

  const [status, setStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
  } | null>(null);

  const networkConfig = getNetworkConfig(selectedNetwork);
  const dex = useMemo(() => (networkConfig ? DEX_BY_CHAIN[networkConfig.chainId] : undefined), [networkConfig]);

  async function handleLoad() {
    setStatus(null);
    setInfo(null);

    if (!networkConfig) {
      setStatus({ type: "error", message: "无效的网络配置" });
      return;
    }
    if (!dex) {
      setStatus({
        type: "error",
        message: `当前网络暂未支持链上 DEX 操作（ChainId ${networkConfig.chainId}）。你仍可使用下方的跳转链接在官方 DEX 页面完成操作。`,
      });
      return;
    }
    if (!tokenAddress.trim()) {
      setStatus({ type: "error", message: "请先输入 ERC20 代币地址" });
      return;
    }

    setIsLoading(true);
    setStatus({ type: "info", message: "正在读取 DEX 与代币信息..." });

    try {
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const token = tokenAddress.trim() as Address;

      const [symbol, decimals, pair] = (await Promise.all([
        publicClient.readContract({ address: token, abi: ERC20_ABI, functionName: "symbol" }),
        publicClient.readContract({ address: token, abi: ERC20_ABI, functionName: "decimals" }),
        publicClient.readContract({
          address: dex.factory,
          abi: UNISWAP_V2_FACTORY_ABI,
          functionName: "getPair",
          args: [token, dex.wrappedNative],
        }),
      ])) as [string, number, Address];

      // allowance 需要私钥地址才能查（可选）
      let allowance: bigint | undefined;
      if (privateKey.trim()) {
        const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
        allowance = (await publicClient.readContract({
          address: token,
          abi: ERC20_ABI,
          functionName: "allowance",
          args: [account.address as Address, dex.router],
        })) as bigint;
      }

      setInfo({
        tokenSymbol: symbol,
        tokenDecimals: Number(decimals),
        pair,
        allowance,
      });

      setStatus({
        type: "success",
        message:
          pair && pair !== "0x0000000000000000000000000000000000000000"
            ? `已找到交易对：${pair}`
            : "当前交易对不存在，你可以点击“创建交易对”创建。",
      });
    } catch (e: any) {
      console.error(e);
      setStatus({ type: "error", message: e.message || "读取信息失败，请检查 token 地址和网络" });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleCreatePair() {
    setStatus(null);
    if (!networkConfig || !dex) {
      setStatus({ type: "error", message: "当前网络暂不支持链上创建交易对" });
      return;
    }
    if (!privateKey.trim()) {
      setStatus({ type: "error", message: "请先输入私钥（用于创建交易对交易签名）" });
      return;
    }
    if (!tokenAddress.trim()) {
      setStatus({ type: "error", message: "请先输入 ERC20 代币地址" });
      return;
    }

    setIsCreatingPair(true);
    setStatus({ type: "info", message: "正在创建交易对..." });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      const hash = await walletClient.writeContract({
        account,
        address: dex.factory,
        abi: UNISWAP_V2_FACTORY_ABI,
        functionName: "createPair",
        args: [tokenAddress.trim() as Address, dex.wrappedNative],
        chain: undefined,
      } as any);

      setStatus({ type: "info", message: "交易已发送，等待确认...", txHash: hash });
      await publicClient.waitForTransactionReceipt({ hash });
      setStatus({ type: "success", message: "交易对创建成功！", txHash: hash });
      await handleLoad();
    } catch (e: any) {
      console.error(e);
      setStatus({ type: "error", message: e.message || "创建交易对失败", txHash: e?.txHash });
    } finally {
      setIsCreatingPair(false);
    }
  }

  async function handleAddLiquidity() {
    setStatus(null);
    if (!networkConfig || !dex) {
      setStatus({ type: "error", message: "当前网络暂不支持链上添加流动性" });
      return;
    }
    if (!privateKey.trim()) {
      setStatus({ type: "error", message: "请先输入私钥（用于签名添加流动性交易）" });
      return;
    }
    if (!tokenAddress.trim()) {
      setStatus({ type: "error", message: "请先输入 ERC20 代币地址" });
      return;
    }

    setIsAddingLiquidity(true);
    setStatus({ type: "info", message: "正在准备添加流动性..." });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      // 读取 decimals 以转换 tokenAmount
      const decimals = (await publicClient.readContract({
        address: tokenAddress.trim() as Address,
        abi: ERC20_ABI,
        functionName: "decimals",
      })) as number;

      const amountTokenDesired = toWeiFromNumber(tokenAmount, Number(decimals));
      const amountEthDesired = toWeiFromNumber(nativeAmount, 18);

      const amountTokenMin = applySlippage(amountTokenDesired, slippagePct);
      const amountEthMin = applySlippage(amountEthDesired, slippagePct);

      // allowance 检查与 approve
      const allowance = (await publicClient.readContract({
        address: tokenAddress.trim() as Address,
        abi: ERC20_ABI,
        functionName: "allowance",
        args: [account.address as Address, dex.router],
      })) as bigint;

      if (allowance < amountTokenDesired) {
        setStatus({ type: "info", message: "正在授权 Router 使用代币..." });
        const approveHash = await walletClient.writeContract({
          account,
          address: tokenAddress.trim() as Address,
          abi: ERC20_ABI,
          functionName: "approve",
          args: [dex.router, amountTokenDesired],
          chain: undefined,
        } as any);
        await publicClient.waitForTransactionReceipt({ hash: approveHash });
      }

      const deadline = BigInt(Math.floor(Date.now() / 1000) + 60 * 20); // 20min

      setStatus({ type: "info", message: "正在发送添加流动性交易..." });
      const hash = await walletClient.writeContract({
        account,
        address: dex.router,
        abi: UNISWAP_V2_ROUTER02_ABI,
        functionName: "addLiquidityETH",
        args: [
          tokenAddress.trim() as Address,
          amountTokenDesired,
          amountTokenMin,
          amountEthMin,
          account.address as Address,
          deadline,
        ],
        value: amountEthDesired,
        chain: undefined,
      } as any);

      setStatus({ type: "info", message: "交易已发送，等待确认...", txHash: hash });
      await publicClient.waitForTransactionReceipt({ hash });
      setStatus({ type: "success", message: "添加流动性成功！", txHash: hash });

      await handleLoad();
    } catch (e: any) {
      console.error(e);
      setStatus({ type: "error", message: e.message || "添加流动性失败" });
    } finally {
      setIsAddingLiquidity(false);
    }
  }

  const dexLink = dex && tokenAddress.trim() ? dex.addLiquidityUrl(tokenAddress.trim()) : null;

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 px-4 py-3 text-xs text-sky-100 space-y-1">
        <div className="font-semibold">🧩 DEX 集成（AMM）</div>
        <div className="text-sky-100/80">
          支持链上创建交易对与添加流动性（V2 AMM）。目前提供 Ethereum 主网与 Polygon 主网的链上直连；
          其它链可使用官方 DEX 页面跳转完成操作。
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-2">
          <label className="text-sm text-slate-300">🔑 私钥（用于签名）</label>
          <input
            type="password"
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">🌐 网络</label>
          <select
            value={selectedNetwork}
            onChange={(e) => setSelectedNetwork(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          >
            {Object.entries(NETWORK_CONFIGS).map(([key, config]) => (
              <option key={key} value={key}>
                {config.name} (Chain ID: {config.chainId})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">🪙 ERC20 代币地址</label>
          <input
            value={tokenAddress}
            onChange={(e) => setTokenAddress(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-2 justify-end">
        <button
          type="button"
          onClick={handleLoad}
          disabled={isLoading || !tokenAddress.trim()}
          className="inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs px-4 py-2 hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? "加载中..." : "🔍 读取交易对信息"}
        </button>
        {dexLink && (
          <a
            href={dexLink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center rounded-2xl bg-sky-600/80 text-white font-semibold text-xs px-4 py-2 hover:bg-sky-500 transition-all"
          >
            在 DEX 页面添加流动性
          </a>
        )}
      </div>

      {info && dex && (
        <div className="rounded-xl border border-slate-800/80 bg-black/40 px-4 py-3 text-xs text-slate-200 space-y-1">
          <div>
            <span className="font-semibold">DEX：</span>
            {dex.name}
          </div>
          <div>
            <span className="font-semibold">代币：</span>
            {info.tokenSymbol} · decimals {info.tokenDecimals}
          </div>
          <div>
            <span className="font-semibold">交易对（Token / WrappedNative）：</span>{" "}
            <span className="font-mono break-all">{info.pair}</span>
          </div>
        </div>
      )}

      {dex && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4">
          <div className="md:col-span-1 space-y-2">
            <div className="text-sm font-semibold text-slate-200">创建交易对</div>
            <div className="text-xs text-slate-400">
              如果 getPair 返回 0x0，说明交易对不存在。创建后再添加流动性。
            </div>
            <button
              type="button"
              onClick={handleCreatePair}
              disabled={isCreatingPair || !privateKey.trim() || !tokenAddress.trim()}
              className="w-full inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-semibold text-xs py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCreatingPair ? "创建中..." : "➕ 创建交易对"}
            </button>
          </div>

          <div className="md:col-span-2 space-y-3">
            <div className="text-sm font-semibold text-slate-200">添加流动性</div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="space-y-1">
                <label className="text-slate-300">Token 数量</label>
                <input
                  value={tokenAmount}
                  onChange={(e) => setTokenAmount(e.target.value)}
                  className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-300">原生币数量</label>
                <input
                  value={nativeAmount}
                  onChange={(e) => setNativeAmount(e.target.value)}
                  className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
                />
              </div>
              <div className="space-y-1">
                <label className="text-slate-300">滑点（%）</label>
                <input
                  value={slippagePct}
                  onChange={(e) => setSlippagePct(e.target.value)}
                  className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={handleAddLiquidity}
              disabled={isAddingLiquidity || !privateKey.trim() || !tokenAddress.trim()}
              className="w-full inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-sky-500 via-cyan-500 to-violet-500 text-white font-semibold text-sm py-2.5 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isAddingLiquidity ? "添加中..." : "💧 添加流动性（自动 Approve）"}
            </button>
            <div className="text-[10px] text-slate-500">
              说明：本功能会先检查 allowance，不足时自动调用 approve(router, amountTokenDesired)，再调用 addLiquidityETH。
            </div>
          </div>
        </div>
      )}

      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-1 ${
            status.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
              : status.type === "error"
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-sky-500/40 bg-sky-500/5 text-sky-100"
          }`}
        >
          <div className="font-semibold">
            {status.type === "success" && "✅ "}
            {status.type === "error" && "❌ "}
            {status.type === "info" && "⏳ "}
            {status.message}
          </div>
          {status.txHash && networkConfig && (
            <div className="text-xs">
              交易哈希:{" "}
              <a
                href={`${networkConfig.explorerUrl}/tx/${status.txHash}`}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-sky-300 break-all"
              >
                {status.txHash}
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

