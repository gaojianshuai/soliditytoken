// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GovernanceToken
 * @dev 简单治理代币示例，基于 OpenZeppelin ERC20Votes。
 *
 * 用途：
 * - 作为 LaunchGovernor 的投票权凭证（实现 IVotes 接口）；
 * - 可以在部署时一次性铸造给项目方或空投地址，再通过委托获得投票权。
 */
contract GovernanceToken is ERC20Votes, Ownable {
    uint8 private immutable _decimalsCustom;

    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 initialSupply_,
        address owner_
    ) ERC20(name_, symbol_) ERC20Permit(name_) Ownable(owner_) {
        require(bytes(name_).length > 0, "Name required");
        require(bytes(symbol_).length > 0, "Symbol required");
        require(decimals_ <= 30, "Decimals too large");
        require(owner_ != address(0), "Owner required");

        _decimalsCustom = decimals_;

        uint256 supplyWithDecimals = initialSupply_ * (10 ** decimals_);
        _mint(owner_, supplyWithDecimals);
    }

    function decimals() public view override returns (uint8) {
        return _decimalsCustom;
    }

    // 以下为 ERC20Votes 所需的 override

    function _afterTokenTransfer(
        address from,
        address to,
        uint256 amount
    ) internal override(ERC20, ERC20Votes) {
        super._afterTokenTransfer(from, to, amount);
    }

    function _mint(
        address to,
        uint256 amount
    ) internal override(ERC20, ERC20Votes) {
        super._mint(to, amount);
    }

    function _burn(
        address from,
        uint256 amount
    ) internal override(ERC20, ERC20Votes) {
        super._burn(from, amount);
    }
}

