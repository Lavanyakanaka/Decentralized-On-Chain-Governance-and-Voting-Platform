import { useEffect, useState } from "react";
import { useRouter } from "next/router";
import Link from "next/link";
import Navbar from "../../components/Navbar";
import VotingPanel from "../../components/VotingPanel";
import VoteChart from "../../components/VoteChart";
import useStore from "../../store/useStore";
import { formatAddress, formatTokenAmount, getProvider } from "../../lib/utils";
import { PROPOSAL_STATE_COLORS, GOVERNOR_ABI } from "../../lib/contracts";
import { ethers } from "ethers";

function StateBadge({ stateName }) {
  const colorClass =
    PROPOSAL_STATE_COLORS[stateName] || "bg-gray-100 text-gray-800 border-gray-200";
  return (
    <span
      className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border ${colorClass}`}
    >
      {stateName}
    </span>
  );
}

export default function ProposalDetail() {
  const router = useRouter();
  const { id } = router.query;
  const { proposals, loadProposals, isConnected, address, signer } = useStore();

  const [proposal, setProposal] = useState(null);
  const [quorum, setQuorum] = useState(null);
  const [hasVoted, setHasVoted] = useState(false);
  const [currentBlock, setCurrentBlock] = useState(0);

  useEffect(() => {
    if (!id) return;
    loadProposals();
  }, [id]);

  useEffect(() => {
    if (!id || proposals.length === 0) return;
    const found = proposals.find((p) => p.id === id);
    setProposal(found || null);
  }, [id, proposals]);

  useEffect(() => {
    if (!proposal) return;

    async function loadExtra() {
      try {
        const provider = signer?.provider || getProvider();
        const block = await provider.getBlockNumber();
        setCurrentBlock(block);

        const governorAddress = process.env.NEXT_PUBLIC_GOVERNOR_ADDRESS;
        if (!governorAddress) return;

        const governor = new ethers.Contract(governorAddress, GOVERNOR_ABI, provider);
        const qorum = await governor.quorum(Number(proposal.voteStart) - 1);
        setQuorum(qorum.toString());

        if (isConnected && address) {
          const voted = await governor.hasVoted(proposal.id, address);
          setHasVoted(voted);
        }
      } catch (err) {
        console.error("Error loading extra proposal data:", err);
      }
    }

    loadExtra();
  }, [proposal, isConnected, address, signer]);

  if (!proposal) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-12 text-center">
          {proposals.length === 0 ? (
            <div className="flex items-center justify-center">
              <svg className="animate-spin h-8 w-8 text-blue-600" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
            </div>
          ) : (
            <p className="text-slate-500">Proposal not found</p>
          )}
        </div>
      </div>
    );
  }

  const isActive = proposal.state === 1;
  const blocksRemaining =
    isActive ? Math.max(0, Number(proposal.voteEnd) - currentBlock) : 0;

  const quorumMet = quorum
    ? BigInt(proposal.votes.for) >= BigInt(quorum)
    : false;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-blue-600">
            Proposals
          </Link>
          <span>/</span>
          <span className="text-slate-700 truncate max-w-xs">
            {proposal.title}
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: Main content */}
          <div className="lg:col-span-2 space-y-6">
            {/* Header */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <div className="flex flex-wrap items-start gap-3 mb-3">
                <StateBadge stateName={proposal.stateName} />
                {proposal.votingType === 1 && (
                  <span className="inline-flex px-3 py-1 rounded-full text-sm font-medium bg-purple-100 text-purple-700 border border-purple-200">
                    Quadratic Voting
                  </span>
                )}
              </div>
              <h1 className="text-2xl font-bold text-slate-900 mb-3">
                {proposal.title}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-sm text-slate-500">
                <span>
                  Proposed by{" "}
                  <span className="font-mono text-slate-700">
                    {formatAddress(proposal.proposer)}
                  </span>
                </span>
                <span>Block #{proposal.voteStart} → #{proposal.voteEnd}</span>
              </div>
            </div>

            {/* Description */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-800 mb-3">
                Description
              </h2>
              <div className="prose max-w-none text-slate-600 text-sm whitespace-pre-wrap">
                {proposal.description}
              </div>
            </div>

            {/* Voting panel (only for active proposals) */}
            {isActive && !hasVoted && (
              <VotingPanel proposal={proposal} />
            )}

            {isActive && hasVoted && (
              <div className="bg-green-50 border border-green-200 rounded-xl p-6 text-center">
                <p className="text-green-700 font-medium">
                  ✅ You have already cast your vote on this proposal.
                </p>
              </div>
            )}
          </div>

          {/* Right Column: Sidebar */}
          <div className="space-y-6">
            {/* Vote Results */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-800 mb-4">
                Vote Results
              </h2>
              <VoteChart votes={proposal.votes} />
            </div>

            {/* Proposal Info */}
            <div className="bg-white rounded-xl border border-slate-200 p-6">
              <h2 className="text-lg font-semibold text-slate-800 mb-4">
                Details
              </h2>
              <div className="space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-500">Status</span>
                  <StateBadge stateName={proposal.stateName} />
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Voting Type</span>
                  <span className="font-medium">
                    {proposal.votingType === 0 ? "Standard" : "Quadratic"}
                  </span>
                </div>
                {isActive && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Blocks Remaining</span>
                    <span className="font-medium text-green-700">
                      {blocksRemaining.toLocaleString()}
                    </span>
                  </div>
                )}
                {quorum && (
                  <div className="flex justify-between">
                    <span className="text-slate-500">Quorum Required</span>
                    <span className={`font-medium ${quorumMet ? "text-green-700" : "text-red-600"}`}>
                      {formatTokenAmount(quorum)} GOV {quorumMet ? "✓" : "✗"}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-slate-500">For Votes</span>
                  <span className="font-medium text-emerald-700">
                    {formatTokenAmount(proposal.votes.for)} GOV
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Against Votes</span>
                  <span className="font-medium text-red-600">
                    {formatTokenAmount(proposal.votes.against)} GOV
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Abstain Votes</span>
                  <span className="font-medium text-slate-700">
                    {formatTokenAmount(proposal.votes.abstain)} GOV
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-100">
                  <p className="text-slate-500 text-xs mb-1">Proposal ID</p>
                  <p className="font-mono text-xs text-slate-600 break-all">
                    {proposal.id}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
