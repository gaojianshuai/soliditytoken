import { ethers } from "hardhat";
import { appendDeployment } from "./indexWriter";
import type { GovernanceToken } from "../typechain-types";

/**
 * 示例：一键部署治理代币 + TimelockController + LaunchGovernor。
 *
 * 使用方式：
 * npx hardhat run scripts/deployGovernance.ts --network sepolia
 *
 * 部署前可根据项目需要调整下面的参数（名称、符号、门槛、法定人数等）。
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying governance stack with account:", deployer.address);
  console.log(
    "Deployer balance:",
    ethers.formatEther(await deployer.getBalance()),
    "ETH"
  );

  // ===== 1. 部署治理代币 GovernanceToken =====
  const tokenName = "Launch Governance Token";
  const tokenSymbol = "LGT";
  const tokenDecimals = 18;
  const initialSupply = 1_000_000n; // 100w 治理代币

  const GovernanceTokenFactory = await ethers.getContractFactory(
    "GovernanceToken"
  );
  const governanceToken = (await GovernanceTokenFactory.deploy(
    tokenName,
    tokenSymbol,
    tokenDecimals,
    initialSupply,
    deployer.address
  )) as GovernanceToken;

  await governanceToken.waitForDeployment();
  const governanceTokenAddress = await governanceToken.getAddress();
  console.log("GovernanceToken deployed to:", governanceTokenAddress);

  // 默认将投票权委托给自己，否则持有人没有 voting power
  const delegateTx = await governanceToken.delegate(deployer.address);
  await delegateTx.wait();
  console.log("Delegated voting power to:", deployer.address);

  // ===== 2. 部署 TimelockController =====
  const minDelay = 60 * 60 * 24; // 1 天执行延迟
  const proposers: string[] = [deployer.address];
  const executors: string[] = [deployer.address];

  const TimelockFactory = await ethers.getContractFactory("TimelockController");
  const timelock = await TimelockFactory.deploy(
    BigInt(minDelay),
    proposers,
    executors
  );
  await timelock.waitForDeployment();
  const timelockAddress = await timelock.getAddress();
  console.log("TimelockController deployed to:", timelockAddress);

  // ===== 3. 部署 LaunchGovernor =====
  // 这里的参数可以根据项目规模调整
  const votingDelay = 1n; // 提案创建后 1 个区块后开始投票
  const votingPeriod = 5n * 60n; // 假设每个区块 12s，大约 1 小时（5*60 区块）
  const proposalThreshold = 0n; // 无最低提案门槛（示例）
  const quorumFraction = 4; // 法定人数：总票数的 4%

  const GovernorFactory = await ethers.getContractFactory("LaunchGovernor");
  const governor = await GovernorFactory.deploy(
    governanceTokenAddress,
    timelockAddress,
    votingDelay,
    votingPeriod,
    proposalThreshold,
    quorumFraction
  );
  await governor.waitForDeployment();
  const governorAddress = await governor.getAddress();
  console.log("LaunchGovernor deployed to:", governorAddress);

  // ===== 4. 打印网络信息 =====
  const network = await ethers.provider.getNetwork();
  console.log("Network chainId:", network.chainId.toString());

  console.log("==== Governance stack deployed ====");
  console.log("GovernanceToken:", governanceTokenAddress);
  console.log("TimelockController:", timelockAddress);
  console.log("LaunchGovernor:", governorAddress);

  // 写入本地 API 索引
  appendDeployment({
    network: network.name || "unknown",
    chainId: network.chainId.toString(),
    kind: "governance-stack",
    address: governorAddress,
    txHash: (await governor.deploymentTransaction())?.hash,
    meta: {
      governanceToken: governanceTokenAddress,
      timelock: timelockAddress,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

