// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/token/ERC1155/extensions/ERC1155Supply.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title Launch1155
 * @dev 简单 ERC1155 多代币合约，用于工厂创建
 */
contract Launch1155 is ERC1155, ERC1155Supply, Ownable {
    string public name;
    string public symbol;

    // tokenId => 最大供应量（0 表示无限）
    mapping(uint256 => uint256) public maxSupply;
    // tokenId => 单价（以 wei 为单位）
    mapping(uint256 => uint256) public mintPrice;
    // tokenId => 是否允许公开铸造
    mapping(uint256 => bool) public publicMintingEnabled;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory uri_,
        address owner_
    ) ERC1155(uri_) Ownable(owner_) {
        require(bytes(name_).length > 0, "Name required");
        require(bytes(symbol_).length > 0, "Symbol required");
        require(owner_ != address(0), "Owner required");

        name = name_;
        symbol = symbol_;
    }

    function setURI(string memory newUri) external onlyOwner {
        _setURI(newUri);
    }

    function configureToken(
        uint256 tokenId,
        uint256 maxSupply_,
        uint256 mintPrice_,
        bool publicMintingEnabled_
    ) external onlyOwner {
        maxSupply[tokenId] = maxSupply_;
        mintPrice[tokenId] = mintPrice_;
        publicMintingEnabled[tokenId] = publicMintingEnabled_;
    }

    function mint(
        address to,
        uint256 id,
        uint256 amount,
        bytes memory data
    ) external payable {
        require(publicMintingEnabled[id], "Minting disabled");

        if (maxSupply[id] > 0) {
            require(totalSupply(id) + amount <= maxSupply[id], "Max supply reached");
        }

        uint256 price = mintPrice[id] * amount;
        if (price > 0) {
            require(msg.value >= price, "Insufficient payment");
        }

        _mint(to, id, amount, data);
    }

    function withdraw() external onlyOwner {
        payable(owner()).transfer(address(this).balance);
    }

    // The following functions are overrides required by Solidity.

    function _update(
        address from,
        address to,
        uint256[] memory ids,
        uint256[] memory values
    ) internal override(ERC1155, ERC1155Supply) {
        super._update(from, to, ids, values);
    }
}

/**
 * @title MultiTokenFactory
 * @dev ERC1155 工厂，可以创建多个 Launch1155 集合
 */
contract MultiTokenFactory {
    event MultiTokenCreated(
        address indexed token,
        address indexed owner,
        string name,
        string symbol,
        string uri,
        uint256 chainId
    );

    address[] public allMultiTokens;

    function createMultiToken(
        string memory name_,
        string memory symbol_,
        string memory uri_
    ) external returns (address tokenAddr) {
        Launch1155 token = new Launch1155(
            name_,
            symbol_,
            uri_,
            msg.sender
        );

        tokenAddr = address(token);
        allMultiTokens.push(tokenAddr);

        uint256 chainId;
        assembly {
            chainId := chainid()
        }

        emit MultiTokenCreated(
            tokenAddr,
            msg.sender,
            name_,
            symbol_,
            uri_,
            chainId
        );
    }

    function getAllMultiTokens() external view returns (address[] memory) {
        return allMultiTokens;
    }
}

