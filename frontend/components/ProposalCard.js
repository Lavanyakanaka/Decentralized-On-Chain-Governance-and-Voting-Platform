import Link from "next/link";
import { PROPOSAL_STATE_COLORS } from "../lib/contracts";
import { formatTokenAmount, formatAddress } from "../lib/utils";
import { ethers } from "ethers";

// State badge component
function StateBadge({ stateName }) {
  const colorClass =
    PROPOSAL_STATE_COLORS[stateName] || "bg-gray-100 text-gray-800 border-gray-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${colorClass}`}
    >
      {stateName}
    </span>
  );
}

// Vote bar component
function VoteBar({ forVotes, againstVotes, abstainVotes }) {
  const forBig = BigInt(forVotes || "0");
  const againstBig = BigInt(againstVotes || "0");
  const abstainBig = BigInt(abstainVotes || "0");
  const total = forBig + againstBig + abstainBig;

  if (total === 0n) {
    return (
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
        <div className="h-full w-full bg-slate-200 rounded-full" />
      </div>
    );
  }

  const forPct = Number((forBig * 10000n) / total) / 100;
  const againstPct = Number((againstBig * 10000n) / total) / 100;

  return (
    <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
      <div
        className="h-full bg-emerald-500 transition-all duration-500"
        style={{ width: `${forPct}%` }}
      />
      <div
        className="h-full bg-red-500 transition-all duration-500"
        style={{ width: `${againstPct}%` }}
      />
      <div className="h-full bg-slate-300 flex-1" />
    </div>
  );
}

export default function ProposalCard({ proposal }) {
  const {
    id,
    title,
    stateName,
    votes,
    votingType,
    proposer,
    voteEnd,
  } = proposal;

  const isQuadratic = votingType === 1;

  return (
    <Link href={`/proposals/${id}`}>
      <div
        data-testid="proposal-list-item"
        className="bg-white rounded-xl border border-slate-200 p-5 hover:shadow-md hover:border-blue-200 transition-all duration-200 cursor-pointer"
      >
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <StateBadge stateName={stateName} />
              {isQuadratic && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-700 border border-purple-200">
                  Quadratic
                </span>
              )}
            </div>
            <h3 className="font-semibold text-slate-800 text-base truncate">
              {title}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              by {formatAddress(proposer)}
            </p>
          </div>
        </div>

        {/* Vote counts */}
        <div className="mb-3">
          <VoteBar
            forVotes={votes.for}
            againstVotes={votes.against}
            abstainVotes={votes.abstain}
          />
          <div className="flex justify-between mt-2 text-xs text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />
              For: {formatTokenAmount(votes.for)} GOV
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500 inline-block" />
              Against: {formatTokenAmount(votes.against)} GOV
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-slate-300 inline-block" />
              Abstain: {formatTokenAmount(votes.abstain)} GOV
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Proposal #{id.slice(0, 8)}...</span>
          <span>Ends block {voteEnd}</span>
        </div>
      </div>
    </Link>
  );
}
