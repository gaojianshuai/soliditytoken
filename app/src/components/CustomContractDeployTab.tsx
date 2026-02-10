import { useState } from "react";
import { encodeAbiParameters, type AbiParameter } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { getNetworkConfig, NETWORK_CONFIGS } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";

export function CustomContractDeployTab() {
  const [privateKey, setPrivateKey] = useState("");
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");

  // 原始字节码模式
  const [bytecode, setBytecode] = useState("");

  // Artifact JSON + 构造参数模式
  const [mode, setMode] = useState<"bytecode" | "artifact">("bytecode");
  const [artifactJson, setArtifactJson] = useState("");
  const [parsedBytecode, setParsedBytecode] = useState<`0x${string}` | null>(null);
  const [constructorInputs, setConstructorInputs] = useState<AbiParameter[] | null>(null);
  const [constructorValues, setConstructorValues] = useState<string[]>([]);
  const [artifactParseError, setArtifactParseError] = useState<string | null>(null);

  const [isDeploying, setIsDeploying] = useState(false);
  const [deployStatus, setDeployStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
    contractAddress?: string;
  } | null>(null);

  function resetArtifactState() {
    setParsedBytecode(null);
    setConstructorInputs(null);
    setConstructorValues([]);
    setArtifactParseError(null);
  }

  function handleParseArtifact() {
    setArtifactParseError(null);
    resetArtifactState();

    if (!artifactJson.trim()) {
      setArtifactParseError("请先粘贴 Hardhat/Foundry 编译产物 JSON 内容");
      return;
    }

    try {
      const parsed = JSON.parse(artifactJson);

      // 兼容 Hardhat 和 Foundry 的常见结构
      const bytecodeRaw: string | undefined =
        parsed.bytecode ||
        parsed.data?.bytecode?.object ||
        parsed.evm?.bytecode?.object ||
        parsed.deployedBytecode;

      if (!bytecodeRaw || typeof bytecodeRaw !== "string") {
        throw new Error("未在 JSON 中找到 bytecode 字段，请确认粘贴的是编译产物文件");
      }

      const abi: any[] = parsed.abi;
      if (!Array.isArray(abi)) {
        throw new Error("未在 JSON 中找到 abi 字段，请确认粘贴的是编译产物文件");
      }

      const ctor = abi.find((item) => item.type === "constructor");
      const inputs: AbiParameter[] = (ctor?.inputs as AbiParameter[]) || [];

      setParsedBytecode((bytecodeRaw.startsWith("0x") ? bytecodeRaw : `0x${bytecodeRaw}`) as `0x${string}`);
      setConstructorInputs(inputs);
      setConstructorValues(inputs.map(() => ""));
    } catch (error: any) {
      console.error("解析 Artifact JSON 失败:", error);
      setArtifactParseError(error.message || "解析 Artifact JSON 失败，请检查格式是否正确");
    }
  }

  function buildConstructorArgs(): unknown[] {
    if (!constructorInputs) return [];
    return constructorInputs.map((input, idx) => {
      const raw = constructorValues[idx]?.trim() ?? "";
      if (raw === "") {
        return "";
      }

      const t = input.type;
      if (t === "address") {
        return raw as `0x${string}`;
      }
      if (t.startsWith("uint") || t.startsWith("int")) {
        return BigInt(raw.replace(/,/g, "").replace(/_/g, ""));
      }
      if (t === "bool") {
        return raw === "true" || raw === "1";
      }
      // 其它复杂类型暂不做解析，由高级用户自行编码到 bytecode 中
      return raw;
    });
  }

  async function handleDeploy() {
    setDeployStatus(null);

    if (!privateKey.trim()) {
      setDeployStatus({
        type: "error",
        message: "请先输入私钥",
      });
      return;
    }

    let deployData: `0x${string}`;

    if (mode === "bytecode") {
      if (!bytecode.trim()) {
        setDeployStatus({
          type: "error",
          message: "请输入合约字节码（0x 开头的 hex）",
        });
        return;
      }

      const normalized = bytecode.trim();
      if (!normalized.startsWith("0x")) {
        setDeployStatus({
          type: "error",
          message: "字节码必须以 0x 开头",
        });
        return;
      }

      const hexBody = normalized.slice(2);
      if (!/^[0-9a-fA-F]+$/.test(hexBody)) {
        setDeployStatus({
          type: "error",
          message: "字节码必须是合法的十六进制字符串",
        });
        return;
      }
      if (hexBody.length % 2 !== 0) {
        setDeployStatus({
          type: "error",
          message: `字节码长度必须为偶数，目前为 ${hexBody.length} 字符`,
        });
        return;
      }

      deployData = normalized as `0x${string}`;
    } else {
      // Artifact 模式
      if (!parsedBytecode) {
        setDeployStatus({
          type: "error",
          message: "请先粘贴并解析 Artifact JSON，获取 bytecode 信息",
        });
        return;
      }

      const inputs = constructorInputs ?? [];
      let argsHex = "";
      if (inputs.length > 0) {
        try {
          const args = buildConstructorArgs();
          const encoded = encodeAbiParameters(inputs, args);
          argsHex = encoded.replace(/^0x/, "");
        } catch (error: any) {
          setDeployStatus({
            type: "error",
            message: error.message || "构造参数编码失败，请检查各参数格式是否正确",
          });
          return;
        }
      }

      const bytecodeHex = parsedBytecode.replace(/^0x/, "");
      deployData = (`0x${bytecodeHex}${argsHex}`) as `0x${string}`;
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
        message: "正在发送部署交易...",
      });

      const hash = await walletClient.sendTransaction({
        account,
        data: deployData,
        chain: undefined,
      } as any);

      setDeployStatus({
        type: "info",
        message: "交易已发送，等待确认...",
        txHash: hash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      const contractAddress = receipt.contractAddress;

      if (!contractAddress) {
        throw new Error("未能获取合约地址");
      }

      setDeployStatus({
        type: "success",
        message: "自定义合约部署成功！",
        txHash: hash,
        contractAddress,
      });
    } catch (error: any) {
      console.error("自定义合约部署错误:", error);
      setDeployStatus({
        type: "error",
        message: error.message || "自定义合约部署失败，请检查字节码、网络连接和私钥是否正确",
      });
    } finally {
      setIsDeploying(false);
    }
  }

  const networkConfig = getNetworkConfig(selectedNetwork);

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 px-4 py-3 text-xs text-amber-200">
        <div className="font-semibold mb-1">⚠️ 高级用户功能</div>
        <div className="text-amber-300/80 space-y-1">
          <div>• 该面板直接部署你提供的 EVM 字节码，不做任何安全校验</div>
          <div>• 请确保字节码来自可信来源，且已在测试网充分验证</div>
          <div>• 主网操作前，请再次确认合约逻辑与构造参数</div>
        </div>
      </div>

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
              {networkConfig.chainId === 1 ? "🛑 主网自定义部署" : "🧪 测试网自定义部署"}
            </span>
            <span className="text-[10px] text-slate-300/70">
              当前网络：{networkConfig.name}
            </span>
          </div>
        </div>
      )}

      <div className="space-y-4">
        {/* 私钥配置 */}
        <div className="space-y-2">
          <label className="flex items-center justify-between text-sm text-slate-300">
            <span>🔑 钱包私钥</span>
            <span className="text-[10px] text-slate-500">用于签名部署交易</span>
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

        {/* 模式切换 */}
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-400">部署模式：</span>
          <button
            type="button"
            onClick={() => setMode("bytecode")}
            className={`px-3 py-1 rounded-full border text-[11px] ${
              mode === "bytecode"
                ? "border-sky-500 bg-sky-500/20 text-sky-100"
                : "border-slate-700 bg-black/40 text-slate-300 hover:border-slate-500"
            }`}
          >
            直接字节码
          </button>
          <button
            type="button"
            onClick={() => setMode("artifact")}
            className={`px-3 py-1 rounded-full border text-[11px] ${
              mode === "artifact"
                ? "border-emerald-500 bg-emerald-500/20 text-emerald-100"
                : "border-slate-700 bg-black/40 text-slate-300 hover:border-slate-500"
            }`}
          >
            Artifact JSON + 参数表单
          </button>
        </div>

        {mode === "bytecode" && (
          <div className="space-y-2">
            <label className="text-sm text-slate-300">合约字节码</label>
            <textarea
              value={bytecode}
              onChange={(e) => setBytecode(e.target.value)}
              rows={6}
              placeholder="0x6080..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-sky-500/70 focus:border-sky-500/80 transition-all font-mono resize-y"
            />
            <div className="text-[10px] text-slate-500 space-y-1">
              <div>• 可以从 Hardhat/Foundry 编译产物中复制 bytecode（包含构造参数编码）</div>
              <div>• 必须是完整的部署字节码，不是运行时代码</div>
            </div>
          </div>
        )}

        {mode === "artifact" && (
          <div className="space-y-3">
            <div className="space-y-2">
              <label className="text-sm text-slate-300">编译产物 JSON（Artifact）</label>
              <textarea
                value={artifactJson}
                onChange={(e) => setArtifactJson(e.target.value)}
                rows={6}
                placeholder='粘贴 Hardhat 或 Foundry 生成的 JSON（包含 "abi" 和 "bytecode" 字段）'
                className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all font-mono resize-y"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleParseArtifact}
                  className="inline-flex items-center justify-center rounded-2xl bg-emerald-500/90 text-white font-semibold text-[11px] px-3 py-1.5 hover:bg-emerald-400 transition-colors"
                >
                  解析 Artifact JSON
                </button>
              </div>
              {artifactParseError && (
                <div className="text-[11px] text-rose-300">
                  ❌ {artifactParseError}
                </div>
              )}
            </div>

            {parsedBytecode && (
              <div className="space-y-2">
                <div className="text-xs text-emerald-200">
                  ✅ 已解析 bytecode，长度 {parsedBytecode.length} 字符。
                </div>
                {constructorInputs && constructorInputs.length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold text-slate-200">构造参数</div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {constructorInputs.map((input, idx) => (
                        <div key={idx} className="space-y-1 text-xs">
                          <label className="text-slate-300">
                            {input.name || `arg${idx}`}{" "}
                            <span className="font-mono text-[10px] text-slate-500">
                              ({input.type})
                            </span>
                          </label>
                          <input
                            value={constructorValues[idx] ?? ""}
                            onChange={(e) => {
                              const next = [...constructorValues];
                              next[idx] = e.target.value;
                              setConstructorValues(next);
                            }}
                            placeholder={
                              input.type.startsWith("uint") || input.type.startsWith("int")
                                ? "数字，如 1000000"
                                : input.type === "address"
                                ? "0x..."
                                : input.type === "bool"
                                ? "true / false"
                                : "原始值，如字符串或编码数据"
                            }
                            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500/70 focus:border-emerald-500/80 transition-all text-[11px]"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      对于数组、结构体等复杂类型，请在本地脚本中完成编码后使用“直接字节码”模式部署。
                    </div>
                  </div>
                ) : (
                  <div className="text-[11px] text-slate-400">
                    该合约构造函数无参数或 ABI 中未声明构造函数。
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <button
        disabled={
          isDeploying ||
          !privateKey.trim() ||
          (mode === "bytecode" ? !bytecode.trim() : !parsedBytecode)
        }
        onClick={handleDeploy}
        className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-slate-500 via-sky-500 to-purple-500 text-white font-semibold text-sm py-3 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isDeploying ? (
          <>
            <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <span>部署中...</span>
          </>
        ) : (
          "⚙️ 部署自定义合约"
        )}
      </button>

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
                    href={`${networkConfig.explorerUrl}/address/${deployStatus.contractAddress}`}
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

