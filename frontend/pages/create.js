import { useState } from "react";
import { useRouter } from "next/router";
import Navbar from "../components/Navbar";
import useStore from "../store/useStore";
import { ethers } from "ethers";
import Link from "next/link";

const VOTING_TYPES = [
  {
    id: 0,
    name: "Standard",
    description: "1 token = 1 vote. Simple majority wins.",
    icon: "⚖️",
  },
  {
    id: 1,
    name: "Quadratic",
    description:
      "Voting power = sqrt(tokens committed). Promotes equitable participation.",
    icon: "√",
  },
];

export default function CreateProposal() {
  const router = useRouter();
  const { isConnected, address, votingPower, createProposal, txStatus, clearTxStatus } =
    useStore();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [votingType, setVotingType] = useState(0);
  const [targetAddress, setTargetAddress] = useState("");
  const [callValue, setCallValue] = useState("0");
  const [calldata, setCalldata] = useState("0x");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [successId, setSuccessId] = useState(null);

  const governorAddress = process.env.NEXT_PUBLIC_GOVERNOR_ADDRESS;
  const PROPOSAL_THRESHOLD = ethers.parseEther("1000");
  const hasEnoughTokens =
    BigInt(votingPower || "0") >= PROPOSAL_THRESHOLD;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isConnected) {
      setError("Please connect your wallet first.");
      return;
    }
    if (!hasEnoughTokens) {
      setError("You need at least 1000 GOV tokens to create a proposal.");
      return;
    }
    if (!title.trim()) {
      setError("Proposal title is required.");
      return;
    }

    setError("");
    setIsSubmitting(true);
    clearTxStatus();

    try {
      // Use governor as default target if none specified
      const target = targetAddress
        ? targetAddress
        : governorAddress || ethers.ZeroAddress;

      if (target !== ethers.ZeroAddress && !ethers.isAddress(target)) {
        setError("Invalid target address.");
        setIsSubmitting(false);
        return;
      }

      const description = `${title.trim()}\n\n${body.trim()}`;

      await createProposal({
        targets: [target],
        values: [0],
        calldatas: [calldata || "0x"],
        description,
        votingType,
      });

      setSuccessId(Date.now());
      setTimeout(() => router.push("/"), 2000);
    } catch (err) {
      setError(err.reason || err.message || "Failed to create proposal.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-blue-600">
            Proposals
          </Link>
          <span>/</span>
          <span className="text-slate-700">Create Proposal</span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Create Proposal
          </h1>
          <p className="text-slate-500 text-sm mb-6">
            Submit a new governance proposal for community voting. You need at
            least 1,000 GOV tokens.
          </p>

          {/* Connection notice */}
          {!isConnected && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6 text-sm text-yellow-800">
              ⚠️ Please connect your wallet to create a proposal.
            </div>
          )}

          {/* Token threshold notice */}
          {isConnected && !hasEnoughTokens && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-4 mb-6 text-sm text-red-700">
              ❌ You need at least 1,000 GOV tokens to create a proposal. You
              currently have{" "}
              {ethers.formatEther(BigInt(votingPower || "0"))} GOV.
            </div>
          )}

          {successId && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-4 mb-6 text-sm text-green-700">
              ✅ Proposal created successfully! Redirecting...
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Proposal Title <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Brief, descriptive title for your proposal"
                className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                maxLength={200}
                required
              />
              <p className="text-xs text-slate-400 mt-1">{title.length}/200</p>
            </div>

            {/* Body */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Description
              </label>
              <textarea
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Detailed description of the proposal, rationale, and expected impact..."
                className="w-full border border-slate-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
                rows={6}
              />
            </div>

            {/* Voting Type */}
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-2">
                Voting Mechanism
              </label>
              <div className="grid grid-cols-2 gap-3">
                {VOTING_TYPES.map((type) => (
                  <button
                    key={type.id}
                    type="button"
                    onClick={() => setVotingType(type.id)}
                    className={`p-4 rounded-xl border-2 text-left transition-all ${
                      votingType === type.id
                        ? "border-blue-500 bg-blue-50"
                        : "border-slate-200 hover:border-slate-300 bg-white"
                    }`}
                  >
                    <div className="text-2xl mb-1">{type.icon}</div>
                    <div className="font-semibold text-slate-800 text-sm">
                      {type.name}
                    </div>
                    <div className="text-xs text-slate-500 mt-1">
                      {type.description}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Advanced: Target contract */}
            <details className="group">
              <summary className="cursor-pointer text-sm font-medium text-slate-600 hover:text-blue-600 select-none">
                ▶ Advanced: Execution Parameters (optional)
              </summary>
              <div className="mt-3 space-y-3 pl-4 border-l-2 border-slate-100">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Target Contract Address
                  </label>
                  <input
                    type="text"
                    value={targetAddress}
                    onChange={(e) => setTargetAddress(e.target.value)}
                    placeholder="0x... (leave blank to use Governor)"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Call Data (hex encoded)
                  </label>
                  <input
                    type="text"
                    value={calldata}
                    onChange={(e) => setCalldata(e.target.value)}
                    placeholder="0x"
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </details>

            {/* Error */}
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                {error}
              </div>
            )}

            {/* Submit */}
            <div className="flex gap-3 pt-2">
              <Link
                href="/"
                className="flex-1 text-center py-3 border border-slate-300 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                Cancel
              </Link>
              <button
                type="submit"
                disabled={isSubmitting || !isConnected || !hasEnoughTokens || txStatus === "pending"}
                className="flex-1 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-3 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
              >
                {isSubmitting || txStatus === "pending" ? (
                  <>
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Submitting...
                  </>
                ) : (
                  "Submit Proposal"
                )}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
