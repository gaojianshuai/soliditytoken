import { useState } from "react";
import { type Address, encodeFunctionData } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";
import { prepareNFTDeployData } from "../lib/deployNFT";
import { LAUNCH_NFT_ABI } from "../lib/launchNftAbi";
import { addAsset, addActivity } from "../lib/launchpadStorage";

interface ERC721DeployTabProps {
  onDeploySuccess?: (nftAddress: string) => void;
}

export function ERC721DeployTab({ onDeploySuccess }: ERC721DeployTabProps) {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [nftName, setNftName] = useState("My Awesome NFT");
  const [nftSymbol, setNftSymbol] = useState("MANFT");
  const [baseURI, setBaseURI] = useState("https://api.example.com/metadata/");
  const [maxSupply, setMaxSupply] = useState("10000");

  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
    nftAddress?: string;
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

    if (!nftName.trim() || !nftSymbol.trim()) {
      setDeployStatus({
        type: "error",
        message: "请填写完整的 NFT 信息",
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

      const { deployData, bytecodeLength, argsLength, totalLength } = prepareNFTDeployData({
        name: nftName.trim(),
        symbol: nftSymbol.trim().toUpperCase(),
        baseURI: baseURI.trim(),
        maxSupply,
        ownerAddress: account.address,
      });

      console.log("NFT 部署数据验证:", {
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
        message: "正在部署 NFT 合约...",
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
      
      console.log("发送 NFT 部署交易，数据长度:", deployData.length, "前50字符:", deployData.substring(0, 50));
      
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
      const nftAddress = receipt.contractAddress;

      if (!nftAddress) {
        throw new Error("未能获取合约地址");
      }

      // 部署成功后，自动给当前地址铸造 1 个 NFT（tokenId 0 / 1 由合约内部自增管理）
      setDeployStatus({
        type: "info",
        message: "NFT 合约已部署，正在为当前地址自动铸造 1 个 NFT...",
        txHash: hash,
        nftAddress,
      });

      // 构造一个简单的 tokenURI：在 baseURI 基础上追加 "1"
      const tokenUri = `${baseURI.trim()}1`;

      const mintData = encodeFunctionData({
        abi: LAUNCH_NFT_ABI,
        functionName: "mint",
        args: [account.address as Address, tokenUri],
      });

      const mintHash = await walletClient.sendTransaction({
        account,
        to: nftAddress as Address,
        data: mintData,
        chain: undefined,
      } as any);

      await publicClient.waitForTransactionReceipt({ hash: mintHash });

      setDeployStatus({
        type: "success",
        message: "NFT 部署成功，并已为当前地址铸造 1 个 NFT！",
        txHash: mintHash,
        nftAddress,
      });

      addAsset({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "ERC721",
        address: nftAddress as `0x${string}`,
        name: nftName.trim(),
        symbol: nftSymbol.trim().toUpperCase(),
        txHash: hash as `0x${string}`,
      });
      addActivity({
        account: account.address,
        chainId: networkConfig.chainId,
        networkKey: selectedNetwork,
        kind: "DEPLOY_ERC721",
        txHash: hash as `0x${string}`,
        assetAddress: nftAddress as `0x${string}`,
        assetKind: "ERC721",
        summary: `部署 ERC721 ${nftSymbol.trim().toUpperCase()}`,
      });

      // 通知父组件部署成功
      if (onDeploySuccess) {
        onDeploySuccess(nftAddress);
      }
    } catch (error: any) {
      console.error("NFT 部署错误:", error);
      setDeployStatus({
        type: "error",
        message: error.message || "NFT 部署失败，请检查网络连接和私钥是否正确",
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
            私钥仅在本地用于签名交易，不会上传到服务器。请优先使用专门的钱包或新建地址进行 NFT 部署。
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
                <div>• 你正在向 Ethereum Mainnet 发布正式 NFT 集合</div>
                <div>• 将消耗真实 ETH，请确认 Base URI、最大供应量等参数</div>
                <div>• 建议先在 Sepolia 等测试网完成端到端验证</div>
              </div>
            ) : (
              <div className="text-emerald-100/80 space-y-1">
                <div>• 当前为测试网环境，适合调试元数据与展示效果</div>
                <div>• 合约标准与主网保持一致，可无缝迁移</div>
                <div>• 测试通过后，只需切换网络即可部署到主网</div>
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

        {/* NFT 信息 */}
        <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-800/60">
          <div className="space-y-2">
            <label className="text-sm text-slate-300">NFT 名称</label>
            <input
              value={nftName}
              onChange={(e) => setNftName(e.target.value)}
              placeholder="My Awesome NFT"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>

          <div className="space-y-2">
            <label className="text-sm text-slate-300">NFT 符号</label>
            <input
              value={nftSymbol}
              onChange={(e) => setNftSymbol(e.target.value.toUpperCase())}
              placeholder="MANFT"
              maxLength={10}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
            />
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">Base URI</label>
          <input
            value={baseURI}
            onChange={(e) => setBaseURI(e.target.value)}
            placeholder="https://api.example.com/metadata/"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
          <div className="text-[10px] text-slate-500">
            NFT 元数据的基础 URI，例如：https://api.example.com/metadata/
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">最大供应量</label>
          <input
            type="number"
            value={maxSupply}
            onChange={(e) => setMaxSupply(e.target.value)}
            placeholder="10000"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all"
          />
          <div className="text-[10px] text-slate-500">
            NFT 集合的最大铸造数量
          </div>
        </div>
      </div>

      {/* 部署按钮 */}
      <button
        disabled={isDeploying || !privateKey.trim()}
        onClick={handleDeploy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-purple-500 via-pink-500 to-rose-500 text-white font-semibold text-sm py-3 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDeploying ? (
          <>
            <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>部署中...</span>
          </>
        ) : (
          "🖼️ 发布 NFT 集合"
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
              {deployStatus.nftAddress && (
                <div>
                  NFT 地址:{" "}
                  <a
                    href={`${networkConfig.explorerUrl}/token/${deployStatus.nftAddress}`}
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-sky-300 break-all"
                  >
                    {deployStatus.nftAddress}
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
