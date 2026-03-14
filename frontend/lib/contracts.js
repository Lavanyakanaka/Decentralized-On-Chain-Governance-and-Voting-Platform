// Contract ABIs - for use in the frontend
// These are the minimal ABIs needed for governance interactions

export const GOVERNANCE_TOKEN_ABI = [
  // ERC20 base
  "function name() view returns (string)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function totalSupply() view returns (uint256)",
  "function balanceOf(address account) view returns (uint256)",
  "function transfer(address to, uint256 amount) returns (bool)",
  "function allowance(address owner, address spender) view returns (uint256)",
  "function approve(address spender, uint256 amount) returns (bool)",
  // ERC20Votes
  "function getVotes(address account) view returns (uint256)",
  "function getPastVotes(address account, uint256 blockNumber) view returns (uint256)",
  "function getPastTotalSupply(uint256 blockNumber) view returns (uint256)",
  "function delegates(address account) view returns (address)",
  "function delegate(address delegatee)",
  "function delegateBySig(address delegatee, uint256 nonce, uint256 expiry, uint8 v, bytes32 r, bytes32 s)",
  // Events
  "event Transfer(address indexed from, address indexed to, uint256 value)",
  "event DelegateChanged(address indexed delegator, address indexed fromDelegate, address indexed toDelegate)",
  "event DelegateVotesChanged(address indexed delegate, uint256 previousBalance, uint256 newBalance)",
];

export const GOVERNOR_ABI = [
  // Proposal management
  "function name() view returns (string)",
  "function version() view returns (string)",
  "function hashProposal(address[] targets, uint256[] values, bytes[] calldatas, bytes32 descriptionHash) pure returns (uint256)",
  "function state(uint256 proposalId) view returns (uint8)",
  "function proposalSnapshot(uint256 proposalId) view returns (uint256)",
  "function proposalDeadline(uint256 proposalId) view returns (uint256)",
  "function proposalEta(uint256 proposalId) view returns (uint256)",
  "function proposalProposer(uint256 proposalId) view returns (address)",
  "function proposalThreshold() view returns (uint256)",
  "function votingDelay() view returns (uint256)",
  "function votingPeriod() view returns (uint256)",
  "function quorum(uint256 blockNumber) view returns (uint256)",
  // Voting
  "function proposalVotes(uint256 proposalId) view returns (uint256 againstVotes, uint256 forVotes, uint256 abstainVotes)",
  "function hasVoted(uint256 proposalId, address account) view returns (bool)",
  "function getVotes(address account, uint256 blockNumber) view returns (uint256)",
  // Actions
  "function propose(address[] targets, uint256[] values, bytes[] calldatas, string description) returns (uint256)",
  "function proposeWithType(address[] targets, uint256[] values, bytes[] calldatas, string description, uint8 votingType) returns (uint256)",
  "function castVote(uint256 proposalId, uint8 support) returns (uint256)",
  "function castVoteWithReason(uint256 proposalId, uint8 support, string reason) returns (uint256)",
  "function castQuadraticVote(uint256 proposalId, uint8 support, uint256 tokensCost, string reason) returns (uint256)",
  "function queue(address[] targets, uint256[] values, bytes[] calldatas, bytes32 descriptionHash) returns (uint256)",
  "function execute(address[] targets, uint256[] values, bytes[] calldatas, bytes32 descriptionHash) returns (uint256)",
  "function cancel(address[] targets, uint256[] values, bytes[] calldatas, bytes32 descriptionHash) returns (uint256)",
  // Quadratic helpers
  "function sqrt(uint256 x) pure returns (uint256)",
  "function proposalVotingType(uint256 proposalId) view returns (uint8)",
  "function quadraticTokensCommitted(uint256 proposalId, address voter) view returns (uint256)",
  // Events
  "event ProposalCreated(uint256 proposalId, address proposer, address[] targets, uint256[] values, string[] signatures, bytes[] calldatas, uint256 voteStart, uint256 voteEnd, string description)",
  "event VoteCast(address indexed voter, uint256 proposalId, uint8 support, uint256 weight, string reason)",
  "event ProposalExecuted(uint256 proposalId)",
  "event ProposalQueued(uint256 proposalId, uint256 etaSeconds)",
  "event ProposalCanceled(uint256 proposalId)",
  "event ProposalCreatedWithType(uint256 indexed proposalId, uint8 votingType)",
  "event QuadraticVoteCast(address indexed voter, uint256 indexed proposalId, uint8 support, uint256 votesApplied, uint256 tokensCost)",
];

// Proposal state names
export const PROPOSAL_STATES = [
  "Pending",
  "Active",
  "Canceled",
  "Defeated",
  "Succeeded",
  "Queued",
  "Expired",
  "Executed",
];

export const PROPOSAL_STATE_COLORS = {
  Pending: "bg-yellow-100 text-yellow-800 border-yellow-200",
  Active: "bg-green-100 text-green-800 border-green-200",
  Canceled: "bg-gray-100 text-gray-800 border-gray-200",
  Defeated: "bg-red-100 text-red-800 border-red-200",
  Succeeded: "bg-blue-100 text-blue-800 border-blue-200",
  Queued: "bg-purple-100 text-purple-800 border-purple-200",
  Expired: "bg-orange-100 text-orange-800 border-orange-200",
  Executed: "bg-emerald-100 text-emerald-800 border-emerald-200",
};

export const VOTING_TYPES = {
  Standard: 0,
  Quadratic: 1,
};

export const VOTE_SUPPORT = {
  Against: 0,
  For: 1,
  Abstain: 2,
};
