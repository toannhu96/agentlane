// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @dev Test-only stand-in for the Agent ID token.
contract MockAgentId {
    mapping(address => uint256) public balanceOf;

    function setHolder(address account, bool holds) external {
        balanceOf[account] = holds ? 1 : 0;
    }
}
