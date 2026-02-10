// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/finance/VestingWallet.sol";

/**
 * @title TokenVestingWallet
 * @dev 线性锁仓合约脚手架，基于 OpenZeppelin VestingWallet。
 *
 * 使用方式（推荐流程）：
 * 1. 部署一个 TokenVestingWallet，指定受益人、开始时间和持续时间；
 * 2. 将需要锁仓的 ERC20 代币转入该合约地址；
 * 3. 受益人按时间线调用 release(IERC20 token) 线性提取代币。
 *
 * 说明：
 * - 这是一个通用钱包，可以同时锁多种 ERC20 或原生代币；
 * - 线性释放规则由 VestingWallet 内部根据时间计算。
 */
contract TokenVestingWallet is VestingWallet {
    /**
     * @param beneficiaryAddress 受益人地址（将来可以提取代币的一方）
     * @param startTimestamp 开始时间（Unix 时间戳，单位：秒）
     * @param durationSeconds 持续时间（单位：秒），从 start 起线性释放
     */
    constructor(
        address beneficiaryAddress,
        uint64 startTimestamp,
        uint64 durationSeconds
    ) VestingWallet(beneficiaryAddress, startTimestamp, durationSeconds) {}
}

