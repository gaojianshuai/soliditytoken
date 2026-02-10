// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Burnable.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title LaunchTokenAdvanced
 * @dev 高级 ERC20：Burn + 白名单 + 权限角色 + 暂停（适合“高级功能”路线）
 *
 * 设计说明：
 * - 保持 ERC20 标准兼容性；
 * - 通过 AccessControl 提供细粒度权限（MINTER/WHITELIST_ADMIN/PAUSER）；
 * - 可选启用 transfer 白名单（开启后，仅允许向白名单地址转账 / mint）；
 * - 支持 burn（ERC20Burnable）；
 * - Ownable 用于“项目方所有者”，便于迁移到多签或 TimelockController。
 */
contract LaunchTokenAdvanced is ERC20, ERC20Burnable, Ownable, AccessControl, Pausable {
    bytes32 public constant MINTER_ROLE = keccak256("MINTER_ROLE");
    bytes32 public constant WHITELIST_ADMIN_ROLE = keccak256("WHITELIST_ADMIN_ROLE");
    bytes32 public constant PAUSER_ROLE = keccak256("PAUSER_ROLE");

    uint8 private immutable _decimalsCustom;

    bool public whitelistEnabled;
    mapping(address => bool) public whitelisted;

    event WhitelistEnabledUpdated(bool enabled);
    event WhitelistUpdated(address indexed account, bool allowed);

    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 initialSupply_,
        address owner_
    ) ERC20(name_, symbol_) Ownable(owner_) {
        require(bytes(name_).length > 0, "Name required");
        require(bytes(symbol_).length > 0, "Symbol required");
        require(decimals_ <= 30, "Decimals too large");
        require(owner_ != address(0), "Owner required");

        _decimalsCustom = decimals_;

        // 初始角色：owner 同时拥有所有权限
        _grantRole(DEFAULT_ADMIN_ROLE, owner_);
        _grantRole(MINTER_ROLE, owner_);
        _grantRole(WHITELIST_ADMIN_ROLE, owner_);
        _grantRole(PAUSER_ROLE, owner_);

        // 默认不开启白名单
        whitelistEnabled = false;

        uint256 supplyWithDecimals = initialSupply_ * (10 ** decimals_);
        _mint(owner_, supplyWithDecimals);
    }

    function decimals() public view override returns (uint8) {
        return _decimalsCustom;
    }

    // ===== 白名单管理 =====

    function setWhitelistEnabled(bool enabled) external onlyRole(WHITELIST_ADMIN_ROLE) {
        whitelistEnabled = enabled;
        emit WhitelistEnabledUpdated(enabled);
    }

    function setWhitelisted(address account, bool allowed) external onlyRole(WHITELIST_ADMIN_ROLE) {
        whitelisted[account] = allowed;
        emit WhitelistUpdated(account, allowed);
    }

    // ===== 铸造 & 暂停 =====

    function mint(address to, uint256 amount) external onlyRole(MINTER_ROLE) {
        _mint(to, amount);
    }

    function pause() external onlyRole(PAUSER_ROLE) {
        _pause();
    }

    function unpause() external onlyRole(PAUSER_ROLE) {
        _unpause();
    }

    // ===== Hook：权限与白名单检查 =====

    function _update(address from, address to, uint256 value) internal override whenNotPaused {
        if (whitelistEnabled) {
            // mint: from == 0, burn: to == 0
            if (from == address(0)) {
                require(whitelisted[to], "Whitelist: recipient not allowed");
            } else if (to == address(0)) {
                // burn 不限制
            } else {
                require(whitelisted[to], "Whitelist: recipient not allowed");
            }
        }
        super._update(from, to, value);
    }
}

