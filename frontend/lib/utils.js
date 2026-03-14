import { ethers } from "ethers";
import { GOVERNANCE_TOKEN_ABI, GOVERNOR_ABI, PROPOSAL_STATES } from "./contracts";

/**
 * Get a provider (read-only) from the configured RPC URL.
 */
export function getProvider() {
  const rpcUrl =
    process.env.NEXT_PUBLIC_RPC_URL || "http://localhost:8545";
  return new ethers.JsonRpcProvider(rpcUrl);
}

/**
 * Get a signer from the browser wallet (MetaMask, etc.)
 */
export async function getSigner() {
  if (typeof window === "undefined" || !window.ethereum) {
    throw new Error("No browser wallet found");
  }
  const provider = new ethers.BrowserProvider(window.ethereum);
  return provider.getSigner();
}

/**
 * Get an instance of the GovernanceToken contract.
 */
export function getGovernanceTokenContract(signerOrProvider) {
  const address =
    process.env.NEXT_PUBLIC_GOVERNANCE_TOKEN_ADDRESS ||
    "0x5FbDB2315678afecb367f032d93F642f64180aa3";
  if (!address) throw new Error("NEXT_PUBLIC_GOVERNANCE_TOKEN_ADDRESS not set");
  return new ethers.Contract(address, GOVERNANCE_TOKEN_ABI, signerOrProvider);
}

/**
 * Get an instance of the MyGovernor contract.
 */
export function getGovernorContract(signerOrProvider) {
  const address =
    process.env.NEXT_PUBLIC_GOVERNOR_ADDRESS ||
    "0xCf7Ed3AccA5a467e9e704C703E8D87F634fB0Fc9";
  if (!address) throw new Error("NEXT_PUBLIC_GOVERNOR_ADDRESS not set");
  return new ethers.Contract(address, GOVERNOR_ABI, signerOrProvider);
}

/**
 * Format an address to short form (0x1234...abcd).
 */
export function formatAddress(address) {
  if (!address) return "";
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

/**
 * Format token amount from wei to human-readable.
 */
export function formatTokenAmount(amount, decimals = 18) {
  if (!amount) return "0";
  return parseFloat(ethers.formatUnits(amount, decimals)).toLocaleString(
    "en-US",
    { maximumFractionDigits: 2 }
  );
}

/**
 * Get the readable proposal state name.
 */
export function getProposalStateName(stateNum) {
  return PROPOSAL_STATES[stateNum] || "Unknown";
}

/**
 * Fetch all proposals from the Governor contract by querying ProposalCreated events.
 */
export async function fetchAllProposals(provider) {
  const governor = getGovernorContract(provider);
  const filter = governor.filters.ProposalCreated();

  const events = await governor.queryFilter(filter, 0, "latest");

  const proposals = await Promise.all(
    events.map(async (event) => {
      const {
        proposalId,
        proposer,
        targets,
        values,
        calldatas,
        voteStart,
        voteEnd,
        description,
      } = event.args;

      const stateNum = await governor.state(proposalId);
      const votes = await governor.proposalVotes(proposalId);
      const votingType = await governor.proposalVotingType(proposalId);

      // Parse title from description (first line)
      const title = description.split("\n")[0] || description;

      return {
        id: proposalId.toString(),
        proposer,
        targets,
        values: values.map((v) => v.toString()),
        calldatas,
        voteStart: voteStart.toString(),
        voteEnd: voteEnd.toString(),
        description,
        title,
        state: stateNum,
        stateName: getProposalStateName(stateNum),
        votes: {
          against: votes.againstVotes.toString(),
          for: votes.forVotes.toString(),
          abstain: votes.abstainVotes.toString(),
        },
        votingType: Number(votingType),
        blockNumber: event.blockNumber,
      };
    })
  );

  return proposals.reverse(); // Most recent first
}

/**
 * Compute percentage of votes.
 */
export function computeVotePercentages(votes) {
  const forVotes = BigInt(votes.for || "0");
  const againstVotes = BigInt(votes.against || "0");
  const abstainVotes = BigInt(votes.abstain || "0");
  const total = forVotes + againstVotes + abstainVotes;

  if (total === 0n) return { for: 0, against: 0, abstain: 0 };

  return {
    for: Number((forVotes * 10000n) / total) / 100,
    against: Number((againstVotes * 10000n) / total) / 100,
    abstain: Number((abstainVotes * 10000n) / total) / 100,
  };
}

/**
 * Returns remaining blocks until a timestamp (as a rough time estimate).
 */
export function blocksToTime(blocks, secondsPerBlock = 12) {
  const seconds = Number(blocks) * secondsPerBlock;
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}
