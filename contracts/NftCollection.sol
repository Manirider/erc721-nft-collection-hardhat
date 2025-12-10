// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/utils/Strings.sol";

/// @title NftCollection - ERC-721 NFT Collection with max supply and pausable mint
/// @notice Implements safe minting, transfers, approvals, and metadata
contract NftCollection is ERC721, Ownable, Pausable {
    using Strings for uint256;

    /// @notice Maximum number of tokens that can ever be minted
    uint256 public immutable maxSupply;

    /// @notice Current number of tokens in existence (minted - burned)
    uint256 private _totalSupply;

    /// @notice Base URI for metadata
    string private _baseTokenURI;

    /// @dev Emitted when minting is paused
    event MintPaused(address indexed admin);

    /// @dev Emitted when minting is unpaused
    event MintUnpaused(address indexed admin);

    constructor(
        string memory name_,
        string memory symbol_,
        uint256 maxSupply_,
        string memory baseURI_
    ) ERC721(name_, symbol_) {
        require(maxSupply_ > 0, "Max supply must be > 0");
        maxSupply = maxSupply_;
        _baseTokenURI = baseURI_;
    }

    // -------- View functions --------

    function totalSupply() external view returns (uint256) {
        return _totalSupply;
    }

    function baseURI() external view returns (string memory) {
        return _baseTokenURI;
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        require(_exists(tokenId), "URI query for nonexistent token");
        string memory base = _baseURI();
        if (bytes(base).length == 0) {
            return "";
        }
        return string(abi.encodePacked(base, tokenId.toString()));
    }

    // -------- Admin / config --------

    function setBaseURI(string memory newBaseURI) external onlyOwner {
        _baseTokenURI = newBaseURI;
    }

    function pauseMint() external onlyOwner {
        _pause();
        emit MintPaused(_msgSender());
    }

    function unpauseMint() external onlyOwner {
        _unpause();
        emit MintUnpaused(_msgSender());
    }

    // -------- Minting & burning --------

    function safeMint(address to, uint256 tokenId) external onlyOwner whenNotPaused {
        _safeMintInternal(to, tokenId);
    }

    function burn(uint256 tokenId) external {
        require(_isApprovedOrOwner(_msgSender(), tokenId), "Not owner nor approved");
        _burn(tokenId);
        unchecked {
            _totalSupply -= 1;
        }
    }

    // -------- Internal helpers --------

    function _safeMintInternal(address to, uint256 tokenId) internal {
        require(to != address(0), "Mint to zero address");
        require(tokenId > 0 && tokenId <= maxSupply, "TokenId out of range");
        require(!_exists(tokenId), "Token already minted");
        require(_totalSupply < maxSupply, "Max supply reached");

        _totalSupply += 1;
        _safeMint(to, tokenId);
    }

    function _baseURI() internal view override returns (string memory) {
        return _baseTokenURI;
    }
}
