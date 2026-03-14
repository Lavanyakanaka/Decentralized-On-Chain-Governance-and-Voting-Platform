import { useState } from "react";
import useStore from "../store/useStore";
import { formatTokenAmount } from "../lib/utils";
import { ethers } from "ethers";

const VOTE_SUPPORT = { Against: 0, For: 1, Abstain: 2 };

export default function VotingPanel({ proposal }) {
  const { isConnected, address, votingPower, castVote, castQuadraticVote, txStatus } =
    useStore();

  const [reason, setReason] = useState("");
  const [quadraticTokens, setQuadraticTokens] = useState("");
  const [isVoting, setIsVoting] = useState(false);
  const [voteError, setVoteError] = useState("");
  const [votedSupport, setVotedSupport] = useState(null);

  const isActive = proposal.state === 1; // ProposalState.Active
  const isQuadratic = proposal.votingType === 1;

  const handleVote = async (support) => {
    if (!isConnected) {
      setVoteError("Please connect your wallet first.");
      return;
    }
    setVoteError("");
    setIsVoting(true);

    try {
      if (isQuadratic) {
        if (!quadraticTokens || isNaN(parseFloat(quadraticTokens))) {
          setVoteError("Please enter the number of tokens to commit.");
          setIsVoting(false);
          return;
        }
        const tokensCost = ethers.parseEther(quadraticTokens);
        await castQuadraticVote(proposal.id, support, tokensCost, reason);
      } else {
        await castVote(proposal.id, support, reason);
      }
      setVotedSupport(support);
    } catch (err) {
      setVoteError(err.reason || err.message || "Transaction failed.");
    } finally {
      setIsVoting(false);
    }
  };

  // Calculate quadratic voting power preview
  const quadraticPreview = (() => {
    if (!isQuadratic || !quadraticTokens || isNaN(parseFloat(quadraticTokens)))
      return null;
    try {
      const tokens = parseFloat(quadraticTokens);
      if (tokens <= 0) return null;
      const votingPowerPreview = Math.floor(Math.sqrt(tokens));
      return votingPowerPreview;
    } catch {
      return null;
    }
  })();

  if (!isActive) {
    return (
      <div className="bg-slate-50 border border-slate-200 rounded-xl p-6 text-center">
        <p className="text-slate-500 text-sm">
          Voting is not currently active for this proposal.
        </p>
      </div>
    );
  }

  if (votedSupport !== null) {
    const supportName =
      votedSupport === 0 ? "Against" : votedSupport === 1 ? "For" : "Abstain";
    const colorClass =
      votedSupport === 1
        ? "bg-green-50 border-green-200 text-green-800"
        : votedSupport === 0
        ? "bg-red-50 border-red-200 text-red-800"
        : "bg-slate-50 border-slate-200 text-slate-800";

    return (
      <div className={`border rounded-xl p-6 text-center ${colorClass}`}>
        <div className="text-3xl mb-2">
          {votedSupport === 1 ? "✅" : votedSupport === 0 ? "❌" : "⚪"}
        </div>
        <p className="font-semibold text-lg">Vote Cast: {supportName}</p>
        <p className="text-sm mt-1 opacity-75">Your vote has been recorded on-chain.</p>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6">
      <h3 className="font-semibold text-slate-800 text-lg mb-4">
        Cast Your Vote
        {isQuadratic && (
          <span className="ml-2 text-xs font-medium bg-purple-100 text-purple-700 px-2 py-1 rounded-full">
            Quadratic
          </span>
        )}
      </h3>

      {!isConnected && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4 text-sm text-yellow-800">
          ⚠️ Connect your wallet to vote.
        </div>
      )}

      {isConnected && (
        <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 mb-4 text-sm">
          <p className="text-slate-600">
            Your voting power:{" "}
            <span className="font-semibold text-blue-700">
              {formatTokenAmount(votingPower)} GOV
            </span>
          </p>
        </div>
      )}

      {/* Quadratic token input */}
      {isQuadratic && (
        <div className="mb-4">
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Tokens to Commit
          </label>
          <input
            type="number"
            placeholder="e.g. 100 (gives sqrt(100) = 10 votes)"
            value={quadraticTokens}
            onChange={(e) => setQuadraticTokens(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            min="0"
          />
          {quadraticPreview !== null && (
            <p className="text-xs text-purple-600 mt-1">
              ✨ {quadraticTokens} tokens → {quadraticPreview} votes of weight
            </p>
          )}
        </div>
      )}

      {/* Reason input */}
      <div className="mb-4">
        <label className="block text-sm font-medium text-slate-700 mb-1">
          Reason (optional)
        </label>
        <textarea
          placeholder="Explain your vote..."
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
          rows={3}
        />
      </div>

      {voteError && (
        <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 mb-4 text-sm">
          {voteError}
        </div>
      )}

      {/* Vote buttons */}
      <div className="grid grid-cols-3 gap-3">
        <button
          data-testid="vote-for-button"
          onClick={() => handleVote(VOTE_SUPPORT.For)}
          disabled={isVoting || !isConnected}
          className="flex flex-col items-center justify-center py-3 px-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-300 text-white rounded-lg font-semibold text-sm transition-colors"
        >
          {isVoting ? (
            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <>
              <span className="text-lg">✓</span>
              <span>For</span>
            </>
          )}
        </button>

        <button
          data-testid="vote-against-button"
          onClick={() => handleVote(VOTE_SUPPORT.Against)}
          disabled={isVoting || !isConnected}
          className="flex flex-col items-center justify-center py-3 px-2 bg-red-600 hover:bg-red-700 disabled:bg-red-300 text-white rounded-lg font-semibold text-sm transition-colors"
        >
          {isVoting ? (
            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <>
              <span className="text-lg">✗</span>
              <span>Against</span>
            </>
          )}
        </button>

        <button
          data-testid="vote-abstain-button"
          onClick={() => handleVote(VOTE_SUPPORT.Abstain)}
          disabled={isVoting || !isConnected}
          className="flex flex-col items-center justify-center py-3 px-2 bg-slate-500 hover:bg-slate-600 disabled:bg-slate-300 text-white rounded-lg font-semibold text-sm transition-colors"
        >
          {isVoting ? (
            <svg className="animate-spin h-5 w-5" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
            </svg>
          ) : (
            <>
              <span className="text-lg">–</span>
              <span>Abstain</span>
            </>
          )}
        </button>
      </div>

      {txStatus === "pending" && (
        <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-700 flex items-center gap-2">
          <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
          </svg>
          Transaction pending...
        </div>
      )}
    </div>
  );
}
