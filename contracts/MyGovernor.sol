// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "@openzeppelin/contracts/governance/Governor.sol";
import "@openzeppelin/contracts/governance/IGovernor.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorSettings.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorCountingSimple.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotes.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorVotesQuorumFraction.sol";
import "@openzeppelin/contracts/governance/extensions/GovernorTimelockControl.sol";
import "@openzeppelin/contracts/governance/TimelockController.sol";

/**
 * @title MyGovernor
 * @dev Main governance contract supporting both standard (1 token = 1 vote)
 * and quadratic voting (voting power = sqrt(tokens committed)).
 *
 * Design:
 * - Standard proposals use GovernorCountingSimple internal mechanisms.
 * - Quadratic proposals use separate internal storage (_quadraticVotes),
 *   with overrides for hasVoted, proposalVotes, _quorumReached, _voteSucceeded.
 *
 * Key parameters:
 * - Voting delay: 1 block after proposal creation
 * - Voting period: 50400 blocks (~7 days at 12s/block)
 * - Proposal threshold: 1000 tokens required to create a proposal
 * - Quorum: 4% of total supply
 */
contract MyGovernor is
    Governor,
    GovernorSettings,
    GovernorCountingSimple,
    GovernorVotes,
    GovernorVotesQuorumFraction,
    GovernorTimelockControl
{
    // =========================================================
    // Voting Type Enum
    // =========================================================

    enum VotingType {
        Standard,
        Quadratic
    }

    // =========================================================
    // Quadratic Vote Storage
    // Separate from GovernorCountingSimple's private storage.
    // =========================================================

    struct QuadraticVoteCount {
        uint256 againstVotes;
        uint256 forVotes;
        uint256 abstainVotes;
        mapping(address voter => bool) hasVoted;
    }

    // proposalId => VotingType
    mapping(uint256 => VotingType) public proposalVotingType;

    // proposalId => vote counts for quadratic proposals
    mapping(uint256 => QuadraticVoteCount) internal _quadraticVotes;

    // proposalId => voter => tokens committed
    mapping(uint256 => mapping(address => uint256)) public quadraticTokensCommitted;

    // =========================================================
    // Events
    // =========================================================

    event ProposalCreatedWithType(uint256 indexed proposalId, VotingType votingType);
    event QuadraticVoteCast(
        address indexed voter,
        uint256 indexed proposalId,
        uint8 support,
        uint256 votesApplied,
        uint256 tokensCost
    );

    // =========================================================
    // Constructor
    // =========================================================

    constructor(
        IVotes _token,
        TimelockController _timelock
    )
        Governor("MyGovernor")
        GovernorSettings(
            1,               // voting delay: 1 block
            50400,           // voting period: ~7 days
            1000 * 10 ** 18  // proposal threshold: 1000 GOV tokens
        )
        GovernorVotes(_token)
        GovernorVotesQuorumFraction(4) // 4% quorum
        GovernorTimelockControl(_timelock)
    {}

    // =========================================================
    // Proposal Creation with VotingType Selection
    // =========================================================

    /**
     * @dev Creates a proposal with a specific voting type.
     * @param targets Call targets.
     * @param values ETH values.
     * @param calldatas Encoded calls.
     * @param description Proposal description.
     * @param votingType 0 = Standard, 1 = Quadratic.
     * @return proposalId The created proposal ID.
     */
    function proposeWithType(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        string memory description,
        VotingType votingType
    ) public returns (uint256) {
        uint256 proposalId = propose(targets, values, calldatas, description);
        proposalVotingType[proposalId] = votingType;
        emit ProposalCreatedWithType(proposalId, votingType);
        return proposalId;
    }

    // =========================================================
    // Quadratic Vote Casting
    // =========================================================

    /**
     * @dev Casts a quadratic vote. Voting power = floor(sqrt(tokensCost)).
     * Checks that tokensCost <= snapshot balance of the voter.
     *
     * @param proposalId The proposal to vote on.
     * @param support 0=Against, 1=For, 2=Abstain.
     * @param tokensCost Tokens to commit. Voting power = floor(sqrt(tokensCost)).
     * @param reason Optional reason string.
     * @return votingPower The votes applied.
     */
    function castQuadraticVote(
        uint256 proposalId,
        uint8 support,
        uint256 tokensCost,
        string calldata reason
    ) external returns (uint256) {
        require(
            proposalVotingType[proposalId] == VotingType.Quadratic,
            "MyGovernor: proposal is not quadratic voting type"
        );
        require(
            state(proposalId) == ProposalState.Active,
            "MyGovernor: vote not currently active"
        );

        address voter = msg.sender;
        require(
            !_quadraticVotes[proposalId].hasVoted[voter],
            "MyGovernor: vote already cast"
        );

        // Verify voter has enough balance at the proposal snapshot
        uint256 snapshotBlock = proposalSnapshot(proposalId);
        uint256 voterBalance = token().getPastVotes(voter, snapshotBlock);
        require(
            tokensCost <= voterBalance,
            "MyGovernor: insufficient voting power for quadratic vote"
        );
        require(tokensCost > 0, "MyGovernor: tokensCost must be > 0");

        // Voting power = floor(sqrt(tokensCost))
        uint256 votingPower = _sqrt(tokensCost);
        require(votingPower > 0, "MyGovernor: voting power must be > 0");

        // Record committed tokens and mark as voted
        quadraticTokensCommitted[proposalId][voter] = tokensCost;
        _quadraticVotes[proposalId].hasVoted[voter] = true;

        // Tally votes in quadratic storage
        if (support == uint8(VoteType.Against)) {
            _quadraticVotes[proposalId].againstVotes += votingPower;
        } else if (support == uint8(VoteType.For)) {
            _quadraticVotes[proposalId].forVotes += votingPower;
        } else if (support == uint8(VoteType.Abstain)) {
            _quadraticVotes[proposalId].abstainVotes += votingPower;
        } else {
            revert("MyGovernor: invalid vote type");
        }

        emit QuadraticVoteCast(voter, proposalId, support, votingPower, tokensCost);
        emit VoteCast(voter, proposalId, support, votingPower, reason);

        return votingPower;
    }

    // =========================================================
    // Overrides: route based on VotingType
    // =========================================================

    /**
     * @dev Rejects standard castVote on quadratic proposals.
     * Standard proposals pass through to GovernorCountingSimple.
     */
    function _countVote(
        uint256 proposalId,
        address account,
        uint8 support,
        uint256 totalWeight,
        bytes memory params
    ) internal override(Governor, GovernorCountingSimple) returns (uint256) {
        require(
            proposalVotingType[proposalId] == VotingType.Standard,
            "MyGovernor: use castQuadraticVote for quadratic proposals"
        );
        return super._countVote(proposalId, account, support, totalWeight, params);
    }

    /**
     * @dev Returns whether an account has voted. Routes to quadratic storage when needed.
     */
    function hasVoted(
        uint256 proposalId,
        address account
    ) public view override(IGovernor, GovernorCountingSimple) returns (bool) {
        if (proposalVotingType[proposalId] == VotingType.Quadratic) {
            return _quadraticVotes[proposalId].hasVoted[account];
        }
        return super.hasVoted(proposalId, account);
    }

    /**
     * @dev Returns vote counts. Returns from quadratic storage for Quadratic proposals.
     */
    function proposalVotes(
        uint256 proposalId
    )
        public
        view
        override
        returns (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes)
    {
        if (proposalVotingType[proposalId] == VotingType.Quadratic) {
            QuadraticVoteCount storage qv = _quadraticVotes[proposalId];
            return (qv.againstVotes, qv.forVotes, qv.abstainVotes);
        }
        return super.proposalVotes(proposalId);
    }

    /**
     * @dev Quorum check. Uses quadratic storage for Quadratic proposals.
     */
    function _quorumReached(
        uint256 proposalId
    ) internal view override(Governor, GovernorCountingSimple) returns (bool) {
        (, uint256 forVotes, ) = proposalVotes(proposalId);
        return forVotes > quorum(proposalSnapshot(proposalId));
    }

    /**
     * @dev Vote success check. Uses quadratic storage for Quadratic proposals.
     */
    function _voteSucceeded(
        uint256 proposalId
    ) internal view override(Governor, GovernorCountingSimple) returns (bool) {
        if (proposalVotingType[proposalId] == VotingType.Quadratic) {
            QuadraticVoteCount storage qv = _quadraticVotes[proposalId];
            return qv.forVotes > qv.againstVotes;
        }
        return super._voteSucceeded(proposalId);
    }

    // =========================================================
    // Integer Square Root (Babylonian method)
    // =========================================================

    /**
     * @dev Computes floor(sqrt(x)) using the Babylonian method. Gas-efficient.
     */
    function _sqrt(uint256 x) internal pure returns (uint256) {
        if (x == 0) return 0;
        uint256 z = (x + 1) / 2;
        uint256 y = x;
        while (z < y) {
            y = z;
            z = (x / z + z) / 2;
        }
        return y;
    }

    /**
     * @dev Public sqrt helper (useful for frontend preview calculations).
     */
    function sqrt(uint256 x) external pure returns (uint256) {
        return _sqrt(x);
    }

    // =========================================================
    // Required Overrides (OpenZeppelin boilerplate)
    // =========================================================

    function votingDelay()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.votingDelay();
    }

    function votingPeriod()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.votingPeriod();
    }

    function quorum(uint256 blockNumber)
        public
        view
        override(Governor, GovernorVotesQuorumFraction)
        returns (uint256)
    {
        return super.quorum(blockNumber);
    }

    function state(uint256 proposalId)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (ProposalState)
    {
        return super.state(proposalId);
    }

    function proposalNeedsQueuing(uint256 proposalId)
        public
        view
        override(Governor, GovernorTimelockControl)
        returns (bool)
    {
        return super.proposalNeedsQueuing(proposalId);
    }

    function proposalThreshold()
        public
        view
        override(Governor, GovernorSettings)
        returns (uint256)
    {
        return super.proposalThreshold();
    }

    function _queueOperations(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint48) {
        return super._queueOperations(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _executeOperations(
        uint256 proposalId,
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) {
        super._executeOperations(proposalId, targets, values, calldatas, descriptionHash);
    }

    function _cancel(
        address[] memory targets,
        uint256[] memory values,
        bytes[] memory calldatas,
        bytes32 descriptionHash
    ) internal override(Governor, GovernorTimelockControl) returns (uint256) {
        return super._cancel(targets, values, calldatas, descriptionHash);
    }

    function _executor()
        internal
        view
        override(Governor, GovernorTimelockControl)
        returns (address)
    {
        return super._executor();
    }
}
