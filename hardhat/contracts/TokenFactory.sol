// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title LaunchToken
 * @dev 简单 ERC20 代币，用于工厂创建，支持价格设置
 */
contract LaunchToken is ERC20, Ownable {
    uint8 private immutable _decimalsCustom;
    
    // 价格相关：以 wei 为单位，表示 1 个代币的价格（以 ETH/BNB 等计价）
    uint256 public tokenPrice;
    address public priceToken; // 计价代币地址（0x0 表示原生代币 ETH/BNB）
    
    event PriceUpdated(uint256 oldPrice, uint256 newPrice, address priceToken);

    constructor(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 initialSupply_,
        address owner_,
        uint256 initialPrice_,
        address priceToken_
    ) ERC20(name_, symbol_) Ownable(owner_) {
        require(bytes(name_).length > 0, "Name required");
        require(bytes(symbol_).length > 0, "Symbol required");
        require(decimals_ <= 30, "Decimals too large");
        require(owner_ != address(0), "Owner required");

        _decimalsCustom = decimals_;

        uint256 supplyWithDecimals = initialSupply_ * (10 ** decimals_);
        _mint(owner_, supplyWithDecimals);
        
        tokenPrice = initialPrice_;
        priceToken = priceToken_;
    }

    function decimals() public view override returns (uint8) {
        return _decimalsCustom;
    }
    
    /**
     * @dev 设置代币价格（仅所有者）
     * @param newPrice_ 新价格，以 wei 为单位（1 个代币的价格）
     * @param priceToken_ 计价代币地址（0x0 表示原生代币）
     */
    function setPrice(uint256 newPrice_, address priceToken_) external onlyOwner {
        uint256 oldPrice = tokenPrice;
        tokenPrice = newPrice_;
        priceToken = priceToken_;
        emit PriceUpdated(oldPrice, newPrice_, priceToken_);
    }
    
    /**
     * @dev 获取代币价格
     * @return price 代币价格
     * @return priceTokenAddress 计价代币地址
     */
    function getPrice() external view returns (uint256 price, address priceTokenAddress) {
        return (tokenPrice, priceToken);
    }
}

/**
 * @title TokenFactory
 * @dev 代币工厂，可以创建多个 ERC20 代币
 */
contract TokenFactory {
    event TokenCreated(
        address indexed token,
        address indexed owner,
        string name,
        string symbol,
        uint8 decimals,
        uint256 initialSupply,
        uint256 chainId
    );

    address[] public allTokens;

    function createToken(
        string memory name_,
        string memory symbol_,
        uint8 decimals_,
        uint256 initialSupply_,
        uint256 initialPrice_,
        address priceToken_
    ) external returns (address tokenAddr) {
        LaunchToken token = new LaunchToken(
            name_,
            symbol_,
            decimals_,
            initialSupply_,
            msg.sender,
            initialPrice_,
            priceToken_
        );

        tokenAddr = address(token);
        allTokens.push(tokenAddr);

        uint256 chainId;
        assembly {
            chainId := chainid()
        }

        emit TokenCreated(
            tokenAddr,
            msg.sender,
            name_,
            symbol_,
            decimals_,
            initialSupply_,
            chainId
        );
    }

    function getAllTokens() external view returns (address[] memory) {
        return allTokens;
    }
}

