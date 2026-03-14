import { useState, useEffect } from "react";
import Navbar from "../components/Navbar";
import useStore from "../store/useStore";
import { formatAddress, formatTokenAmount } from "../lib/utils";
import { ethers } from "ethers";
import Link from "next/link";

export default function DelegatePage() {
  const {
    isConnected,
    address,
    tokenBalance,
    votingPower,
    delegatedTo,
    delegateVotes,
    txStatus,
    txHash,
    clearTxStatus,
    loadUserTokenData,
    signer,
  } = useStore();

  const [delegateeInput, setDelegateeInput] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  // Auto-fill current delegatee
  useEffect(() => {
    if (delegatedTo && delegatedTo !== ethers.ZeroAddress) {
      setDelegateeInput(delegatedTo);
    }
  }, [delegatedTo]);

  const handleDelegate = async (e) => {
    e.preventDefault();
    if (!isConnected) {
      setError("Please connect your wallet first.");
      return;
    }
    if (!ethers.isAddress(delegateeInput)) {
      setError("Please enter a valid Ethereum address.");
      return;
    }

    setError("");
    setSuccess(false);
    setIsSubmitting(true);
    clearTxStatus();

    try {
      await delegateVotes(delegateeInput);
      setSuccess(true);
      if (signer) {
        await loadUserTokenData(address, null, signer);
      }
    } catch (err) {
      setError(err.reason || err.message || "Failed to delegate votes.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelfDelegate = () => {
    if (address) setDelegateeInput(address);
  };

  const isSelfDelegated =
    delegatedTo &&
    address &&
    delegatedTo.toLowerCase() === address.toLowerCase();

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-blue-600">
            Proposals
          </Link>
          <span>/</span>
          <span className="text-slate-700">Delegate Voting Power</span>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-8">
          <h1 className="text-2xl font-bold text-slate-900 mb-2">
            Delegate Voting Power
          </h1>
          <p className="text-slate-500 text-sm mb-6">
            Delegate your voting power to yourself or another address. You must
            delegate to be able to vote.
          </p>

          {!isConnected ? (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-yellow-800 text-sm">
              ⚠️ Please connect your wallet to delegate your votes.
            </div>
          ) : (
            <>
              {/* Current status */}
              <div className="grid grid-cols-2 gap-4 mb-6">
                <div className="bg-slate-50 rounded-lg p-4">
                  <p className="text-xs text-slate-500 mb-1">Token Balance</p>
                  <p className="font-bold text-slate-800">
                    {formatTokenAmount(tokenBalance)} GOV
                  </p>
                </div>
                <div className="bg-blue-50 rounded-lg p-4">
                  <p className="text-xs text-slate-500 mb-1">Voting Power</p>
                  <p className="font-bold text-blue-800">
                    {formatTokenAmount(votingPower)} GOV
                  </p>
                </div>
                {delegatedTo && delegatedTo !== ethers.ZeroAddress && (
                  <div className="col-span-2 bg-green-50 rounded-lg p-4">
                    <p className="text-xs text-slate-500 mb-1">
                      Currently Delegated To
                    </p>
                    <p className="font-mono text-sm text-green-800 break-all">
                      {isSelfDelegated ? `${delegatedTo} (Self)` : delegatedTo}
                    </p>
                  </div>
                )}
              </div>

              {/* Delegate form */}
              <form onSubmit={handleDelegate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Delegatee Address
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={delegateeInput}
                      onChange={(e) => setDelegateeInput(e.target.value)}
                      placeholder="0x..."
                      className="flex-1 border border-slate-300 rounded-lg px-3 py-2.5 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <button
                      type="button"
                      onClick={handleSelfDelegate}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2.5 rounded-lg text-sm font-medium whitespace-nowrap"
                    >
                      Use Mine
                    </button>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Delegate to yourself to use your own tokens for voting.
                  </p>
                </div>

                {error && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                    {error}
                  </div>
                )}

                {success && (
                  <div className="bg-green-50 border border-green-200 text-green-700 rounded-lg p-3 text-sm">
                    ✅ Voting power successfully delegated!
                    {txHash && (
                      <span className="ml-1 font-mono text-xs">
                        Tx: {txHash.slice(0, 10)}...
                      </span>
                    )}
                  </div>
                )}

                {txStatus === "pending" && (
                  <div className="bg-blue-50 border border-blue-200 text-blue-700 rounded-lg p-3 text-sm flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                    </svg>
                    Transaction in progress...
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting || txStatus === "pending" || !delegateeInput}
                  className="w-full bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white font-semibold py-3 rounded-lg text-sm transition-colors flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Delegating...
                    </>
                  ) : (
                    "Delegate Votes"
                  )}
                </button>
              </form>
            </>
          )}
        </div>

        {/* Explainer */}
        <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-6">
          <h3 className="font-semibold text-blue-900 mb-2">
            Why delegate?
          </h3>
          <ul className="text-sm text-blue-800 space-y-2">
            <li>
              🔐 Token balances don't automatically grant voting power — you
              must delegate first.
            </li>
            <li>
              👤 You can delegate to yourself to vote directly with your tokens.
            </li>
            <li>
              🤝 You can delegate to a trusted representative to vote on your
              behalf.
            </li>
            <li>
              📷 Voting power is snapshotted at each proposal's creation block.
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
