import { useState } from "react";
import { type Address, encodeFunctionData } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { ERC20_ABI } from "../lib/erc20Abi";

interface TokenTransferTabProps {
  defaultTokenAddress?: string;
}

export function TokenTransferTab({ defaultTokenAddress = "" }: TokenTransferTabProps) {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [transferTokenAddress, setTransferTokenAddress] = useState(defaultTokenAddress);
  const [transferTo, setTransferTo] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferStatus, setTransferStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
  } | null>(null);

  async function handleTransfer() {
    setTransferStatus(null);

    if (!privateKey.trim()) {
      setTransferStatus({
        type: "error",
        message: "请先输入私钥",
      });
      return;
    }

    if (!transferTokenAddress.trim() || !transferTo.trim() || !transferAmount.trim()) {
      setTransferStatus({
        type: "error",
        message: "请填写完整的转账信息",
      });
      return;
    }

    const networkConfig = getNetworkConfig(selectedNetwork);
    if (!networkConfig) {
      setTransferStatus({
        type: "error",
        message: "无效的网络配置",
      });
      return;
    }

    setIsTransferring(true);
    setTransferStatus({
      type: "info",
      message: "正在准备转账...",
    });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      const balance = await publicClient.getBalance({ address: account.address });
      if (balance === 0n) {
        setTransferStatus({
          type: "error",
          message: `账户余额为 0，无法支付 gas 费用。请先获取一些 ${networkConfig.currency}。`,
        });
        setIsTransferring(false);
        return;
      }

      // 获取代币的小数位数
      let tokenDecimals = 18;
      try {
        const decimals = await publicClient.readContract({
          address: transferTokenAddress.trim() as Address,
          abi: ERC20_ABI,
          functionName: "decimals",
        });
        tokenDecimals = Number(decimals);
      } catch (error) {
        console.warn("无法获取代币小数位数，使用默认值 18:", error);
      }

      const amountBigInt = BigInt(
        Math.floor(parseFloat(transferAmount) * Math.pow(10, tokenDecimals))
      );

      setTransferStatus({
        type: "info",
        message: "正在发送转账交易...",
      });

      const data = encodeFunctionData({
        abi: ERC20_ABI,
        functionName: "transfer",
        args: [transferTo.trim() as Address, amountBigInt],
      });

      const hash = await walletClient.sendTransaction({
        account,
        to: transferTokenAddress.trim() as Address,
        data,
        chain: undefined,
      } as any);

      setTransferStatus({
        type: "info",
        message: "交易已发送，等待确认...",
        txHash: hash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      setTransferStatus({
        type: "success",
        message: `转账成功！已转账 ${transferAmount} 代币`,
        txHash: hash,
      });
    } catch (error: any) {
      console.error("转账错误:", error);
      setTransferStatus({
        type: "error",
        message: error.message || "转账失败，请检查代币地址、接收地址和余额",
      });
    } finally {
      setIsTransferring(false);
    }
  }

  const networkConfig = getNetworkConfig(selectedNetwork);

  return (
    <div className="space-y-6">
      {/* 网络提示 */}
      {networkConfig && (
        <div
          className={`rounded-xl px-4 py-3 text-xs ${
            networkConfig.chainId === 1
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-sky-500/40 bg-sky-500/5 text-sky-100"
          }`}
        >
          <div className="font-semibold mb-1 flex items-center justify-between">
            <span>
              {networkConfig.chainId === 1 ? "💰 主网转账" : "🧪 测试网转账"}
            </span>
            <span className="text-[10px] text-slate-300/70">
              当前网络：{networkConfig.name}
            </span>
          </div>
          {networkConfig.chainId === 1 ? (
            <div className="text-rose-100/80 space-y-1">
              <div>• 使用真实资产转账前，请再次核对代币地址与接收地址</div>
              <div>• 建议先在测试网使用同一合约地址模式演练一次</div>
            </div>
          ) : (
            <div className="text-sky-100/80 space-y-1">
              <div>• 当前为测试网，适合演练转账流程</div>
              <div>• 流程确认无误后，可切换到主网执行真实转账</div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-4">
        {/* 私钥配置 */}
        <div className="space-y-2">
          <label className="flex items-center justify-between text-sm text-slate-300">
            <span>🔑 钱包私钥</span>
            <span className="text-[10px] text-slate-500">用于签名交易</span>
          </label>
          <input
            type="password"
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>

        {/* 网络选择 */}
        <div className="space-y-2">
          <label className="text-sm text-slate-300">🌐 选择网络</label>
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

        {/* 代币地址 */}
        <div className="space-y-2">
          <label className="text-sm text-slate-300">代币合约地址</label>
          <input
            value={transferTokenAddress}
            onChange={(e) => setTransferTokenAddress(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>

        {/* 接收地址 */}
        <div className="space-y-2">
          <label className="text-sm text-slate-300">接收地址</label>
          <input
            value={transferTo}
            onChange={(e) => setTransferTo(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>

        {/* 转账数量 */}
        <div className="space-y-2">
          <label className="text-sm text-slate-300">转账数量</label>
          <input
            type="number"
            step="any"
            value={transferAmount}
            onChange={(e) => setTransferAmount(e.target.value)}
            placeholder="10"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
          <div className="text-[10px] text-slate-500">
            例如：10 表示转账 10 个代币（会自动考虑小数位）
          </div>
        </div>
      </div>

      {/* 转账按钮 */}
      <button
        disabled={isTransferring || !privateKey.trim() || !transferTokenAddress.trim() || !transferTo.trim() || !transferAmount.trim()}
        onClick={handleTransfer}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-rose-500 text-white font-semibold text-sm py-3 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isTransferring ? (
          <>
            <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>转账中...</span>
          </>
        ) : (
          "💸 转账代币"
        )}
      </button>

      {/* 状态显示 */}
      {transferStatus && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-2 ${
            transferStatus.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
              : transferStatus.type === "error"
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-sky-500/40 bg-sky-500/5 text-sky-100"
          }`}
        >
          <div className="font-semibold">
            {transferStatus.type === "success" && "✅ "}
            {transferStatus.type === "error" && "❌ "}
            {transferStatus.type === "info" && "⏳ "}
            {transferStatus.message}
          </div>

          {transferStatus.txHash && networkConfig && (
            <div className="text-xs">
              交易哈希:{" "}
              <a
                href={`${networkConfig.explorerUrl}/tx/${transferStatus.txHash}`}
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-sky-300 break-all"
              >
                {transferStatus.txHash}
              </a>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
