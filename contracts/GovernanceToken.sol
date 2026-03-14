// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GovernanceToken
 * @dev ERC-20 governance token with voting power and snapshot capabilities.
 * Inherits from ERC20Votes to enable vote delegation and snapshot-based
 * voting power, ensuring fair governance by pegging votes to token balances
 * at proposal creation time.
 */
contract GovernanceToken is ERC20, ERC20Permit, ERC20Votes, Ownable {
    uint256 public constant MAX_SUPPLY = 1_000_000 * 10 ** 18; // 1 million tokens

    event TokensMinted(address indexed to, uint256 amount);

    constructor(
        address initialOwner
    )
        ERC20("GovernanceToken", "GOV")
        ERC20Permit("GovernanceToken")
        Ownable(initialOwner)
    {
        // Mint initial supply to owner
        _mint(initialOwner, 100_000 * 10 ** 18);
        emit TokensMinted(initialOwner, 100_000 * 10 ** 18);
    }

    /**
     * @dev Allows the owner to mint new tokens up to the MAX_SUPPLY cap.
     */
    function mint(address to, uint256 amount) external onlyOwner {
        require(totalSupply() + amount <= MAX_SUPPLY, "GovernanceToken: exceeds max supply");
        _mint(to, amount);
        emit TokensMinted(to, amount);
    }

    /**
     * @dev Returns the number of decimals for display purposes.
     */
    function decimals() public pure override returns (uint8) {
        return 18;
    }

    // =========================================================
    // Required overrides for ERC20Votes + ERC20Permit
    // =========================================================

    function _update(
        address from,
        address to,
        uint256 value
    ) internal override(ERC20, ERC20Votes) {
        super._update(from, to, value);
    }

    function nonces(
        address owner
    ) public view override(ERC20Permit, Nonces) returns (uint256) {
        return super.nonces(owner);
    }
}
