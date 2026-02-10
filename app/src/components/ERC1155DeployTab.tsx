import { useState } from "react";
import { privateKeyToAccount } from "viem/accounts";
import { encodeFunctionData } from "viem";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { prepare1155DeployData } from "../lib/deploy1155";
import { LAUNCH_1155_ABI } from "../lib/erc1155Abi";
import { addAsset, addActivity } from "../lib/launchpadStorage";

interface ERC1155DeployTabProps {
  onDeploySuccess?: (multiTokenAddress: string) => void;
}

export function ERC1155DeployTab({ onDeploySuccess }: ERC1155DeployTabProps) {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [name, setName] = useState("My Multi Token");
  const [symbol, setSymbol] = useState("MMT");
  const [uri, setUri] = useState("https://api.example.com/erc1155/{id}.json");

  // 首个 Token 的配置
  const [tokenId, setTokenId] = useState("1");
  const [maxSupply, setMaxSupply] = useState("1000");
  const [mintPrice, setMintPrice] = useState("0"); // 单价（ETH）
  const [batchAmount, setBatchAmount] = useState("0"); // 可选：部署后一次性批量铸造数量

  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
    contractAddress?: string;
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

    if (!name.trim() || !symbol.trim() || !uri.trim()) {
      setDeployStatus({
        type: "error",
        message: "请填写完整的合约信息",
      });
      return;
    }

    // 校验数量和价格
    const cleanedTokenId = tokenId.replace(/,/g, "").replace(/_/g, "").trim();
    const cleanedMaxSupply = maxSupply.replace(/,/g, "").replace(/_/g, "").trim();
    const cleanedMintPrice = mintPrice.replace(/,/g, "").replace(/_/g, "").trim();
    const cleanedBatchAmount = batchAmount.replace(/,/g, "").replace(/_/g, "").trim();

    if (!cleanedTokenId || !cleanedMaxSupply) {
      setDeployStatus({
        type: "error",
        message: "请填写 TokenId 和最大供应量",
      });
      return;
    }

    let tokenIdBig: bigint;
    let maxSupplyBig: bigint;
    let priceInWei: bigint;
    let batchAmountBig: bigint = 0n;

    try {
      tokenIdBig = BigInt(cleanedTokenId);
      maxSupplyBig = BigInt(cleanedMaxSupply);
      const priceValue = cleanedMintPrice ? parseFloat(cleanedMintPrice) : 0;
      if (Number.isNaN(priceValue) || priceValue < 0) {
        throw new Error("价格必须是非负数字");
      }
      priceInWei = BigInt(Math.floor(priceValue * Math.pow(10, 18)));
      if (cleanedBatchAmount) {
        const v = BigInt(cleanedBatchAmount);
        if (v < 0n) {
          throw new Error("批量铸造数量必须是非负整数");
        }
        batchAmountBig = v;
      }
    } catch (e: any) {
      setDeployStatus({
        type: "error",
        message: e?.message || "数量或价格格式不正确，请检查输入",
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

      const { deployData, bytecodeLength, argsLength, totalLength } = prepare1155DeployData({
        name: name.trim(),
        symbol: symbol.trim().toUpperCase(),
        uri: uri.trim(),
        ownerAddress: account.address,
      });

      console.log("ERC1155 部署数据验证:", {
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

      const dataWithoutPrefix = deployData.slice(2);
      if (dataWithoutPrefix.length % 2 !== 0) {
        throw new Error(`部署数据长度错误：${dataWithoutPrefix.length} 字符（应为偶数）`);
      }

      setDeployStatus({
        type: "info",
        message: "正在发送部署交易...",
      });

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
      const contractAddress = receipt.contractAddress;

      if (!contractAddress) {
        throw new Error("未能获取合约地址");
      }

      // 部署后立刻为首个 TokenId 配置最大供应量和价格
      setDeployStatus({
        type: "info",
        message: "合约已部署，正在配置首个 Token 的数量和价格...",
        txHash: hash,
        contractAddress,
      });

      const configureData = encodeFunctionData({
        abi: LAUNCH_1155_ABI,
        functionName: "configureToken",
        args: [tokenIdBig, maxSupplyBig, priceInWei, true],
      });

      const configHash = await walletClient.sendTransaction({
        account,
        to: contractAddress,
        data: configureData,
        chain: undefined,
      } as any);

      await publicClient.waitForTransactionReceipt({ hash: configHash });

      let finalTxHash = configHash;

      // 如果用户设置了批量铸造数量，则执行一次批量铸造
      if (batchAmountBig > 0n) {
        setDeployStatus({
          type: "info",
          message: `合约已配置首个 Token，正在为当前地址批量铸造 ${batchAmountBig.toString()} 个 Token...`,
          txHash: configHash,
          contractAddress,
        });

        const mintData = encodeFunctionData({
          abi: LAUNCH_1155_ABI,
          functionName: "mint",
          args: [account.address, tokenIdBig, batchAmountBig, "0x"],
        });

        const mintHash = await walletClient.sendTransaction({
          account,
          to: contractAddress as Address,
          data: mintData,
          value: priceInWei * batchAmountBig, // 如果价格为 0，则不会额外花费
          chain: undefined,
        } as any);

        await publicClient.waitForTransactionReceipt({ hash: mintHash });
        finalTxHash = mintHash;

        setDeployStatus({
          type: "success",
          message: `ERC1155 多代币合约部署成功，并已为当前地址批量铸造 ${batchAmountBig.toString()} 个 Token！`,
          txHash: mintHash,
          contractAddress,
        });
      } else {
        setDeployStatus({
          type: "success",
          message: "ERC1155 多代币合约部署成功（未自动铸造 Token）。",
          txHash: configHash,
          contractAddress,
        });
      }

      addAsset({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "ERC1155",
        address: contractAddress as `0x${string}`,
        name: name.trim(),
        symbol: symbol.trim().toUpperCase(),
        txHash: finalTxHash as `0x${string}`,
      });
      addActivity({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "DEPLOY_ERC1155",
        txHash: finalTxHash as `0x${string}`,
        assetAddress: contractAddress as `0x${string}`,
        assetKind: "ERC1155",
        summary: `部署 ERC1155 ${symbol.trim().toUpperCase()} · TokenId ${tokenIdBig.toString()}${
          batchAmountBig > 0n ? ` · 批量铸造 ${batchAmountBig.toString()} 个` : ""
        }`,
      });

      if (onDeploySuccess) {
        onDeploySuccess(contractAddress);
      }
    } catch (error: any) {
      console.error("ERC1155 部署错误:", error);
      setDeployStatus({
        type: "error",
        message: error.message || "ERC1155 部署失败，请检查网络连接和私钥是否正确",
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
            私钥仅在本地用于签名交易，不会上传到服务器。建议使用专门的钱包进行 1155 合约部署。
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
                <div>• 你正在向 Ethereum Mainnet 发布 ERC1155 多代币集合</div>
                <div>• 将消耗真实 ETH，请确认 URI、名称等参数</div>
              </div>
            ) : (
              <div className="text-emerald-100/80 space-y-1">
                <div>• 当前为测试网环境，适合调试元数据与前端展示</div>
                <div>• 测试通过后只需切换网络即可发布到主网</div>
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
        </div>

        {/* 合集信息 */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800/60">
          <div className="space-y-2">
            <label className="text-sm text-slate-300">集合名称</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Multi Token"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">集合符号</label>
            <input
              value={symbol}
              onChange={(e) => setSymbol(e.target.value.toUpperCase())}
              placeholder="MMT"
              maxLength={10}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">元数据 URI 模板</label>
          <input
            value={uri}
            onChange={(e) => setUri(e.target.value)}
            placeholder="https://api.example.com/erc1155/{id}.json"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
          <div className="text-[10px] text-slate-500">
            使用 {"{id}"} 作为占位符，例如：https://api.example.com/erc1155/{"{id}"}.json
          </div>
        </div>

        {/* 首个 Token 的数量 & 价格 */}
        <div className="pt-2 border-t border-slate-800/60 space-y-3">
          <div className="text-sm font-semibold text-slate-300">首个 Token 配置</div>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <label className="text-sm text-slate-300">Token ID</label>
              <input
                value={tokenId}
                onChange={(e) => setTokenId(e.target.value)}
                placeholder="1"
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
              />
              <div className="text-[10px] text-slate-500">
                ERC1155 使用同一个合约管理多个 TokenId，例如 1、2、3...
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-sm text-slate-300">最大供应量</label>
              <input
                value={maxSupply}
                onChange={(e) => setMaxSupply(e.target.value)}
                placeholder="1000"
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
              />
              <div className="text-[10px] text-slate-500">
                0 表示无限供应；建议先从小数量测试。
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">单价（每个 Token 的价格）</label>
            <input
              type="number"
              step="any"
              value={mintPrice}
              onChange={(e) => setMintPrice(e.target.value)}
              placeholder="0（免费）或 0.01"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
            <div className="text-[10px] text-slate-500">
              价格以 {networkConfig?.currency || "ETH"} 计价，0 表示免费铸造（但仍需支付 gas）。
            </div>
          </div>

          {/* 批量铸造配置 */}
          <div className="space-y-2">
            <label className="text-sm text-slate-300">部署后为自己批量铸造数量（可选）</label>
            <input
              value={batchAmount}
              onChange={(e) => setBatchAmount(e.target.value)}
              placeholder="0（不自动铸造）或 10、100..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
            <div className="text-[10px] text-slate-500">
              仅在部署完成后为当前地址一次性铸造指定数量的 Token；0 或留空表示不自动铸造。
            </div>
          </div>

          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/5 px-3 py-2 text-xs text-emerald-200">
            💡 提示：你可以在这里选择是否在部署后为自己一次性批量铸造 Token；未来也可以通过脚本或单独的铸造面板调用
            <span className="font-mono"> mint </span>
            方法，为玩家/用户发放 ERC1155。
          </div>
        </div>
      </div>

      {/* 部署按钮 */}
      <button
        disabled={isDeploying || !privateKey.trim()}
        onClick={handleDeploy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400 text-white font-semibold text-sm py-3 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDeploying ? (
          <>
            <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>部署中...</span>
          </>
        ) : (
          "📦 发布 ERC1155 多代币集合"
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
              {deployStatus.contractAddress && (
                <div>
                  合约地址:{" "}
                    <a
                      href={`${networkConfig.explorerUrl}/token/${deployStatus.contractAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className="underline hover:text-sky-300 break-all"
                    >
                      {deployStatus.contractAddress}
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

