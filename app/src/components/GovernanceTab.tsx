import { useState } from "react";
import { privateKeyToAccount } from "viem/accounts";
import type { Address } from "viem";
import { GOVERNOR_ABI } from "../lib/governorAbi";
import { NETWORK_CONFIGS, getNetworkConfig } from "../lib/rpcConfig";
import { createPublicClientWithFallback, createWalletClientWithFallback } from "../lib/rpcHelper";

type ProposalState =
  | "Pending"
  | "Active"
  | "Canceled"
  | "Defeated"
  | "Succeeded"
  | "Queued"
  | "Expired"
  | "Executed"
  | "Unknown";

function mapProposalState(code: number): ProposalState {
  switch (code) {
    case 0:
      return "Pending";
    case 1:
      return "Active";
    case 2:
      return "Canceled";
    case 3:
      return "Defeated";
    case 4:
      return "Succeeded";
    case 5:
      return "Queued";
    case 6:
      return "Expired";
    case 7:
      return "Executed";
    default:
      return "Unknown";
  }
}

export function GovernanceTab() {
  const [selectedNetwork, setSelectedNetwork] = useState("sepolia");
  const [privateKey, setPrivateKey] = useState("");
  const [governorAddress, setGovernorAddress] = useState("");

  const [targetAddress, setTargetAddress] = useState("");
  const [targetValue, setTargetValue] = useState("0");
  const [calldata, setCalldata] = useState("");
  const [description, setDescription] = useState("示例提案：更新参数");

  const [proposalIdInput, setProposalIdInput] = useState("");
  const [proposalInfo, setProposalInfo] = useState<{
    id: bigint;
    state: ProposalState;
    snapshot: bigint;
    deadline: bigint;
    quorum: bigint;
  } | null>(null);

  const [voteSupport, setVoteSupport] = useState<"0" | "1" | "2">("1");

  const [isProposing, setIsProposing] = useState(false);
  const [isVoting, setIsVoting] = useState(false);
  const [isLoadingProposal, setIsLoadingProposal] = useState(false);

  const [status, setStatus] = useState<{
    type: "success" | "error" | "info";
    message: string;
    txHash?: string;
    proposalId?: string;
  } | null>(null);

  const networkConfig = getNetworkConfig(selectedNetwork);

  async function withClients() {
    if (!privateKey.trim()) {
      throw new Error("请先输入治理操作账户的私钥");
    }
    if (!networkConfig) {
      throw new Error("无效的网络配置");
    }
    if (!governorAddress.trim()) {
      throw new Error("请先填写 LaunchGovernor 合约地址");
    }

    const account = privateKeyToAccount(privateKey.trim() as `0x${string}`);
    const publicClient = await createPublicClientWithFallback(networkConfig);
    const walletClient = await createWalletClientWithFallback(networkConfig, account);

    return { account, publicClient, walletClient };
  }

  async function handlePropose() {
    setStatus(null);

    if (!targetAddress.trim() || !calldata.trim()) {
      setStatus({
        type: "error",
        message: "请填写目标合约地址和 calldata（0x 开头的编码数据）",
      });
      return;
    }

    setIsProposing(true);
    setStatus({
      type: "info",
      message: "正在发送提案交易...",
    });

    try {
      const { account, publicClient, walletClient } = await withClients();

      const valueWei = BigInt(
        Math.floor(
          Number(targetValue.replace(/,/g, "").replace(/_/g, "").trim() || "0") * Math.pow(10, 18),
        ),
      );

      const hash = await walletClient.writeContract({
        account,
        address: governorAddress.trim() as Address,
        abi: GOVERNOR_ABI,
        functionName: "propose",
        args: [
          [targetAddress.trim() as Address],
          [valueWei],
          [calldata.trim() as `0x${string}`],
          description.trim(),
        ],
        chain: undefined,
      } as any);

      setStatus({
        type: "info",
        message: "提案交易已发送，等待确认...",
        txHash: hash,
      });

      const receipt = await publicClient.waitForTransactionReceipt({ hash });

      // 提案 ID 通常会作为事件参数返回，这里简化为从日志中解析或提示用户自行在区块浏览器查看
      setStatus({
        type: "success",
        message: "提案已提交，请在下方输入提案 ID 以查询状态并进行投票。",
        txHash: hash,
      });
    } catch (error: any) {
      setStatus({
        type: "error",
        message: error.message || "提案创建失败，请检查合约地址、calldata 和私钥。",
      });
    } finally {
      setIsProposing(false);
    }
  }

  async function handleLoadProposal() {
    setStatus(null);
    if (!proposalIdInput.trim()) {
      setStatus({
        type: "error",
        message: "请先输入提案 ID（uint256）",
      });
      return;
    }

    setIsLoadingProposal(true);

    try {
      const { publicClient } = await withClients();
      const id = BigInt(proposalIdInput.trim());

      const [stateCode, snapshot, deadline] = (await Promise.all([
        publicClient.readContract({
          address: governorAddress.trim() as Address,
          abi: GOVERNOR_ABI,
          functionName: "state",
          args: [id],
        }),
        publicClient.readContract({
          address: governorAddress.trim() as Address,
          abi: GOVERNOR_ABI,
          functionName: "proposalSnapshot",
          args: [id],
        }),
        publicClient.readContract({
          address: governorAddress.trim() as Address,
          abi: GOVERNOR_ABI,
          functionName: "proposalDeadline",
          args: [id],
        }),
      ])) as [number, bigint, bigint];

      // 使用当前区块高度估算 quorum
      const currentBlock = await publicClient.getBlockNumber();
      const quorum = (await publicClient.readContract({
        address: governorAddress.trim() as Address,
        abi: GOVERNOR_ABI,
        functionName: "quorum",
        args: [currentBlock],
      })) as bigint;

      setProposalInfo({
        id,
        state: mapProposalState(Number(stateCode)),
        snapshot,
        deadline,
        quorum,
      });
    } catch (error: any) {
      setStatus({
        type: "error",
        message: error.message || "加载提案信息失败，请检查提案 ID 和治理合约地址。",
      });
      setProposalInfo(null);
    } finally {
      setIsLoadingProposal(false);
    }
  }

  async function handleVote() {
    setStatus(null);
    if (!proposalIdInput.trim()) {
      setStatus({
        type: "error",
        message: "请先输入提案 ID（uint256）",
      });
      return;
    }

    setIsVoting(true);
    setStatus({
      type: "info",
      message: "正在发送投票交易...",
    });

    try {
      const { account, publicClient, walletClient } = await withClients();
      const id = BigInt(proposalIdInput.trim());
      const supportCode = BigInt(Number(voteSupport)); // 0 = Against, 1 = For, 2 = Abstain

      const hash = await walletClient.writeContract({
        account,
        address: governorAddress.trim() as Address,
        abi: GOVERNOR_ABI,
        functionName: "castVote",
        args: [id, supportCode],
        chain: undefined,
      } as any);

      setStatus({
        type: "info",
        message: "投票交易已发送，等待确认...",
        txHash: hash,
      });

      await publicClient.waitForTransactionReceipt({ hash });

      setStatus({
        type: "success",
        message: "投票成功！你可以再次查询提案状态以查看最新结果。",
        txHash: hash,
        proposalId: id.toString(),
      });
    } catch (error: any) {
      setStatus({
        type: "error",
        message: error.message || "投票失败，请检查私钥是否已委托投票权、治理代币余额等。",
      });
    } finally {
      setIsVoting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* 顶部说明 */}
      <div className="rounded-xl border border-violet-500/40 bg-violet-500/5 px-4 py-3 text-sm text-violet-50">
        <div className="font-semibold mb-1">🏛️ 去中心化治理控制台</div>
        <div className="text-violet-100/80 text-xs space-y-1">
          <p>
            本面板与 `LaunchGovernor` 合约直接连接，支持在浏览器中完成提案创建、提案状态查询和投票操作，
            适合作为小规模 DAO 和项目治理的轻量前端。
          </p>
          <p>
            请务必先在测试网充分演练治理流程（包括：代币委托、提案、投票、队列与执行），确认参数后再切换到主网。
          </p>
        </div>
      </div>

      {/* 基础配置：私钥 + 网络 + Governor 地址 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-2">
          <label className="flex items-center justify-between text-sm text-slate-300">
            <span>🔑 治理操作私钥</span>
            <span className="text-[10px] text-slate-500">建议使用单独治理钱包</span>
          </label>
          <input
            type="password"
            value={privateKey}
            onChange={(e) => setPrivateKey(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all font-mono"
          />
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">🌐 治理网络</label>
          <select
            value={selectedNetwork}
            onChange={(e) => setSelectedNetwork(e.target.value)}
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
          >
            {Object.entries(NETWORK_CONFIGS).map(([key, config]) => (
              <option key={key} value={key}>
                {config.name} (Chain ID: {config.chainId})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-slate-300">🏛️ LaunchGovernor 地址</label>
          <input
            value={governorAddress}
            onChange={(e) => setGovernorAddress(e.target.value)}
            placeholder="0x..."
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all font-mono"
          />
        </div>
      </div>

      {/* 创建提案 */}
      <section className="space-y-3 rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-slate-200">1️⃣ 创建提案</h3>
          <span className="text-[10px] text-slate-500">
            简化为单目标提案：一个 target + 一个 calldata
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-slate-300">目标合约地址 (target)</label>
            <input
              value={targetAddress}
              onChange={(e) => setTargetAddress(e.target.value)}
              placeholder="0x..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all font-mono"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-300">附带 ETH 数量 (value)</label>
            <input
              type="number"
              step="any"
              value={targetValue}
              onChange={(e) => setTargetValue(e.target.value)}
              placeholder="0（大多数提案为 0）"
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-300">提案描述 (description)</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
            />
          </div>
        </div>

        <div className="space-y-1 text-xs">
          <label className="text-slate-300">调用数据 (calldata)</label>
          <textarea
            value={calldata}
            onChange={(e) => setCalldata(e.target.value)}
            rows={3}
            placeholder="0x 开头的函数调用编码，例如通过 viem/ethers 生成"
            className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all font-mono resize-y"
          />
          <div className="text-[10px] text-slate-500">
            你可以使用 Hardhat/Viem 在本地生成 calldata，然后粘贴到这里。治理合约会在执行时调用对应函数。
          </div>
        </div>

        <button
          disabled={isProposing || !privateKey.trim() || !governorAddress.trim()}
          onClick={handlePropose}
          className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white font-semibold text-sm py-2.5 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isProposing ? (
            <>
              <span className="inline-block h-4 w-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>提交提案中...</span>
            </>
          ) : (
            "📨 提交治理提案"
          )}
        </button>
      </section>

      {/* 提案状态 & 投票 */}
      <section className="space-y-3 rounded-2xl border border-slate-800/80 bg-black/40 px-4 py-4">
        <h3 className="text-sm font-semibold text-slate-200">2️⃣ 提案状态 & 投票</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="space-y-1">
            <label className="text-slate-300">提案 ID</label>
            <input
              value={proposalIdInput}
              onChange={(e) => setProposalIdInput(e.target.value)}
              placeholder="例如：1、2、3..."
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
            />
          </div>
          <div className="space-y-1">
            <label className="text-slate-300">投票选择</label>
            <select
              value={voteSupport}
              onChange={(e) => setVoteSupport(e.target.value as "0" | "1" | "2")}
              className="w-full rounded-xl bg-black/40 border border-slate-700/80 px-3 py-2 outline-none focus:ring-2 focus:ring-violet-500/70 focus:border-violet-500/80 transition-all"
            >
              <option value="0">0 - 反对 (Against)</option>
              <option value="1">1 - 支持 (For)</option>
              <option value="2">2 - 弃权 (Abstain)</option>
            </select>
          </div>
          <div className="space-y-1 flex items-end gap-2">
            <button
              type="button"
              onClick={handleLoadProposal}
              disabled={isLoadingProposal || !proposalIdInput.trim()}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-slate-800/80 text-slate-100 font-semibold text-xs py-2 hover:bg-slate-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isLoadingProposal ? "加载中..." : "🔍 查询提案状态"}
            </button>
            <button
              type="button"
              onClick={handleVote}
              disabled={isVoting || !proposalIdInput.trim() || !privateKey.trim()}
              className="flex-1 inline-flex items-center justify-center rounded-2xl bg-gradient-to-r from-emerald-500 to-sky-500 text-white font-semibold text-xs py-2 shadow-neon hover:shadow-neon-soft hover:brightness-110 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isVoting ? "投票中..." : "🗳️ 提交投票"}
            </button>
          </div>
        </div>

        {proposalInfo && (
          <div className="rounded-xl border border-slate-700/80 bg-slate-900/50 px-4 py-3 text-xs text-slate-200 space-y-1">
            <div>
              <span className="font-semibold">提案状态：</span>
              <span>{proposalInfo.state}</span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <span className="font-semibold">提案 ID：</span>
                <span>{proposalInfo.id.toString()}</span>
              </div>
              <div>
                <span className="font-semibold">Snapshot 区块：</span>
                <span>{proposalInfo.snapshot.toString()}</span>
              </div>
              <div>
                <span className="font-semibold">截止区块：</span>
                <span>{proposalInfo.deadline.toString()}</span>
              </div>
            </div>
            <div>
              <span className="font-semibold">当前区块 Quorum 要求：</span>
              <span>{proposalInfo.quorum.toString()}</span>
            </div>
          </div>
        )}
      </section>

      {/* 状态提示 */}
      {status && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm space-y-1 ${
            status.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/5 text-emerald-100"
              : status.type === "error"
              ? "border-rose-500/40 bg-rose-500/5 text-rose-100"
              : "border-violet-500/40 bg-violet-500/5 text-violet-100"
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
                className="underline hover:text-violet-200 break-all"
              >
                {status.txHash}
              </a>
            </div>
          )}
          {status.proposalId && (
            <div className="text-xs text-slate-200">
              提案 ID: <span className="font-mono">{status.proposalId}</span>
            </div>
          )}
        </div>
      )}

      {/* 治理最佳实践说明 */}
      <div className="rounded-xl border border-slate-800/80 bg-black/40 px-4 py-3 text-[11px] text-slate-300 space-y-1">
        <div className="font-semibold mb-1">💡 治理最佳实践</div>
        <div>• 为治理单独创建钱包地址，并通过 GovernanceToken 的委托机制获得投票权。</div>
        <div>• 将关键合约（如 TokenFactory、资金金库等）的所有权迁移到 TimelockController。</div>
        <div>• 所有高风险操作（升级、资金转移等）均通过提案流程完成，避免单点私钥风险。</div>
      </div>
    </div>
  );
}

