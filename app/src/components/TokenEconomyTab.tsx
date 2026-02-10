import { useState } from "react";
import type { Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { VESTING_WALLET_ABI } from "../lib/vestingWalletAbi";
import { ERC20_ABI } from "../lib/erc20Abi";

export function TokenEconomyTab() {
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [privateKey, setPrivateKey] = useState("");

  const [vestingAddress, setVestingAddress] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [isReleasing, setIsReleasing] = useState(false);

  const [status, setStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
  } | null>(null);

  const [vestingInfo, setVestingInfo] = useState<{
    beneficiary: Address;
    start: bigint;
    duration: bigint;
    released: bigint;
    releasable: bigint;
    tokenSymbol: string;
    tokenDecimals: number;
  } | null>(null);

  const networkConfig = getNetworkConfig(selectedNetwork);

  async function handleLoadVesting() {
    setStatus(null);

    if (!vestingAddress.trim() || !tokenAddress.trim()) {
      setStatus({
        type: "error",
        message: "请先填写锁仓合约地址和代币合约地址",
      });
      return;
    }

    if (!networkConfig) {
      setStatus({
        type: "error",
        message: "无效的网络配置",
      });
      return;
    }

    setIsLoading(true);
    setStatus({
      type: "info",
      message: "正在查询锁仓计划...",
    });

    try {
      const publicClient = await createPublicClientWithFallback(networkConfig);

      const vestAddr = vestingAddress.trim() as Address;
      const tokenAddr = tokenAddress.trim() as Address;

      const [beneficiary, start, duration, released, releasable] = (await Promise.all([
        publicClient.readContract({
          address: vestAddr,
          abi: VESTING_WALLET_ABI,
          functionName: "beneficiary",
        }),
        publicClient.readContract({
          address: vestAddr,
          abi: VESTING_WALLET_ABI,
          functionName: "start",
        }),
        publicClient.readContract({
          address: vestAddr,
          abi: VESTING_WALLET_ABI,
          functionName: "duration",
        }),
        publicClient.readContract({
          address: vestAddr,
          abi: VESTING_WALLET_ABI,
          functionName: "released",
          args: [tokenAddr],
        }),
        publicClient.readContract({
          address: vestAddr,
          abi: VESTING_WALLET_ABI,
          functionName: "releasable",
          args: [tokenAddr],
        }),
      ])) as [Address, bigint, bigint, bigint, bigint];

      const [decimals, symbol] = (await Promise.all([
        publicClient.readContract({
          address: tokenAddr,
          abi: ERC20_ABI,
          functionName: "decimals",
        }),
        publicClient.readContract({
          address: tokenAddr,
          abi: ERC20_ABI,
          functionName: "symbol",
        }),
      ])) as [number, string];

      setVestingInfo({
        beneficiary,
        start,
        duration,
        released,
        releasable,
        tokenSymbol: symbol,
        tokenDecimals: Number(decimals),
      });

      setStatus({
        type: "success",
        message: "锁仓计划信息已加载完成。",
      });
    } catch (error: any) {
      console.error("加载锁仓信息失败:", error);
      setStatus({
        type: "error",
        message: error.message || "加载锁仓信息失败，请检查合约地址和网络配置。",
      });
      setVestingInfo(null);
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRelease() {
    setStatus(null);

    if (!privateKey.trim()) {
      setStatus({
        type: "error",
        message: "请先输入受益人私钥（或拥有 release 权限的钱包私钥）",
      });
      return;
    }

    if (!vestingAddress.trim() || !tokenAddress.trim()) {
      setStatus({
        type: "error",
        message: "请先填写锁仓合约地址和代币合约地址",
      });
      return;
    }

    if (!networkConfig) {
      setStatus({
        type: "error",
        message: "无效的网络配置",
      });
      return;
    }

    setIsReleasing(true);
    setStatus({
      type: "info",
      message: "正在发送释放交易...",
    });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      const hash = await walletClient.writeContract({
        account,
        address: vestingAddress.trim() as Address,
        abi: VESTING_WALLET_ABI,
        functionName: "release",
        args: [tokenAddress.trim() as Address],
        chain: undefined,
      } as any);

      setStatus({
        type: "info",
        message: "释放交易已发送，等待确认...",
        txHash: hash,
      });

      await publicClient.waitForTransactionReceipt({ hash });

      setStatus({
        type: "success",
        message: "释放成功！锁仓计划中的可解锁代币已转给受益人。",
        txHash: hash,
      });

      // 释放后刷新锁仓信息
      await handleLoadVesting();
    } catch (error: any) {
      console.error("释放失败:", error);
      setStatus({
        type: "error",
        message:
          error.message ||
          "释放失败，请确认当前账户为受益人或具有释放权限，且当前存在可释放的代币。",
      });
    } finally {
      setIsReleasing(false);
    }
  }

  function formatAmount(amount: bigint, decimals: number): string {
    if (amount === 0n) return "0";
    const base = Math.pow(10, decimals);
    return (Number(amount) / base).toFixed(4);
  }

  function formatTimestamp(ts: bigint): string {
    if (ts === 0n) return "-";
    const ms = Number(ts) * 1000;
    return new Date(ms).toLocaleString();
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3 text-sm text-emerald-50">
        <div className="font-semibold mb-1">🎯 代币经济模型 & 锁仓控制台</div>
        <div className="text-emerald-100/80 text-xs space-y-1">
          <p>
            本面板围绕 <span className="font-mono">TokenVestingWallet</span> 提供可直接使用的锁仓计划查询与释放功能，
            帮助你为团队、投资人和社区设计专业的 Tokenomics。
          </p>
          <p>
            推荐工作流：使用 Hardhat 部署锁仓合约 → 通过本页面实时查看每个锁仓计划的进度，并按时间释放可解锁代币。
          </p>
        </div>
      </div>

      {/* 基础说明：合约与参数规划 */}
      <div className="space-y-4">
        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">1. 线性锁仓合约：TokenVestingWallet</h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            在 `hardhat/contracts/TokenVesting.sol` 中内置的{" "}
            <span className="font-mono">TokenVestingWallet</span> 基于 OpenZeppelin{" "}
            <span className="font-mono">VestingWallet</span> 实现：
          </p>
          <ul className="list-disc list-inside text-xs text-slate-300 space-y-1">
            <li>支持对任意 ERC20 代币进行线性释放；</li>
            <li>核心参数：受益人地址、开始时间（秒）、持续时间（秒）；</li>
            <li>受益人按时间调用 <span className="font-mono">release(IERC20 token)</span> 提取已解锁部分。</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-slate-200">2. 示例锁仓参数规划</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-slate-300">
            <div className="rounded-xl border border-slate-700/70 bg-black/40 p-3 space-y-1">
              <div className="font-semibold text-sky-300">团队锁仓</div>
              <div>开始时间：TGE 后 6 个月</div>
              <div>持续时间：24 个月线性释放</div>
              <div>地址：Team Multisig</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-black/40 p-3 space-y-1">
              <div className="font-semibold text-emerald-300">社区激励</div>
              <div>开始时间：TGE 后立即</div>
              <div>持续时间：12 个月线性释放</div>
              <div>地址：社区运营钱包</div>
            </div>
            <div className="rounded-xl border border-slate-700/70 bg-black/40 p-3 space-y-1">
              <div className="font-semibold text-violet-300">投资人</div>
              <div>开始时间：TGE 后 3 个月</div>
              <div>持续时间：18 个月线性释放</div>
              <div>地址：各投资人地址</div>
            </div>
          </div>
        </section>
      </div>

      {/* 实际操作：锁仓查询与释放 */}
      <section className="space-y-4 rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">3. 锁仓计划查询与释放</h3>
          <span className="text-[10px] text-slate-500">
            请确保锁仓合约与代币均已在当前选择的网络上部署
          </span>
        </div>

        {/* 配置：私钥 + 网络 */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label className="flex items-center justify-between text-slate-300">
              <span>🔑 受益人私钥</span>
              <span className="text-[10px] text-slate-500">用于调用 release</span>
            </label>
            <input
              type="password"
              value={privateKey}
              onChange={(e) => setPrivateKey(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all font-mono"
            />
          </div>

          <div className="space-y-1">
            <label className="text-slate-300">🌐 网络</label>
            <select
              value={selectedNetwork}
              onChange={(e) => setSelectedNetwork(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all"
            >
              {Object.entries(NETWORK_CONFIGS).map(([key, config]) => (
                <option key={key} value={key}>
                  {config.name} (Chain ID: {config.chainId})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label className="text-slate-300">💰 计价与单位</label>
            <div className="rounded-xl border border-slate-700/80 bg-black/40 px-3 py-2 text-[11px] text-slate-400">
              显示金额将按代币的 <span className="font-mono">decimals</span> 转换，单位为代币本身（例如
              MAT、LGT）。
            </div>
          </div>
        </div>

        {/* 合约地址配置 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-slate-300">🔒 锁仓合约地址 (TokenVestingWallet)</label>
            <input
              value={vestingAddress}
              onChange={(e) => setVestingAddress(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-300">🪙 被锁仓的 ERC20 代币地址</label>
            <input
              value={tokenAddress}
              onChange={(e) => setTokenAddress(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 justify-end">
          <button
            type="button"
            disabled={isLoading || !vestingAddress.trim() || !tokenAddress.trim()}
            onClick={handleLoadVesting}
            className="inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs px-4 py-2 hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "查询中..." : "🔍 查询锁仓信息"}
          </button>
          <button
            type="button"
            disabled={isReleasing || !privateKey.trim() || !vestingAddress.trim() || !tokenAddress.trim()}
            onClick={handleRelease}
            className="inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-semibold text-xs px-4 py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isReleasing ? "释放中..." : "🔓 释放可解锁代币"}
          </button>
        </div>

        {/* 显示锁仓信息 */}
        {vestingInfo && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3 text-xs text-emerald-50 space-y-2">
            <div className="flex items-center justify-between">
              <div className="font-semibold">当前锁仓计划</div>
              <div className="text-[10px] text-emerald-200/80">
                代币：{vestingInfo.tokenSymbol} · 精度：{vestingInfo.tokenDecimals}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <div className="text-emerald-200/80">受益人</div>
                <div className="font-mono text-[11px] break-all">{vestingInfo.beneficiary}</div>
              </div>
              <div>
                <div className="text-emerald-200/80">开始时间</div>
                <div>{formatTimestamp(vestingInfo.start)}</div>
              </div>
              <div>
                <div className="text-emerald-200/80">结束时间（开始 + 持续）</div>
                <div>{formatTimestamp(vestingInfo.start + vestingInfo.duration)}</div>
              </div>
              <div>
                <div className="text-emerald-200/80">已释放数量</div>
                <div>
                  {formatAmount(vestingInfo.released, vestingInfo.tokenDecimals)}{" "}
                  {vestingInfo.tokenSymbol}
                </div>
              </div>
              <div>
                <div className="text-emerald-200/80">当前可释放数量</div>
                <div>
                  {formatAmount(vestingInfo.releasable, vestingInfo.tokenDecimals)}{" "}
                  {vestingInfo.tokenSymbol}
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* 部署说明 */}
      <section className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-200">4. 如何通过 Hardhat 部署锁仓合约</h3>
        <ol className="list-decimal list-inside text-xs text-slate-300 space-y-1">
          <li>在 `hardhat` 目录运行 `npx hardhat run scripts/deployVesting.ts --network yourNetwork`；</li>
          <li>在脚本中设置受益人地址、开始时间和持续时间等参数；</li>
          <li>部署 `TokenVestingWallet`，记录返回的合约地址；</li>
          <li>通过 ERC20 的 `transfer` 或区块浏览器，将需要锁仓的代币转入该地址。</li>
        </ol>
        <p className="text-xs text-amber-300/80">
          注意：锁仓合约一旦部署并转入代币，参数通常不可修改，请在测试网充分演练后再上主网。
        </p>
      </section>

      {/* 安全提示 */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-[11px] text-amber-200 space-y-1">
        <div className="font-semibold mb-1">⚠️ 安全提示</div>
        <div>• 建议使用多签钱包作为团队/金库的受益人地址，避免单点私钥风险。</div>
        <div>• 锁仓参数需经社区或治理流程确认后再部署到主网。</div>
        <div>• 释放操作同样可以通过 Governor 提案触发，实现完全治理化的 Tokenomics。</div>
      </div>
    </div>
  );
}

