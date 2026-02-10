import { useState, useEffect } from "react";
import { type Address, encodeFunctionData } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig, type NetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { TOKEN_PRICE_ABI } from "../lib/tokenPriceAbi";

interface TokenPriceTabProps {
  defaultTokenAddress?: string;
}

export function TokenPriceTab({ defaultTokenAddress = "" }: TokenPriceTabProps) {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [tokenAddress, setTokenAddress] = useState(defaultTokenAddress);
  const [newPrice, setNewPrice] = useState("");
  const [priceToken, setPriceToken] = useState("0x0000000000000000000000000000000000000000");

  const [isLoading, setIsLoading] = useState(false);
  const [isSettingPrice, setIsSettingPrice] = useState(false);
  const [currentPrice, setCurrentPrice] = useState<{ price: bigint; priceToken: Address } | null>(null);
  const [status, setStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
  } | null>(null);

  // 本地价格历史记录：按 token + network 维度存储
  const [priceHistory, setPriceHistory] = useState<
    { timestamp: number; price: bigint; priceToken: Address }[]
  >([]);

  // 外部价格源（例如 Coingecko）聚合结果
  const [externalPrice, setExternalPrice] = useState<{
    source: string;
    valueUsd: number;
  } | null>(null);

  // 生成本地存储 key
  function getHistoryKey(network: string, token: string) {
    return `priceHistory:${network}:${token.toLowerCase()}`;
  }

  async function fetchExternalPrice(networkConfig: NetworkConfig, token: string) {
    setExternalPrice(null);

    try {
      // 仅对部分主流网络尝试获取 Coingecko 价格
      const chainId = networkConfig.chainId;
      let platform: string | null = null;

      if (chainId === 1) platform = "ethereum";
      else if (chainId === 137) platform = "polygon-pos";
      else if (chainId === 42161) platform = "arbitrum-one";
      else if (chainId === 10) platform = "optimistic-ethereum";

      if (!platform) {
        return;
      }

      const contract = token.toLowerCase();
      const url = `https://api.coingecko.com/api/v3/simple/token_price/${platform}?contract_addresses=${contract}&vs_currencies=usd`;

      const res = await fetch(url);
      if (!res.ok) return;
      const data = await res.json();
      const entry = data[contract];
      if (!entry || typeof entry.usd !== "number") return;

      setExternalPrice({
        source: "Coingecko",
        valueUsd: entry.usd,
      });
    } catch (e) {
      console.warn("获取外部价格源失败:", e);
      // 外部价格失败不影响主流程
    }
  }

  async function handleGetPrice() {
    setStatus(null);

    if (!tokenAddress.trim()) {
      setStatus({
        type: "error",
        message: "请先输入代币合约地址",
      });
      return;
    }

    const networkConfig = getNetworkConfig(selectedNetwork);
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
      message: "正在查询价格...",
    });

    try {
      const publicClient = await createPublicClientWithFallback(networkConfig);

      const result = await publicClient.readContract({
        address: tokenAddress.trim() as Address,
        abi: TOKEN_PRICE_ABI,
        functionName: "getPrice",
      });

      setCurrentPrice({
        price: result[0],
        priceToken: result[1],
      });

      // 记录价格历史（仅当前价格查询成功时）
      const entry = {
        timestamp: Date.now(),
        price: result[0],
        priceToken: result[1] as Address,
      };

      try {
        const key = getHistoryKey(selectedNetwork, tokenAddress.trim());
        const existingRaw = window.localStorage.getItem(key);
        const existing: { timestamp: number; price: string; priceToken: string }[] = existingRaw
          ? JSON.parse(existingRaw)
          : [];
        const next = [
          ...existing,
          { timestamp: entry.timestamp, price: entry.price.toString(), priceToken: entry.priceToken },
        ].slice(-100); // 最多保留 100 条
        window.localStorage.setItem(key, JSON.stringify(next));
        setPriceHistory(
          next.map((e) => ({
            timestamp: e.timestamp,
            price: BigInt(e.price),
            priceToken: e.priceToken as Address,
          })),
        );
      } catch (e) {
        console.warn("保存价格历史失败:", e);
      }

      const priceInEth = Number(result[0]) / Math.pow(10, 18);
      setStatus({
        type: "success",
        message: `当前价格: ${priceInEth.toFixed(6)} ${result[1] === "0x0000000000000000000000000000000000000000" ? "ETH" : "代币"}`,
      });

      // 异步获取外部价格源（Coingecko）用于多价格源聚合展示
      fetchExternalPrice(networkConfig, tokenAddress.trim());
    } catch (error: any) {
      console.error("查询价格错误:", error);
      setStatus({
        type: "error",
        message: error.message || "查询价格失败，请检查代币地址是否正确",
      });
    } finally {
      setIsLoading(false);
    }
  }

  async function handleSetPrice() {
    if (!privateKey.trim()) {
      setStatus({
        type: "error",
        message: "请先输入私钥",
      });
      return;
    }

    if (!tokenAddress.trim() || !newPrice.trim()) {
      setStatus({
        type: "error",
        message: "请填写完整的价格信息",
      });
      return;
    }

    const networkConfig = getNetworkConfig(selectedNetwork);
    if (!networkConfig) {
      setStatus({
        type: "error",
        message: "无效的网络配置",
      });
      return;
    }

    setIsSettingPrice(true);
    setStatus({
      type: "info",
      message: "正在设置价格...",
    });

    try {
      const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
      const publicClient = await createPublicClientWithFallback(networkConfig);
      const walletClient = await createWalletClientWithFallback(networkConfig, account);

      const balance = await publicClient.getBalance({ address: account.address });
      if (balance === 0n) {
        setStatus({
          type: "error",
          message: `账户余额为 0，无法支付 gas 费用。请先获取一些 ${networkConfig.currency}。`,
        });
        setIsSettingPrice(false);
        return;
      }

      // 检查调用者是否是代币所有者
      setStatus({
        type: "info",
        message: "正在验证权限和合约功能...",
      });

      let owner: string | null = null;
      let hasPriceFunction = false;

      try {
        owner = await publicClient.readContract({
          address: tokenAddress.trim() as Address,
          abi: TOKEN_PRICE_ABI,
          functionName: "owner",
        }) as string;

        if (owner.toLowerCase() !== account.address.toLowerCase()) {
          setStatus({
            type: "error",
            message: `权限不足！当前账户 ${account.address.slice(0, 6)}...${account.address.slice(-4)} 不是代币所有者。代币所有者是: ${owner.slice(0, 6)}...${owner.slice(-4)}。请使用所有者账户的私钥。`,
          });
          setIsSettingPrice(false);
          return;
        }
      } catch (error: any) {
        setStatus({
          type: "error",
          message: `无法查询所有者信息。可能的原因：\n1. 代币地址不正确\n2. 网络不匹配\n3. 代币不是通过本平台部署的\n\n请检查代币地址和网络设置。`,
        });
        setIsSettingPrice(false);
        return;
      }

      // 检查合约是否支持价格功能（多种方法尝试）
      try {
        // 方法1：尝试读取 tokenPrice public 变量
        try {
          await publicClient.readContract({
            address: tokenAddress.trim() as Address,
            abi: TOKEN_PRICE_ABI,
            functionName: "tokenPrice",
          });
          hasPriceFunction = true;
        } catch (error1) {
          // 方法2：尝试调用 getPrice 函数
          try {
            await publicClient.readContract({
              address: tokenAddress.trim() as Address,
              abi: TOKEN_PRICE_ABI,
              functionName: "getPrice",
            });
            hasPriceFunction = true;
          } catch (error2) {
            // 方法3：尝试通过 call 直接调用函数选择器
            try {
              const tokenPriceSelector = "0x98d5fdca"; // tokenPrice() public getter
              const result = await publicClient.call({
                to: tokenAddress.trim() as Address,
                data: tokenPriceSelector as `0x${string}`,
              });
              if (result && result.data && result.data !== "0x") {
                hasPriceFunction = true;
              } else {
                throw new Error("No price function found");
              }
            } catch (error3) {
              // 所有方法都失败，说明不支持价格功能
              throw new Error("Price function not supported");
            }
          }
        }
      } catch (error) {
        setStatus({
          type: "error",
          message: `❌ 此代币不支持价格设置功能！\n\n可能的原因：\n1. 代币是在添加价格功能之前部署的（旧版本）\n2. 代币不是通过本平台部署的\n\n解决方案：\n• 请使用本平台的"发布代币"功能重新部署代币\n• 只有最新版本的本平台代币才支持价格功能\n• 如果这是您之前部署的代币，请重新部署以获取价格功能`,
        });
        setIsSettingPrice(false);
        return;
      }

      // 将价格转换为 wei
      const priceValue = parseFloat(newPrice.replace(/,/g, "").replace(/_/g, "").trim());
      const priceInWei = BigInt(Math.floor(priceValue * Math.pow(10, 18)));

      setStatus({
        type: "info",
        message: "正在发送设置价格交易...",
      });

      const data = encodeFunctionData({
        abi: TOKEN_PRICE_ABI,
        functionName: "setPrice",
        args: [priceInWei, priceToken.trim() as Address],
      });

      const hash = await walletClient.sendTransaction({
        account,
        to: tokenAddress.trim() as Address,
        data,
        chain: undefined,
      } as any);

      setStatus({
        type: "info",
        message: "交易已发送，等待确认...",
        txHash: hash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      setStatus({
        type: "success",
        message: `价格设置成功！新价格: ${newPrice} ${priceToken === "0x0000000000000000000000000000000000000000" ? "ETH" : "代币"}`,
        txHash: hash,
      });

      // 刷新价格显示
      await handleGetPrice();
    } catch (error: any) {
      console.error("设置价格错误:", error);
      
      // 提供更详细的错误信息
      let errorMessage = "设置价格失败";
      
      if (error.message?.includes("revert") || error.message?.includes("reverted")) {
        errorMessage = "交易被回滚。可能的原因：\n1. 当前账户不是代币所有者\n2. 代币合约地址不正确\n3. 合约不支持价格设置功能\n\n请确认：\n- 使用的私钥对应的是代币所有者账户\n- 代币地址正确\n- 代币是通过本平台部署的（支持价格功能）";
      } else if (error.message?.includes("insufficient funds")) {
        errorMessage = `余额不足，无法支付 gas 费用。请确保账户有足够的 ${networkConfig?.currency || "ETH"}。`;
      } else {
        errorMessage = error.message || "设置价格失败，请检查代币地址和权限";
      }
      
      setStatus({
        type: "error",
        message: errorMessage,
      });
    } finally {
      setIsSettingPrice(false);
    }
  }

  const networkConfig = getNetworkConfig(selectedNetwork);

  // 初始化时加载本地历史
  useEffect(() => {
    if (!tokenAddress.trim()) {
      setPriceHistory([]);
      return;
    }
    try {
      const key = getHistoryKey(selectedNetwork, tokenAddress.trim());
      const existingRaw = window.localStorage.getItem(key);
      if (!existingRaw) {
        setPriceHistory([]);
        return;
      }
      const existing: { timestamp: number; price: string; priceToken: string }[] = JSON.parse(
        existingRaw,
      );
      setPriceHistory(
        existing.map((e) => ({
          timestamp: e.timestamp,
          price: BigInt(e.price),
          priceToken: e.priceToken as Address,
        })),
      );
    } catch (e) {
      console.warn("读取价格历史失败:", e);
      setPriceHistory([]);
    }
  }, [selectedNetwork, tokenAddress]);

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
              {networkConfig.chainId === 1 ? "💰 主网价格管理" : "🧪 测试网价格管理"}
            </span>
            <span className="text-[10px] text-slate-300/70">
              当前网络：{networkConfig.name}
            </span>
          </div>
          {networkConfig.chainId === 1 ? (
            <div className="text-rose-100/80 space-y-1">
              <div>• 主网价格会直接影响交易所和钱包中的展示，请谨慎修改</div>
              <div>• 建议先在测试网模拟完整价格调整流程</div>
            </div>
          ) : (
            <div className="text-sky-100/80 space-y-1">
              <div>• 测试网价格仅用于调试展示逻辑，不影响真实资产</div>
              <div>• 流程确认无误后，可切换到主网进行正式价格管理</div>
            </div>
          )}
        </div>
      )}

      <div className="space-y-4">
        {/* 私钥配置 */}
        <div className="space-y-2">
          <label className="flex items-center justify-between text-sm text-slate-300">
            <span>🔑 钱包私钥</span>
            <span className="text-[10px] text-slate-500">用于设置价格（仅所有者）</span>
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
            value={tokenAddress}
            onChange={(e) => setTokenAddress(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono"
          />
        </div>

        {/* 查询当前价格 */}
        <button
          disabled={isLoading || !tokenAddress.trim()}
          onClick={handleGetPrice}
          className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 text-white font-semibold text-sm py-2.5 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>查询中...</span>
            </>
          ) : (
            "🔍 查询当前价格"
          )}
        </button>

        {/* 当前价格显示 */}
        {currentPrice && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/5 px-4 py-3">
            <div className="text-sm font-semibold text-emerald-200 mb-2">当前价格</div>
            <div className="text-lg font-bold text-emerald-100">
              {(Number(currentPrice.price) / Math.pow(10, 18)).toFixed(6)}{" "}
              {currentPrice.priceToken === "0x0000000000000000000000000000000000000000"
                ? networkConfig?.currency || "ETH"
                : "代币"}
            </div>
            <div className="text-xs text-emerald-300/80 mt-1">
              计价代币: {currentPrice.priceToken === "0x0000000000000000000000000000000000000000" ? "原生代币" : currentPrice.priceToken}
            </div>
          </div>
        )}

        {/* 简单价格历史图表 */}
        {priceHistory.length > 1 && networkConfig && (
          <div className="rounded-xl border border-sky-500/40 bg-sky-500/5 px-4 py-3 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold text-sky-100">价格历史</div>
              <div className="text-[10px] text-slate-200/70">
                最近 {priceHistory.length} 条 · 单位 {networkConfig.currency}
              </div>
            </div>
            <PriceHistoryChart
              history={priceHistory}
              currency={networkConfig.currency}
            />
          </div>
        )}

        {/* 多价格源聚合展示 */}
        {currentPrice && externalPrice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 space-y-2 text-xs text-amber-100">
            <div className="flex items-center justify-between">
              <div className="text-sm font-semibold">多价格源聚合</div>
              <div className="text-[10px] text-amber-200/80">
                On-chain Launchpad 价格 + {externalPrice.source} USD 价格
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div>
                <div className="text-amber-200/80">链上 Launchpad 价格</div>
                <div className="text-sm font-semibold">
                  {(Number(currentPrice.price) / Math.pow(10, 18)).toFixed(6)}{" "}
                  {currentPrice.priceToken === "0x0000000000000000000000000000000000000000"
                    ? networkConfig?.currency || "ETH"
                    : "代币"}
                </div>
              </div>
              <div>
                <div className="text-amber-200/80">{externalPrice.source} 价格</div>
                <div className="text-sm font-semibold">
                  {externalPrice.valueUsd.toFixed(6)} USD
                </div>
              </div>
            </div>
            <div className="text-[10px] text-amber-200/80">
              不同价格来源的计价单位不同（链上为原生代币，外部为 USD），通过对比可以发现价格是否明显偏离市场水平，
              以便调整链上报价或用于风控判断。
            </div>
          </div>
        )}

        {/* 所有者检查 */}
        {tokenAddress.trim() && privateKey.trim() && networkConfig && (
          <OwnerCheckInfo 
            tokenAddress={tokenAddress.trim() as Address}
            privateKey={privateKey.trim()}
            networkConfig={networkConfig}
          />
        )}

        {/* 设置新价格 */}
        <div className="pt-4 border-t border-slate-800/60 space-y-3">
          <div className="text-sm font-semibold text-slate-300">设置新价格</div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-slate-300">新价格</label>
              <input
                type="number"
                step="any"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                placeholder="0.001"
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
              />
              <div className="text-[10px] text-slate-500">
                1 个代币的价格（以 ETH/BNB 计价）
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
                0x0 表示 ETH/BNB
              </div>
            </div>
          </div>

          <button
            disabled={isSettingPrice || !privateKey.trim() || !tokenAddress.trim() || !newPrice.trim()}
            onClick={handleSetPrice}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-500 via-pink-500 to-rose-500 text-white font-semibold text-sm py-2.5 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSettingPrice ? (
              <>
                <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>设置中...</span>
              </>
            ) : (
              "💰 设置价格"
            )}
          </button>
        </div>
      </div>

      {/* 状态显示 */}
      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-2 ${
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

      {/* 提示 */}
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
        <div className="font-semibold mb-1">💡 提示</div>
        <div className="text-amber-300/80 space-y-1">
          <div>• 只有代币所有者可以设置价格</div>
          <div>• 价格以 wei 为单位存储（1 ETH = 10^18 wei）</div>
          <div>• 设置价格后，代币将显示价格信息</div>
          <div>• 价格可以随时修改</div>
          <div>• 本地会记录最近的价格历史，并以折线图形式展示</div>
        </div>
      </div>
    </div>
  );
}

// 所有者检查组件
function OwnerCheckInfo({ 
  tokenAddress, 
  privateKey, 
  networkConfig 
}: { 
  tokenAddress: Address; 
  privateKey: string;
  networkConfig: NetworkConfig;
}) {
  const [owner, setOwner] = useState<string | null>(null);
  const [isOwner, setIsOwner] = useState<boolean | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [hasSetPriceFunction, setHasSetPriceFunction] = useState<boolean | null>(null);
  const [hasOwnerFunction, setHasOwnerFunction] = useState<boolean | null>(null);
  const [diagnosis, setDiagnosis] = useState<string[]>([]);

  useEffect(() => {
    async function checkOwner() {
      if (!networkConfig || !tokenAddress) return;
      
      setIsChecking(true);
      setDiagnosis([]);
      
      try {
        const account = privateKeyToAccount(privateKey as `0x${string}`);
        const publicClient = await createPublicClientWithFallback(networkConfig);
        
        // 检查合约是否有 owner 函数
        let contractOwner: string | null = null;
        let hasOwner = false;
        try {
          contractOwner = await publicClient.readContract({
            address: tokenAddress,
            abi: TOKEN_PRICE_ABI,
            functionName: "owner",
          }) as string;
          hasOwner = true;
          setHasOwnerFunction(true);
        } catch (error) {
          console.warn("合约不支持 owner 函数:", error);
          setHasOwnerFunction(false);
          setDiagnosis(prev => [...prev, "❌ 合约不支持 owner 函数（可能不是本平台部署的代币）"]);
        }
        
        // 检查合约是否有价格相关函数（通过尝试调用）
        let hasSetPrice = false;
        try {
          // 方法1：尝试读取 tokenPrice public 变量
          try {
            await publicClient.readContract({
              address: tokenAddress,
              abi: TOKEN_PRICE_ABI,
              functionName: "tokenPrice",
            });
            hasSetPrice = true;
            setHasSetPriceFunction(true);
            setDiagnosis(prev => [...prev, "✅ 合约支持 tokenPrice 函数"]);
          } catch (error1) {
            // 方法2：尝试调用 getPrice 函数
            try {
              const priceResult = await publicClient.readContract({
                address: tokenAddress,
                abi: TOKEN_PRICE_ABI,
                functionName: "getPrice",
              });
              hasSetPrice = true;
              setHasSetPriceFunction(true);
              setDiagnosis(prev => [...prev, "✅ 合约支持 getPrice 函数"]);
            } catch (error2) {
              // 方法3：尝试通过 call 直接调用函数选择器
              try {
                // setPrice 函数选择器: 0x485f4767
                // tokenPrice getter 函数选择器: 0x98d5fdca
                const tokenPriceSelector = "0x98d5fdca"; // tokenPrice() public getter
                const result = await publicClient.call({
                  to: tokenAddress,
                  data: tokenPriceSelector as `0x${string}`,
                });
                if (result && result.data && result.data !== "0x") {
                  hasSetPrice = true;
                  setHasSetPriceFunction(true);
                  setDiagnosis(prev => [...prev, "✅ 合约支持价格功能（通过函数选择器检测）"]);
                } else {
                  throw new Error("No data returned");
                }
              } catch (error3) {
                console.warn("合约不支持价格功能:", error1, error2, error3);
                setHasSetPriceFunction(false);
                setDiagnosis(prev => [...prev, "❌ 合约不支持价格功能（可能不是本平台部署的代币或版本较旧）"]);
              }
            }
          }
        } catch (error) {
          console.warn("检查价格功能时出错:", error);
          setHasSetPriceFunction(false);
        }
        
        if (contractOwner) {
          setOwner(contractOwner);
          setIsOwner(contractOwner.toLowerCase() === account.address.toLowerCase());
          
          if (contractOwner.toLowerCase() !== account.address.toLowerCase()) {
            setDiagnosis(prev => [...prev, `❌ 当前账户 ${account.address.slice(0, 6)}...${account.address.slice(-4)} 不是代币所有者`]);
            setDiagnosis(prev => [...prev, `✅ 代币所有者是: ${contractOwner.slice(0, 6)}...${contractOwner.slice(-4)}`]);
          } else {
            setDiagnosis(prev => [...prev, "✅ 当前账户是代币所有者"]);
          }
        }
        
        if (hasOwner && hasSetPrice) {
          setDiagnosis(prev => [...prev, "✅ 合约支持价格设置功能"]);
        } else {
          setDiagnosis(prev => [...prev, "⚠️ 此代币可能不是通过本平台部署的，不支持价格设置功能"]);
        }
        
      } catch (error: any) {
        console.error("检查所有者失败:", error);
        setIsOwner(null);
        setDiagnosis(prev => [...prev, `❌ 无法连接到合约: ${error.message || "未知错误"}`]);
        setDiagnosis(prev => [...prev, "请检查：1. 代币地址是否正确 2. 网络是否匹配 3. RPC 是否可用"]);
      } finally {
        setIsChecking(false);
      }
    }

    checkOwner();
  }, [tokenAddress, privateKey, networkConfig]);

  if (isChecking) {
    return (
      <div className="rounded-xl border border-blue-500/40 bg-blue-500/5 px-4 py-3">
        <div className="text-sm font-semibold text-blue-200 mb-2">🔍 正在诊断合约...</div>
        <div className="text-xs text-blue-300/80">检查合约功能和权限</div>
      </div>
    );
  }

  if (owner === null && hasOwnerFunction === false) {
    return (
      <div className="rounded-xl border border-rose-500/40 bg-rose-500/5 px-4 py-3">
        <div className="text-sm font-semibold text-rose-200 mb-2">⚠️ 合约诊断结果</div>
        <div className="text-xs text-rose-300/80 space-y-1 mt-2">
          {diagnosis.map((msg, idx) => (
            <div key={idx}>{msg}</div>
          ))}
        </div>
        <div className="text-xs text-amber-300/80 mt-3 pt-3 border-t border-amber-500/20">
          <div className="font-semibold mb-1">💡 解决方案：</div>
          <div>• 此代币可能不是通过本平台部署的</div>
          <div>• 只有通过本平台部署的代币才支持价格设置功能</div>
          <div>• 请使用本平台的"发布代币"功能重新部署代币</div>
        </div>
      </div>
    );
  }

  const account = privateKeyToAccount(privateKey as `0x${string}`);
  const accountAddress = account.address;

  return (
    <div className={`rounded-xl border px-4 py-3 ${
      isOwner && hasSetPriceFunction
        ? "border-emerald-500/40 bg-emerald-500/5" 
        : "border-rose-500/40 bg-rose-500/5"
    }`}>
      <div className="text-sm font-semibold mb-2 text-slate-200">🔍 合约诊断结果</div>
      
      {/* 诊断信息 */}
      {diagnosis.length > 0 && (
        <div className="text-xs space-y-1 mb-3">
          {diagnosis.map((msg, idx) => (
            <div key={idx} className={
              msg.startsWith("✅") ? "text-emerald-300" : 
              msg.startsWith("❌") ? "text-rose-300" : 
              "text-amber-300"
            }>
              {msg}
            </div>
          ))}
        </div>
      )}

      {/* 详细信息 */}
      {owner && (
        <div className={`text-xs space-y-1 ${isOwner ? "text-emerald-300" : "text-rose-300"}`}>
          <div className="pt-2 border-t border-slate-700/50">
            <div className="text-slate-300/80">
              当前账户: {accountAddress.slice(0, 6)}...{accountAddress.slice(-4)}
            </div>
            <div className="text-slate-300/80">
              代币所有者: {owner.slice(0, 6)}...{owner.slice(-4)}
            </div>
          </div>
        </div>
      )}

      {/* 解决方案提示 */}
      {(!isOwner || !hasSetPriceFunction) && (
        <div className="text-xs text-amber-300/80 mt-3 pt-3 border-t border-amber-500/20">
          <div className="font-semibold mb-1">💡 解决方案：</div>
          {!isOwner && owner && (
            <div>• 请使用代币所有者账户的私钥（地址: {owner.slice(0, 6)}...{owner.slice(-4)}）</div>
          )}
          {!hasSetPriceFunction && (
            <>
              <div>• 此代币不支持价格设置功能</div>
              <div>• 只有通过本平台部署的代币才支持价格功能</div>
              <div>• 请使用本平台的"发布代币"功能重新部署代币</div>
            </>
          )}
          {!owner && (
            <div>• 请检查代币地址是否正确，网络是否匹配</div>
          )}
        </div>
      )}

      {/* 成功提示 */}
      {isOwner && hasSetPriceFunction && (
        <div className="text-xs text-emerald-300/80 mt-3 pt-3 border-t border-emerald-500/20">
          <div className="font-semibold">✅ 一切就绪！</div>
          <div>您可以正常设置代币价格了。</div>
        </div>
      )}
    </div>
  );
}

// 价格历史图表组件（轻量级 SVG 折线图）
function PriceHistoryChart({
  history,
  currency,
}: {
  history: { timestamp: number; price: bigint; priceToken: Address }[];
  currency: string;
}) {
  if (history.length < 2) return null;

  const points = history.map((h) => Number(h.price) / Math.pow(10, 18));
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;

  const width = 260;
  const height = 80;

  const path = points
    .map((p, idx) => {
      const x = (idx / (points.length - 1 || 1)) * (width - 10) + 5;
      const y = height - ((p - min) / range) * (height - 10) - 5;
      return `${idx === 0 ? "M" : "L"}${x},${y}`;
    })
    .join(" ");

  return (
    <div className="space-y-1">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-24">
        <defs>
          <linearGradient id="priceLine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#38bdf8" />
            <stop offset="50%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#a855f7" />
          </linearGradient>
        </defs>
        <path
          d={path}
          fill="none"
          stroke="url(#priceLine)"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      <div className="flex justify-between text-[10px] text-slate-300/70">
        <span>
          最低: {min.toFixed(6)} {currency}
        </span>
        <span>
          最高: {max.toFixed(6)} {currency}
        </span>
      </div>
    </div>
  );
}
