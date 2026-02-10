import { useState } from "react";
import { type Address, encodeFunctionData } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { prepareDeployData } from "../lib/deployToken";
import { TOKEN_PRICE_ABI } from "../lib/tokenPriceAbi";
import { addAsset, addActivity } from "../lib/launchpadStorage";

interface TokenDeployTabProps {
  onDeploySuccess?: (tokenAddress: string) => void;
}

export function TokenDeployTab({ onDeploySuccess }: TokenDeployTabProps) {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [tokenName, setTokenName] = useState("My Awesome Token");
  const [tokenSymbol, setTokenSymbol] = useState("MAT");
  const [decimals, setDecimals] = useState(18);
  const [initialSupply, setInitialSupply] = useState("1000000");
  const [ownerOverride, setOwnerOverride] = useState(""); // 可选：设置 owner 为多签/Timelock
  const [initialPrice, setInitialPrice] = useState("0.001"); // 默认价格：0.001 ETH
  const [priceToken, setPriceToken] = useState("0x0000000000000000000000000000000000000000"); // 0x0 表示原生代币

  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
    tokenAddress?: string;
  } | null>(null);

  async function handleDeploy() {
    setDeployStatus(null);

    if (!privateKey.trim()) {
      setDeployStatus({
        type: "error",
        message: "请先输入私钥",
      });
      return;
    }

    if (!tokenName.trim() || !tokenSymbol.trim()) {
      setDeployStatus({
        type: "error",
        message: "请填写完整的代币信息",
      });
      return;
    }

    const networkConfig = getNetworkConfig(selectedNetwork);
    if (!networkConfig) {
      setDeployStatus({
        type: "error",
        message: "无效的网络配置",
      });
      return;
    }

    setIsDeploying(true);
    setDeployStatus({
      type: "info",
      message: "正在连接网络...",
    });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      
      setDeployStatus({
        type: "info",
        message: "正在连接网络（尝试多个 RPC 端点）...",
      });

      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      const balance = await publicClient.getBalance({ address: account.address });
      if (balance === 0n) {
        setDeployStatus({
          type: "error",
          message: `账户余额为 0，无法支付 gas 费用。请先获取一些 ${networkConfig.currency}。`,
        });
        setIsDeploying(false);
        return;
      }

      setDeployStatus({
        type: "info",
        message: "正在准备部署数据...",
      });

      const { deployData, bytecodeLength, argsLength, totalLength } = prepareDeployData({
        name: tokenName.trim(),
        symbol: tokenSymbol.trim().toUpperCase(),
        decimals,
        initialSupply,
        ownerAddress: (ownerOverride.trim() ? (ownerOverride.trim() as `0x${string}`) : account.address),
        initialPrice,
        priceToken: priceToken.trim() as `0x${string}`,
      });

      console.log("部署数据验证:", {
        bytecodeLength,
        argsLength,
        totalLength,
        isEven: totalLength % 2 === 0,
        deployDataLength: deployData.length,
        deployDataStart: deployData.substring(0, 50),
        deployDataEnd: deployData.substring(deployData.length - 50),
      });

      if (!deployData.startsWith("0x")) {
        throw new Error("部署数据必须以 0x 开头");
      }
      if (deployData.length < 100) {
        throw new Error(`部署数据太短: ${deployData.length} 字符，可能编码有误`);
      }
      if (totalLength % 2 !== 0) {
        throw new Error(`部署数据长度为奇数: ${totalLength}`);
      }

      setDeployStatus({
        type: "info",
        message: "正在部署代币合约...",
      });

      setDeployStatus({
        type: "info",
        message: "正在发送部署交易...",
      });

      if (!deployData.startsWith("0x")) {
        throw new Error("部署数据格式错误：必须以 0x 开头");
      }
      
      const dataWithoutPrefix = deployData.slice(2);
      if (dataWithoutPrefix.length % 2 !== 0) {
        throw new Error(`部署数据长度错误：${dataWithoutPrefix.length} 字符（应为偶数）`);
      }
      
      console.log("发送部署交易，数据长度:", deployData.length, "前50字符:", deployData.substring(0, 50));
      
      const hash = await walletClient.sendTransaction({
        account,
        data: deployData as `0x${string}`,
        chain: undefined,
      } as any);

      setDeployStatus({
        type: "info",
        message: `交易已发送，等待确认...`,
        txHash: hash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      const tokenAddress = receipt.contractAddress;

      if (!tokenAddress) {
        throw new Error("未能获取合约地址");
      }

      // 查询部署后的价格信息
      let priceInfo = "";
      try {
        const priceResult = await publicClient.readContract({
          address: tokenAddress,
          abi: TOKEN_PRICE_ABI,
          functionName: "getPrice",
        });
        const priceInEth = Number(priceResult[0]) / Math.pow(10, 18);
        const priceTokenAddr = priceResult[1];
        if (priceInEth > 0) {
          const currency = networkConfig?.currency || "ETH";
          priceInfo = ` | 价格: ${priceInEth.toFixed(6)} ${priceTokenAddr === "0x0000000000000000000000000000000000000000" ? currency : "代币"}`;
        }
      } catch (error) {
        console.warn("无法查询价格信息:", error);
      }

      setDeployStatus({
        type: "success",
        message: `代币部署成功！${priceInfo}`,
        txHash: hash,
        tokenAddress,
      });

      // 记录资产 & 操作历史（用于钱包看板和历史面板）
      addAsset({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "ERC20",
        address: tokenAddress as `0x${string}`,
        name: tokenName.trim(),
        symbol: tokenSymbol.trim().toUpperCase(),
        txHash: hash as `0x${string}`,
      });
      addActivity({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "DEPLOY_ERC20",
        txHash: hash as `0x${string}`,
        assetAddress: tokenAddress as `0x${string}`,
        assetKind: "ERC20",
        summary: `部署 ERC20 ${tokenSymbol.trim().toUpperCase()}`,
      });

      // 通知父组件部署成功
      if (onDeploySuccess) {
        onDeploySuccess(tokenAddress);
      }
    } catch (error: any) {
      console.error("部署错误:", error);
      setDeployStatus({
        type: "error",
        message: error.message || "部署失败，请检查网络连接和私钥是否正确",
      });
    } finally {
      setIsDeploying(false);
    }
  }

  const networkConfig = getNetworkConfig(selectedNetwork);

  return (
    <div className="space-y-6">
      {/* 安全提示 & 网络提示 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
          <div className="font-semibold mb-1">⚠️ 私钥安全</div>
          <div className="text-amber-300/80">
            私钥仅用于本地签名交易，不会上传到服务器。依然强烈建议：
            使用专门的钱包进行部署，避免使用存有大量资产的主钱包。
          </div>
        </div>

        {networkConfig && (
          <div
            className={`rounded-xl px-4 py-3 text-xs ${
              networkConfig.chainId === 1
                ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
                : "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
            }`}
          >
            <div className="font-semibold mb-1 flex items-center justify-between">
              <span>
                {networkConfig.chainId === 1 ? "🛑 主网发布" : "🧪 测试网发布"}
              </span>
              <span className="text-[10px] text-slate-300/70">
                当前网络：{networkConfig.name}
              </span>
            </div>
            {networkConfig.chainId === 1 ? (
              <div className="text-rose-100/80 space-y-1">
                <div>• 你正在向 Ethereum Mainnet 发布正式代币</div>
                <div>• 将消耗真实 ETH，请再次确认代币信息</div>
                <div>• 建议先在 Sepolia 等测试网完整走一遍流程</div>
              </div>
            ) : (
              <div className="text-emerald-100/80 space-y-1">
                <div>• 当前为测试网环境，适合调试与演示</div>
                <div>• 合约和代币标准完全兼容主网</div>
                <div>• 测试完成后，只需切换网络即可发布主网代币</div>
              </div>
            )}
          </div>
        )}
      </div>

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
          {networkConfig && (
            <div className="text-[10px] text-slate-500">
              备选 RPC: {networkConfig.rpcUrls.length} 个端点（自动切换）
            </div>
          )}
        </div>

        {/* 代币信息 */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800/60">
          <div className="space-y-2">
            <label className="text-sm text-slate-300">代币名称</label>
            <input
              value={tokenName}
              onChange={(e) => setTokenName(e.target.value)}
              placeholder="My Awesome Token"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">代币符号</label>
            <input
              value={tokenSymbol}
              onChange={(e) => setTokenSymbol(e.target.value.toUpperCase())}
              placeholder="MAT"
              maxLength={10}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <label className="text-sm text-slate-300">小数位数</label>
            <input
              type="number"
              min={0}
              max={30}
              value={decimals}
              onChange={(e) => setDecimals(Number(e.target.value))}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">初始发行量</label>
            <input
              value={initialSupply}
              onChange={(e) => setInitialSupply(e.target.value)}
              placeholder="1000000"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
            <div className="text-[10px] text-slate-500">
              不含小数位，例如 1000000
            </div>
          </div>
        </div>

        {/* Owner 设置（多签/Timelock） */}
        <div className="pt-2 border-t border-slate-800/60 space-y-2">
          <label className="flex items-center justify-between text-sm text-slate-300">
            <span>👑 Owner 地址（可选）</span>
            <span className="text-[10px] text-slate-500">用于多签 / Timelock 托管</span>
          </label>
          <input
            value={ownerOverride}
            onChange={(e) => setOwnerOverride(e.target.value)}
            placeholder="留空表示 owner=当前部署账户；或填 0x...（Safe/Timelock）"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
          <div className="text-[10px] text-slate-500">
            建议：生产环境将 owner 设置为多签或 TimelockController，避免单点私钥风险。
          </div>
        </div>

        {/* 价格设置 */}
        <div className="pt-2 border-t border-slate-800/60 space-y-3">
          <div className="text-sm font-semibold text-slate-300">💰 价格设置</div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-slate-300">初始价格</label>
              <input
                type="number"
                step="any"
                value={initialPrice}
                onChange={(e) => setInitialPrice(e.target.value)}
                placeholder="0.001"
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
              />
              <div className="text-[10px] text-slate-500">
                1 个代币的价格（以 ETH/BNB 计价），例如 0.001
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-300">计价代币地址</label>
              <input
                value={priceToken}
                onChange={(e) => setPriceToken(e.target.value)}
                placeholder="0x0 (原生代币)"
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
              />
              <div className="text-[10px] text-slate-500">
                0x0 表示 ETH/BNB，或输入其他代币地址
              </div>
            </div>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">
            💡 提示：设置价格后，代币将显示价格信息。价格可以在部署后通过价格管理功能修改。
          </div>
        </div>
      </div>

      {/* 部署按钮 */}
      <button
        disabled={isDeploying || !privateKey.trim()}
        onClick={handleDeploy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sky-400 via-cyan-400 to-emerald-400 text-black font-semibold text-sm py-3 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDeploying ? (
          <>
            <span className="inline-block h-4 w-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
            <span>部署中...</span>
          </>
        ) : (
          "🚀 发布代币"
        )}
      </button>

      {/* 状态显示 */}
      {deployStatus && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-2 ${
            deployStatus.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
              : deployStatus.type === "error"
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-sky-500/40 bg-sky-500/5 text-sky-100"
          }`}
        >
          <div className="font-semibold">
            {deployStatus.type === "success" && "✅ "}
            {deployStatus.type === "error" && "❌ "}
            {deployStatus.type === "info" && "⏳ "}
            {deployStatus.message}
          </div>

          {deployStatus.txHash && networkConfig && (
            <div className="text-xs space-y-1">
              <div>
                交易哈希:{" "}
                <a
                  href={`${networkConfig.explorerUrl}/tx/${deployStatus.txHash}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:text-sky-300 break-all"
                >
                  {deployStatus.txHash}
                </a>
              </div>
              {deployStatus.tokenAddress && (
                <div>
                  代币地址:{" "}
                  <a
                    href={`${networkConfig.explorerUrl}/token/${deployStatus.tokenAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-sky-300 break-all"
                  >
                    {deployStatus.tokenAddress}
                  </a>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
