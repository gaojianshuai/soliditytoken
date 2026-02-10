import { ethers } from "hardhat";
import { appendDeployment } from "./indexWriter";

/**
 * 示例：部署一个 TokenVestingWallet。
 *
 * 使用方式：
 * npx hardhat run scripts/deployVesting.ts --network sepolia
 *
 * 部署前请根据实际情况修改受益人地址、开始时间与持续时间。
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("Deploying TokenVestingWallet with account:", deployer.address);

  const now = Math.floor(Date.now() / 1000);

  // TODO: 根据实际需要修改这些参数（也可以改为从环境变量读取）
  const beneficiary = deployer.address; // 这里默认把部署者作为受益人
  const startTimestamp = now + 60; // 1 分钟后开始
  const durationSeconds = 60 * 60 * 24 * 365; // 1 年线性释放

  const Vesting = await ethers.getContractFactory("TokenVestingWallet");
  const vesting = await Vesting.deploy(
    beneficiary,
    BigInt(startTimestamp),
    BigInt(durationSeconds)
  );

  await vesting.waitForDeployment();

  const address = await vesting.getAddress();
  console.log("TokenVestingWallet deployed to:", address);
  console.log("Beneficiary:", beneficiary);
  console.log("Start timestamp:", startTimestamp);
  console.log("Duration (seconds):", durationSeconds);

  const network = await ethers.provider.getNetwork();
  console.log("Network chainId:", network.chainId.toString());

  appendDeployment({
    network: network.name || "unknown",
    chainId: network.chainId.toString(),
    kind: "vesting-wallet",
    address,
    meta: {
      beneficiary,
      startTimestamp,
      durationSeconds,
    },
  });
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

