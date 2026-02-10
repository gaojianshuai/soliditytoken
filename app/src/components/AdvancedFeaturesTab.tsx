import { useState } from "react";
import type { Address } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { ERC20_ABI } from "../lib/erc20Abi";
import { ADVANCED_TOKEN_ABI, roleHash } from "../lib/advancedTokenAbi";

const DEAD_ADDRESS = "0x000000000000000000000000000000000000dEaD" as Address;

function toUnits(amount: string, decimals: number): bigint {
  const v = Number(amount);
  if (!Number.isFinite(v) || v < 0) throw new Error("数量必须是非负数字");
  return BigInt(Math.floor(v * Math.pow(10, decimals)));
}

export function AdvancedFeaturesTab() {
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [privateKey, setPrivateKey] = useState("");
  const [tokenAddress, setTokenAddress] = useState("");

  // burn
  const [burnAmount, setBurnAmount] = useState("0");
  const [burnMode, setBurnMode] = useState<"burnFunction" | "transferDead">("burnFunction");

  // whitelist
  const [whitelistEnabled, setWhitelistEnabled] = useState<boolean | null>(null);
  const [whitelistTarget, setWhitelistTarget] = useState("");
  const [whitelistAllowed, setWhitelistAllowed] = useState(true);

  // roles
  const [roleName, setRoleName] = useState<"MINTER_ROLE" | "WHITELIST_ADMIN_ROLE" | "PAUSER_ROLE">("MINTER_ROLE");
  const [roleAccount, setRoleAccount] = useState("");

  // owner transfer
  const [newOwner, setNewOwner] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const [isWorking, setIsWorking] = useState(false);
  const [tokenMeta, setTokenMeta] = useState<{ symbol: string; decimals: number; owner?: Address } | null>(null);

  const [status, setStatus] = useState<{ type: "success" | "error" | "info"; message: string; txHash?: string } | null>(
    null,
  );

  const networkConfig = getNetworkConfig(selectedNetwork);

  async function withClients() {
    if (!networkConfig) throw new Error("无效的网络配置");
    if (!privateKey.trim()) throw new Error("请先输入私钥");
    if (!tokenAddress.trim()) throw new Error("请先输入代币地址");

    const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
    const publicClient = await createPublicClientWithFallback(networkConfig);
    const walletClient = await createWalletClientWithFallback(networkConfig, account);
    return { account, publicClient, walletClient };
  }

  async function handleLoad() {
    setStatus(null);
    setTokenMeta(null);
    setWhitelistEnabled(null);

    if (!networkConfig) {
      setStatus({ type: "error", message: "无效的网络配置" });
      return;
    }
    if (!tokenAddress.trim()) {
      setStatus({ type: "error", message: "请先输入代币地址" });
      return;
    }

    setIsLoading(true);
    setStatus({ type: "info", message: "正在读取代币信息..." });

    try {
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const token = tokenAddress.trim() as Address;

      const [symbol, decimals] = (await Promise.all([
        publicClient.readContract({ address: token, abi: ERC20_ABI, functionName: "symbol" }),
        publicClient.readContract({ address: token, abi: ERC20_ABI, functionName: "decimals" }),
      ])) as [string, number];

      let owner: Address | undefined;
      try {
        owner = (await publicClient.readContract({
          address: token,
          abi: ADVANCED_TOKEN_ABI,
          functionName: "owner",
        })) as Address;
      } catch {
        // not an advanced token
      }

      let enabled: boolean | null = null;
      try {
        enabled = (await publicClient.readContract({
          address: token,
          abi: ADVANCED_TOKEN_ABI,
          functionName: "whitelistEnabled",
        })) as boolean;
      } catch {
        enabled = null;
      }

      setTokenMeta({ symbol, decimals: Number(decimals), owner });
      setWhitelistEnabled(enabled);

      setStatus({
        type: "success",
        message:
          enabled === null
            ? "已读取 ERC20 信息（该代币可能不是 LaunchTokenAdvanced，白名单/角色等高级功能不可用）。"
            : "已读取代币与高级功能状态。",
      });
    } catch (e: any) {
      setStatus({ type: "error", message: e.message || "读取代币信息失败" });
    } finally {
      setIsLoading(false);
    }
  }

  async function sendTx(action: () => Promise<`0x${string}`>, okMsg: string) {
    setIsWorking(true);
    try {
      const hash = await action();
      setStatus({ type: "info", message: "交易已发送，等待确认...", txHash: hash });
      if (networkConfig) {
        const { publicClient } = await withClients();
        await publicClient.waitForTransactionReceipt({ hash });
      }
      setStatus({ type: "success", message: okMsg, txHash: hash });
      await handleLoad();
    } catch (e: any) {
      setStatus({ type: "error", message: e.message || "交易失败" });
    } finally {
      setIsWorking(false);
    }
  }

  async function handleBurn() {
    setStatus(null);
    if (!tokenMeta) {
      setStatus({ type: "error", message: "请先点击“读取代币信息”" });
      return;
    }

    const amountUnits = toUnits(burnAmount, tokenMeta.decimals);
    if (amountUnits <= 0n) {
      setStatus({ type: "error", message: "销毁数量必须大于 0" });
      return;
    }

    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      const token = tokenAddress.trim() as Address;

      if (burnMode === "burnFunction") {
        // burn(amount)
        return await walletClient.writeContract({
          account,
          address: token,
          abi: ADVANCED_TOKEN_ABI,
          functionName: "burn",
          args: [amountUnits],
          chain: undefined,
        } as any);
      }

      // transfer to dead address (generic ERC20)
      return await walletClient.writeContract({
        account,
        address: token,
        abi: ERC20_ABI,
        functionName: "transfer",
        args: [DEAD_ADDRESS, amountUnits],
        chain: undefined,
      } as any);
    }, "销毁/转入黑洞地址成功！");
  }

  async function handleSetWhitelistEnabled(enabled: boolean) {
    setStatus(null);
    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      return await walletClient.writeContract({
        account,
        address: tokenAddress.trim() as Address,
        abi: ADVANCED_TOKEN_ABI,
        functionName: "setWhitelistEnabled",
        args: [enabled],
        chain: undefined,
      } as any);
    }, `白名单开关已更新：${enabled ? "开启" : "关闭"}`);
  }

  async function handleSetWhitelisted() {
    setStatus(null);
    if (!whitelistTarget.trim()) {
      setStatus({ type: "error", message: "请输入要加入/移除白名单的地址" });
      return;
    }
    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      return await walletClient.writeContract({
        account,
        address: tokenAddress.trim() as Address,
        abi: ADVANCED_TOKEN_ABI,
        functionName: "setWhitelisted",
        args: [whitelistTarget.trim() as Address, whitelistAllowed],
        chain: undefined,
      } as any);
    }, `白名单已更新：${whitelistAllowed ? "允许" : "移除"} ${whitelistTarget}`);
  }

  async function handleGrantRole() {
    setStatus(null);
    if (!roleAccount.trim()) {
      setStatus({ type: "error", message: "请输入角色目标地址" });
      return;
    }
    const role = roleHash(roleName);
    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      return await walletClient.writeContract({
        account,
        address: tokenAddress.trim() as Address,
        abi: ADVANCED_TOKEN_ABI,
        functionName: "grantRole",
        args: [role, roleAccount.trim() as Address],
        chain: undefined,
      } as any);
    }, `已授予角色 ${roleName} 给 ${roleAccount}`);
  }

  async function handleRevokeRole() {
    setStatus(null);
    if (!roleAccount.trim()) {
      setStatus({ type: "error", message: "请输入角色目标地址" });
      return;
    }
    const role = roleHash(roleName);
    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      return await walletClient.writeContract({
        account,
        address: tokenAddress.trim() as Address,
        abi: ADVANCED_TOKEN_ABI,
        functionName: "revokeRole",
        args: [role, roleAccount.trim() as Address],
        chain: undefined,
      } as any);
    }, `已撤销角色 ${roleName} 从 ${roleAccount}`);
  }

  async function handleTransferOwnership() {
    setStatus(null);
    if (!newOwner.trim()) {
      setStatus({ type: "error", message: "请输入 newOwner 地址（多签或 Timelock）" });
      return;
    }
    await sendTx(async () => {
      const { account, walletClient } = await withClients();
      return await walletClient.writeContract({
        account,
        address: tokenAddress.trim() as Address,
        abi: ADVANCED_TOKEN_ABI,
        functionName: "transferOwnership",
        args: [newOwner.trim() as Address],
        chain: undefined,
      } as any);
    }, `owner 已迁移到 ${newOwner}`);
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-100 space-y-1">
        <div className="font-semibold">🛡️ 高级功能（Burn / 白名单 / 权限 / 多签）</div>
        <div className="text-amber-100/80">
          该面板可管理 <span className="font-mono">LaunchTokenAdvanced</span> 代币：白名单开关、白名单地址、角色授权与 owner 迁移。
          对普通 ERC20，也可使用“转入黑洞地址”方式完成销毁。
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="space-y-2">
          <label className="text-sm text-slate-300">🔑 私钥</label>
          <input
            type="password"
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-amber-500/70 focus:border-amber-500/80 transition-all font-mono"
          />
        </div>
        <div className="space-y-2">
          <label className="text-sm text-slate-300">🌐 网络</label>
          <select
            value={selectedNetwork}
            onChange={(e) => setSelectedNetwork(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-amber-500/70 focus:border-amber-500/80 transition-all"
          >
            {Object.entries(NETWORK_CONFIGS).map(([key, config]) => (
              <option key={key} value={key}>
                {config.name} (Chain ID: {config.chainId})
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label className="text-sm text-slate-300">🪙 代币地址</label>
          <input
            value={tokenAddress}
            onChange={(e) => setTokenAddress(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-amber-500/70 focus:border-amber-500/80 transition-all font-mono"
          />
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="button"
          onClick={handleLoad}
          disabled={isLoading || !tokenAddress.trim()}
          className="inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs px-4 py-2 hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? "读取中..." : "🔍 读取代币信息"}
        </button>
      </div>

      {tokenMeta && (
        <div className="rounded-xl border border-slate-800/80 bg-black/40 px-4 py-3 text-xs text-slate-200 space-y-1">
          <div>
            <span className="font-semibold">Symbol：</span>
            {tokenMeta.symbol} · decimals {tokenMeta.decimals}
          </div>
          {tokenMeta.owner && (
            <div>
              <span className="font-semibold">Owner：</span>
              <span className="font-mono break-all">{tokenMeta.owner}</span>
            </div>
          )}
          <div>
            <span className="font-semibold">白名单模式：</span>
            {whitelistEnabled === null ? "不支持/未知" : whitelistEnabled ? "开启" : "关闭"}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* Burn */}
        <section className="rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4 space-y-3">
          <div className="text-sm font-semibold text-slate-200">🔥 销毁</div>
          <div className="flex gap-2 text-xs">
            <button
              type="button"
              onClick={() => setBurnMode("burnFunction")}
              className={`px-3 py-1 rounded-full border ${
                burnMode === "burnFunction"
                  ? "border-amber-400 bg-amber-400/20 text-amber-100"
                  : "border-slate-700 bg-black/40 text-slate-300"
              }`}
            >
              burn(amount)
            </button>
            <button
              type="button"
              onClick={() => setBurnMode("transferDead")}
              className={`px-3 py-1 rounded-full border ${
                burnMode === "transferDead"
                  ? "border-amber-400 bg-amber-400/20 text-amber-100"
                  : "border-slate-700 bg-black/40 text-slate-300"
              }`}
            >
              transfer 到黑洞地址
            </button>
          </div>
          <div className="space-y-1 text-xs">
            <label className="text-slate-300">数量（按代币单位）</label>
            <input
              value={burnAmount}
              onChange={(e) => setBurnAmount(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-500/70 focus:border-amber-500/80 transition-all"
            />
          </div>
          <button
            type="button"
            onClick={handleBurn}
            disabled={isWorking || !privateKey.trim() || !tokenAddress.trim()}
            className="w-full inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-amber-500 to-rose-500 text-white font-semibold text-xs py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            执行销毁
          </button>
        </section>

        {/* Ownership */}
        <section className="rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4 space-y-3">
          <div className="text-sm font-semibold text-slate-200">🔑 Owner 迁移（多签 / Timelock）</div>
          <div className="space-y-1 text-xs">
            <label className="text-slate-300">newOwner 地址</label>
            <input
              value={newOwner}
              onChange={(e) => setNewOwner(e.target.value)}
              placeholder="0x...（建议填 Safe 或 TimelockController）"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-amber-500/70 focus:border-amber-500/80 transition-all font-mono"
            />
          </div>
          <button
            type="button"
            onClick={handleTransferOwnership}
            disabled={isWorking || !privateKey.trim() || !tokenAddress.trim() || !newOwner.trim()}
            className="w-full inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-sky-500 to-violet-500 text-white font-semibold text-xs py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            迁移 owner
          </button>
        </section>
      </div>

      {/* Whitelist & Roles */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <section className="rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4 space-y-3">
          <div className="text-sm font-semibold text-slate-200">✅ 白名单</div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleSetWhitelistEnabled(true)}
              disabled={isWorking || whitelistEnabled === null}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-emerald-500/80 text-white font-semibold text-xs py-2 hover:bg-emerald-400 transition-all disabled:opacity-50"
            >
              开启
            </button>
            <button
              type="button"
              onClick={() => handleSetWhitelistEnabled(false)}
              disabled={isWorking || whitelistEnabled === null}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs py-2 hover:bg-slate-700 transition-all disabled:opacity-50"
            >
              关闭
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 text-xs">
            <div className="md:col-span-2 space-y-1">
              <label className="text-slate-300">地址</label>
              <input
                value={whitelistTarget}
                onChange={(e) => setWhitelistTarget(e.target.value)}
                placeholder="0x..."
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all font-mono"
              />
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">允许</label>
              <select
                value={whitelistAllowed ? "1" : "0"}
                onChange={(e) => setWhitelistAllowed(e.target.value === "1")}
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all"
              >
                <option value="1">允许</option>
                <option value="0">移除</option>
              </select>
            </div>
          </div>
          <button
            type="button"
            onClick={handleSetWhitelisted}
            disabled={isWorking || whitelistEnabled === null || !whitelistTarget.trim()}
            className="w-full inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-semibold text-xs py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            更新白名单
          </button>
          {whitelistEnabled === null && (
            <div className="text-[10px] text-slate-500">
              提示：当前代币未检测到白名单接口。若要使用白名单，请部署 `LaunchTokenAdvanced`。
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4 space-y-3">
          <div className="text-sm font-semibold text-slate-200">🧩 角色权限（AccessControl）</div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs">
            <div className="space-y-1">
              <label className="text-slate-300">角色</label>
              <select
                value={roleName}
                onChange={(e) => setRoleName(e.target.value as any)}
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
              >
                <option value="MINTER_ROLE">MINTER_ROLE</option>
                <option value="WHITELIST_ADMIN_ROLE">WHITELIST_ADMIN_ROLE</option>
                <option value="PAUSER_ROLE">PAUSER_ROLE</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="text-slate-300">地址</label>
              <input
                value={roleAccount}
                onChange={(e) => setRoleAccount(e.target.value)}
                placeholder="0x..."
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all font-mono"
              />
            </div>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={handleGrantRole}
              disabled={isWorking || !roleAccount.trim()}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-violet-500/80 text-white font-semibold text-xs py-2 hover:bg-violet-400 transition-all disabled:opacity-50"
            >
              grantRole
            </button>
            <button
              type="button"
              onClick={handleRevokeRole}
              disabled={isWorking || !roleAccount.trim()}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs py-2 hover:bg-slate-700 transition-all disabled:opacity-50"
            >
              revokeRole
            </button>
          </div>
          <div className="text-[10px] text-slate-500">
            提示：角色哈希使用 keccak256("ROLE_NAME") 计算，与合约中的常量一致。
          </div>
        </section>
      </div>

      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-1 ${
            status.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
              : status.type === "error"
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-amber-500/40 bg-amber-500/5 text-amber-100"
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
                className="underline hover:text-amber-200 break-all"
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

