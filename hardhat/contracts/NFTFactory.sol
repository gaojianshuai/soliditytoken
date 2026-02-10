// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/token/ERC721/extensions/ERC721URIStorage.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title LaunchNFT
 * @dev 简单 ERC721 NFT 代币，用于工厂创建
 */
contract LaunchNFT is ERC721URIStorage, Ownable {
    uint256 private _nextTokenId;

    string private _baseTokenURI;
    uint256 public maxSupply;
    uint256 public mintPrice;
    bool public publicMintingEnabled;

    constructor(
        string memory name_,
        string memory symbol_,
        string memory baseURI_,
        uint256 maxSupply_,
        address owner_
    ) ERC721(name_, symbol_) Ownable(owner_) {
        require(bytes(name_).length > 0, "Name required");
        require(bytes(symbol_).length > 0, "Symbol required");
        require(owner_ != address(0), "Owner required");

        _baseTokenURI = baseURI_;
        maxSupply = maxSupply_;
        mintPrice = 0; // 默认免费铸造
        publicMintingEnabled = true;
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }

    function setBaseURI(string memory baseURI_) external onlyOwner {
        _baseTokenURI = baseURI_;
    }

    function setMintPrice(uint256 price_) external onlyOwner {
        mintPrice = price_;
    }

    function setPublicMintingEnabled(bool enabled_) external onlyOwner {
        publicMintingEnabled = enabled_;
    }

    function mint(address to, string memory tokenURI_) external payable returns (uint256) {
        require(publicMintingEnabled, "Minting is disabled");
        require(_nextTokenId < maxSupply, "Max supply reached");
        require(msg.value >= mintPrice, "Insufficient payment");

        uint256 newTokenId = _nextTokenId;
        _nextTokenId++;
        
        _safeMint(to, newTokenId);
        _setTokenURI(newTokenId, tokenURI_);

        return newTokenId;
    }

    function totalSupply() external view returns (uint256) {
        return _nextTokenId;
    }
}

/**
 * @title NFTFactory
 * @dev NFT 工厂，可以创建多个 ERC721 NFT 集合
 */
contract NFTFactory {
    event NFTCreated(
        address indexed nft,
        address indexed owner,
        string name,
        string symbol,
        uint256 maxSupply,
        uint256 chainId
    );

    address[] public allNFTs;

    function createNFT(
        string memory name_,
        string memory symbol_,
        string memory baseURI_,
        uint256 maxSupply_
    ) external returns (address nftAddr) {
        LaunchNFT nft = new LaunchNFT(
            name_,
            symbol_,
            baseURI_,
            maxSupply_,
            msg.sender
        );

        nftAddr = address(nft);
        allNFTs.push(nftAddr);

        uint256 chainId;
        assembly {
            chainId := chainid()
        }

        emit NFTCreated(
            nftAddr,
            msg.sender,
            name_,
            symbol_,
            maxSupply_,
            chainId
        );
    }

    function getAllNFTs() external view returns (address[] memory) {
        return allNFTs;
    }
}
