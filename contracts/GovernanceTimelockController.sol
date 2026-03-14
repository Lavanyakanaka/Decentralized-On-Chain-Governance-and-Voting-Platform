// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/governance/TimelockController.sol";

/**
 * @title GovernanceTimelockController
 * @dev Timelock controller for the governance system.
 * Adds a time delay between when a proposal passes and when it can be executed,
 * giving participants time to react to governance decisions.
 */
contract GovernanceTimelockController is TimelockController {
    /**
     * @param minDelay Minimum delay before execution (in seconds).
     * @param proposers List of addresses that can queue operations.
     * @param executors List of addresses that can execute operations.
     * @param admin Optional admin address (set to address(0) to disable).
     */
    constructor(
        uint256 minDelay,
        address[] memory proposers,
        address[] memory executors,
        address admin
    ) TimelockController(minDelay, proposers, executors, admin) {}
}
