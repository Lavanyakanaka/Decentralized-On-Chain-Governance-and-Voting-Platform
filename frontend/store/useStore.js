import { create } from "zustand";
import { ethers } from "ethers";
import {
  getGovernanceTokenContract,
  getGovernorContract,
  getProvider,
  formatAddress,
} from "../lib/utils";

const useStore = create((set, get) => ({
  // -------------------------------------------------------
  // Wallet State
  // -------------------------------------------------------
  isConnected: false,
  isConnecting: false,
  address: null,
  chainId: null,
  provider: null,
  signer: null,
  error: null,

  // -------------------------------------------------------
  // User Token State
  // -------------------------------------------------------
  tokenBalance: "0",
  votingPower: "0",
  delegatedTo: null,

  // -------------------------------------------------------
  // Proposals State
  // -------------------------------------------------------
  proposals: [],
  isLoadingProposals: false,
  proposalsError: null,

  // -------------------------------------------------------
  // Transaction State
  // -------------------------------------------------------
  pendingTx: null,
  txStatus: null, // null | "pending" | "success" | "error"
  txHash: null,

  // -------------------------------------------------------
  // Connect Wallet
  // -------------------------------------------------------
  connectWallet: async () => {
    set({ isConnecting: true, error: null });
    try {
      if (typeof window === "undefined" || !window.ethereum) {
        throw new Error("No browser wallet detected. Please install MetaMask.");
      }

      const accounts = await window.ethereum.request({
        method: "eth_requestAccounts",
      });

      if (!accounts || accounts.length === 0) {
        throw new Error("No accounts found. Please unlock your wallet.");
      }

      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const network = await provider.getNetwork();
      const address = accounts[0];

      set({
        isConnected: true,
        isConnecting: false,
        address,
        chainId: Number(network.chainId),
        provider,
        signer,
      });

      // Load user token data
      await get().loadUserTokenData(address, provider, signer);

      // Setup event listeners
      window.ethereum.on("accountsChanged", (newAccounts) => {
        if (newAccounts.length === 0) {
          get().disconnectWallet();
        } else {
          set({ address: newAccounts[0] });
          get().loadUserTokenData(newAccounts[0], provider, signer);
        }
      });

      window.ethereum.on("chainChanged", () => {
        window.location.reload();
      });
    } catch (err) {
      set({
        isConnecting: false,
        error: err.message || "Failed to connect wallet",
      });
    }
  },

  // -------------------------------------------------------
  // Disconnect Wallet
  // -------------------------------------------------------
  disconnectWallet: () => {
    set({
      isConnected: false,
      address: null,
      chainId: null,
      provider: null,
      signer: null,
      tokenBalance: "0",
      votingPower: "0",
      delegatedTo: null,
    });
  },

  // -------------------------------------------------------
  // Load User Token Data
  // -------------------------------------------------------
  loadUserTokenData: async (address, provider, signer) => {
    try {
      const token = getGovernanceTokenContract(signer || provider);
      const [balance, votes, delegatee] = await Promise.all([
        token.balanceOf(address),
        token.getVotes(address),
        token.delegates(address),
      ]);

      set({
        tokenBalance: balance.toString(),
        votingPower: votes.toString(),
        delegatedTo: delegatee,
      });
    } catch (err) {
      console.error("Failed to load token data:", err);
    }
  },

  // -------------------------------------------------------
  // Load All Proposals
  // -------------------------------------------------------
  loadProposals: async () => {
    set({ isLoadingProposals: true, proposalsError: null });
    try {
      const { provider, signer } = get();
      const signerOrProvider = signer || getProvider();
      const governor = getGovernorContract(signerOrProvider);
      const filter = governor.filters.ProposalCreated();
      const events = await governor.queryFilter(filter, 0, "latest");

      const proposals = await Promise.all(
        events.map(async (event) => {
          try {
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

            const [stateNum, votes, votingType] = await Promise.all([
              governor.state(proposalId),
              governor.proposalVotes(proposalId),
              governor.proposalVotingType(proposalId),
            ]);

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
              state: Number(stateNum),
              stateName: getStateName(Number(stateNum)),
              votes: {
                against: votes.againstVotes.toString(),
                for: votes.forVotes.toString(),
                abstain: votes.abstainVotes.toString(),
              },
              votingType: Number(votingType),
              blockNumber: event.blockNumber,
            };
          } catch (e) {
            console.error("Error processing proposal:", e);
            return null;
          }
        })
      );

      set({
        proposals: proposals.filter(Boolean).reverse(),
        isLoadingProposals: false,
      });
    } catch (err) {
      console.error("Failed to load proposals:", err);
      set({
        isLoadingProposals: false,
        proposalsError: err.message,
      });
    }
  },

  // -------------------------------------------------------
  // Create Proposal
  // -------------------------------------------------------
  createProposal: async ({ targets, values, calldatas, description, votingType }) => {
    set({ txStatus: "pending", txHash: null });
    try {
      const { signer } = get();
      if (!signer) throw new Error("Wallet not connected");

      const governor = getGovernorContract(signer);
      const tx = await governor.proposeWithType(
        targets,
        values,
        calldatas,
        description,
        votingType
      );
      set({ txHash: tx.hash });
      await tx.wait();
      set({ txStatus: "success" });

      // Reload proposals
      await get().loadProposals();
    } catch (err) {
      set({ txStatus: "error", error: err.message });
      throw err;
    }
  },

  // -------------------------------------------------------
  // Cast Vote (standard)
  // -------------------------------------------------------
  castVote: async (proposalId, support, reason = "") => {
    set({ txStatus: "pending", txHash: null });
    try {
      const { signer } = get();
      if (!signer) throw new Error("Wallet not connected");

      const governor = getGovernorContract(signer);
      const tx = await governor.castVoteWithReason(proposalId, support, reason);
      set({ txHash: tx.hash });
      await tx.wait();
      set({ txStatus: "success" });

      // Reload proposals
      await get().loadProposals();
    } catch (err) {
      set({ txStatus: "error", error: err.message });
      throw err;
    }
  },

  // -------------------------------------------------------
  // Cast Quadratic Vote
  // -------------------------------------------------------
  castQuadraticVote: async (proposalId, support, tokensCost, reason = "") => {
    set({ txStatus: "pending", txHash: null });
    try {
      const { signer } = get();
      if (!signer) throw new Error("Wallet not connected");

      const governor = getGovernorContract(signer);
      const tx = await governor.castQuadraticVote(proposalId, support, tokensCost, reason);
      set({ txHash: tx.hash });
      await tx.wait();
      set({ txStatus: "success" });

      await get().loadProposals();
    } catch (err) {
      set({ txStatus: "error", error: err.message });
      throw err;
    }
  },

  // -------------------------------------------------------
  // Delegate Voting Power
  // -------------------------------------------------------
  delegateVotes: async (delegatee) => {
    set({ txStatus: "pending", txHash: null });
    try {
      const { signer, address } = get();
      if (!signer) throw new Error("Wallet not connected");

      const token = getGovernanceTokenContract(signer);
      const tx = await token.delegate(delegatee);
      set({ txHash: tx.hash });
      await tx.wait();
      set({ txStatus: "success", delegatedTo: delegatee });

      await get().loadUserTokenData(address, null, signer);
    } catch (err) {
      set({ txStatus: "error", error: err.message });
      throw err;
    }
  },

  // -------------------------------------------------------
  // Clear TX status
  // -------------------------------------------------------
  clearTxStatus: () => set({ txStatus: null, txHash: null, error: null }),
}));

// Helper
function getStateName(stateNum) {
  const states = [
    "Pending", "Active", "Canceled", "Defeated",
    "Succeeded", "Queued", "Expired", "Executed",
  ];
  return states[stateNum] || "Unknown";
}

export default useStore;
