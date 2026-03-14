import { useEffect, useState } from "react";
import Link from "next/link";
import Navbar from "../components/Navbar";
import ProposalCard from "../components/ProposalCard";
import useStore from "../store/useStore";

const FILTER_OPTIONS = ["All", "Active", "Pending", "Succeeded", "Defeated", "Executed"];

export default function Home() {
  const { proposals, isLoadingProposals, proposalsError, loadProposals, isConnected } =
    useStore();
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");

  useEffect(() => {
    loadProposals();

    // Auto-refresh every 15 seconds
    const interval = setInterval(loadProposals, 15000);
    return () => clearInterval(interval);
  }, []);

  const filteredProposals = proposals.filter((p) => {
    const matchesFilter = filter === "All" || p.stateName === filter;
    const matchesSearch =
      search === "" ||
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.description.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  // Stats
  const stats = {
    total: proposals.length,
    active: proposals.filter((p) => p.stateName === "Active").length,
    succeeded: proposals.filter((p) => p.stateName === "Succeeded").length,
    executed: proposals.filter((p) => p.stateName === "Executed").length,
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Governance</h1>
            <p className="text-slate-500 mt-1">
              Community proposals and on-chain voting
            </p>
          </div>
          <Link
            href="/create"
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold px-5 py-2.5 rounded-lg transition-colors self-start md:self-auto"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            New Proposal
          </Link>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Proposals", value: stats.total, color: "text-slate-800" },
            { label: "Active", value: stats.active, color: "text-green-600" },
            { label: "Succeeded", value: stats.succeeded, color: "text-blue-600" },
            { label: "Executed", value: stats.executed, color: "text-emerald-600" },
          ].map((stat) => (
            <div
              key={stat.label}
              className="bg-white rounded-xl border border-slate-200 p-4"
            >
              <p className="text-sm text-slate-500">{stat.label}</p>
              <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
            </div>
          ))}
        </div>

        {/* Filters and Search */}
        <div className="flex flex-col md:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <svg
              className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              placeholder="Search proposals..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
            />
          </div>
          <div className="flex gap-2 flex-wrap">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                onClick={() => setFilter(opt)}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  filter === opt
                    ? "bg-blue-600 text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        {/* Proposal List */}
        {isLoadingProposals ? (
          <div className="flex items-center justify-center py-20">
            <div className="text-center">
              <svg
                className="animate-spin h-8 w-8 text-blue-600 mx-auto mb-3"
                fill="none"
                viewBox="0 0 24 24"
              >
                <circle
                  className="opacity-25"
                  cx="12"
                  cy="12"
                  r="10"
                  stroke="currentColor"
                  strokeWidth="4"
                />
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                />
              </svg>
              <p className="text-slate-500">Loading proposals...</p>
            </div>
          </div>
        ) : proposalsError ? (
          <div className="bg-red-50 border border-red-200 rounded-xl p-6 text-center">
            <p className="text-red-700 font-medium">Failed to load proposals</p>
            <p className="text-red-600 text-sm mt-1">{proposalsError}</p>
            <button
              onClick={loadProposals}
              className="mt-4 bg-red-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-red-700"
            >
              Retry
            </button>
          </div>
        ) : filteredProposals.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
            <div className="text-5xl mb-4">🗳️</div>
            <h3 className="text-lg font-semibold text-slate-700 mb-2">
              {proposals.length === 0
                ? "No proposals yet"
                : "No matching proposals"}
            </h3>
            <p className="text-slate-500 text-sm mb-6">
              {proposals.length === 0
                ? "Be the first to create a governance proposal."
                : "Try adjusting your search or filter."}
            </p>
            {proposals.length === 0 && (
              <Link
                href="/create"
                className="bg-blue-600 text-white px-5 py-2.5 rounded-lg hover:bg-blue-700 font-medium"
              >
                Create First Proposal
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-4">
            {filteredProposals.map((proposal) => (
              <ProposalCard key={proposal.id} proposal={proposal} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
