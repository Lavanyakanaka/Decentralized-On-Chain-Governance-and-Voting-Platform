import { useState } from "react";
import Link from "next/link";
import useStore from "../store/useStore";
import { formatAddress, formatTokenAmount } from "../lib/utils";

export default function Navbar() {
  const {
    isConnected,
    isConnecting,
    address,
    tokenBalance,
    votingPower,
    connectWallet,
    disconnectWallet,
    error,
  } = useStore();

  const [showDropdown, setShowDropdown] = useState(false);

  const handleConnect = async () => {
    await connectWallet();
  };

  return (
    <nav className="bg-white border-b border-slate-200 shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center">
              <svg
                className="w-5 h-5 text-white"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                />
              </svg>
            </div>
            <span className="text-xl font-bold text-slate-800">GovernDAO</span>
          </Link>

          {/* Nav Links */}
          <div className="hidden md:flex items-center gap-6">
            <Link
              href="/"
              className="text-slate-600 hover:text-blue-600 font-medium text-sm"
            >
              Proposals
            </Link>
            <Link
              href="/create"
              className="text-slate-600 hover:text-blue-600 font-medium text-sm"
            >
              Create Proposal
            </Link>
            <Link
              href="/delegate"
              className="text-slate-600 hover:text-blue-600 font-medium text-sm"
            >
              Delegate
            </Link>
          </div>

          {/* Wallet Connection */}
          <div className="flex items-center gap-3">
            {error && (
              <span className="text-xs text-red-600 max-w-xs truncate hidden md:block">
                {error}
              </span>
            )}

            {!isConnected ? (
              <button
                data-testid="connect-wallet-button"
                onClick={handleConnect}
                disabled={isConnecting}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold px-5 py-2 rounded-lg text-sm transition-colors duration-200"
              >
                {isConnecting ? (
                  <span className="flex items-center gap-2">
                    <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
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
                    Connecting...
                  </span>
                ) : (
                  "Connect Wallet"
                )}
              </button>
            ) : (
              <div className="relative">
                <button
                  data-testid="connect-wallet-button"
                  onClick={() => setShowDropdown(!showDropdown)}
                  className="flex items-center gap-2 bg-green-50 border border-green-200 text-green-800 px-4 py-2 rounded-lg text-sm font-medium hover:bg-green-100 transition-colors"
                >
                  <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse" />
                  <span className="hidden sm:block">Connected</span>
                  <span
                    data-testid="user-address"
                    className="font-mono text-xs"
                  >
                    {formatAddress(address)}
                  </span>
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
                      d="M19 9l-7 7-7-7"
                    />
                  </svg>
                </button>

                {showDropdown && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg border border-slate-200 p-4 z-50">
                    <div className="mb-3">
                      <p className="text-xs text-slate-500 mb-1">Address</p>
                      <p
                        data-testid="user-address"
                        className="font-mono text-sm text-slate-800 break-all"
                      >
                        {address}
                      </p>
                    </div>
                    <div className="mb-3 grid grid-cols-2 gap-3">
                      <div className="bg-slate-50 rounded-lg p-2">
                        <p className="text-xs text-slate-500">Balance</p>
                        <p className="font-semibold text-slate-800 text-sm">
                          {formatTokenAmount(tokenBalance)} GOV
                        </p>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-2">
                        <p className="text-xs text-slate-500">Voting Power</p>
                        <p className="font-semibold text-blue-800 text-sm">
                          {formatTokenAmount(votingPower)} GOV
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        disconnectWallet();
                        setShowDropdown(false);
                      }}
                      className="w-full text-sm text-red-600 hover:bg-red-50 py-2 rounded-lg transition-colors"
                    >
                      Disconnect
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
