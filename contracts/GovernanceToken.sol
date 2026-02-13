// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import "@openzeppelin/contracts/token/ERC20/extensions/ERC20Permit.sol";

/**
 * @title GovernanceToken
 * @dev ERC20 token with voting capabilities through snapshots and delegation
 * This contract enables token holders to participate in on-chain governance
 */
contract GovernanceToken is ERC20, ERC20Permit, ERC20Votes {
    /**
     * @dev Constructor that gives msg.sender all of the existing tokens
     * @param initialSupply The initial token supply to mint
     */
    constructor(uint256 initialSupply) 
        ERC20("GovernanceToken", "GOV") 
        ERC20Permit("GovernanceToken") 
    {
        _mint(msg.sender, initialSupply);
    }

    /**
     * @dev Mint new tokens (only for testing purposes in this implementation)
     * @param to Address to receive the minted tokens
     * @param amount Amount of tokens to mint
     */
    function mint(address to, uint256 amount) public {
        _mint(to, amount);
    }

    // The following functions are overrides required by Solidity for ERC20Votes

    /**
     * @dev Override _update from ERC20 and ERC20Votes
     */
    function _update(address from, address to, uint256 value)
        internal
        override(ERC20, ERC20Votes)
    {
        super._update(from, to, value);
    }

    /**
     * @dev Override nonces from ERC20Permit and Nonces (via ERC20Votes)
     */
    function nonces(address owner)
        public
        view
        override(ERC20Permit, Nonces)
        returns (uint256)
    {
        return super.nonces(owner);
    }
}
