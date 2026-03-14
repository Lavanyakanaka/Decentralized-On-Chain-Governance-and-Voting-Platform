# Decentralized On-Chain Governance and Voting Platform

A full-stack decentralized governance platform built with **Solidity**, **OpenZeppelin Governor**, **Next.js**, and **ethers.js**. Supports both **standard voting** (1 token = 1 vote) and **quadratic voting** (voting power = √tokens).

---

## Table of Contents

- [Overview](#overview)
- [Architecture](#architecture)
- [Features](#features)
- [Project Structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Quick Start (Docker)](#quick-start-docker)
- [Local Development](#local-development)
- [Smart Contracts](#smart-contracts)
- [Frontend](#frontend)
- [Testing](#testing)
- [Deployment](#deployment)
- [Environment Variables](#environment-variables)

---

## Overview

This platform enables community governance through on-chain voting. Token holders can:

1. **Create proposals** (requires ≥1,000 GOV tokens)
2. **Delegate voting power** to self or another address
3. **Vote on proposals** using standard or quadratic mechanisms
4. **Track proposal lifecycle** (Pending → Active → Succeeded/Defeated → Queued → Executed)

---

## Architecture

```
┌─────────────────────────────────────────────┐
│              Frontend (Next.js)             │
│  Wallet Connect │ Proposals │ Voting UI     │
└────────────────────┬────────────────────────┘
                     │ ethers.js
┌────────────────────▼────────────────────────┐
│            Smart Contracts (Solidity)       │
│                                             │
│  GovernanceToken.sol  (ERC-20 + ERC20Votes) │
│  MyGovernor.sol       (Governor + Modules)  │
│  GovernanceTimelockController.sol           │
└─────────────────────────────────────────────┘
```

### Contracts

| Contract | Description |
|----------|-------------|
| `GovernanceToken.sol` | ERC-20 token with ERC20Votes for snapshot delegation |
| `MyGovernor.sol` | Main governance contract with standard + quadratic voting |
| `GovernanceTimelockController.sol` | Timelock adding a delay between passing and execution |

---

## Features

- ✅ ERC-20 governance token with snapshot-based voting (ERC20Votes)
- ✅ Vote delegation with `DelegateChanged` events
- ✅ Proposal creation with 1,000 GOV threshold
- ✅ Full OpenZeppelin Governor lifecycle (Pending → Active → Succeeded/Defeated → Queued → Executed)
- ✅ Configurable voting delay, voting period, quorum (4%)
- ✅ Standard voting: 1 token = 1 vote
- ✅ Quadratic voting: voting power = floor(sqrt(tokens committed))
- ✅ On-chain events: `ProposalCreated`, `VoteCast`, `ProposalExecuted`
- ✅ NextJS frontend with wallet connection (MetaMask / WalletConnect)
- ✅ Proposal list with status, vote counts, and progress bars
- ✅ Voting interface with For / Against / Abstain buttons
- ✅ Real-time vote charts (Recharts)
- ✅ Docker containerization with health checks

---

## Project Structure

```
.
├── contracts/
│   ├── GovernanceToken.sol           # ERC-20 with ERC20Votes
│   ├── MyGovernor.sol                # Main governor (standard + quadratic voting)
│   └── GovernanceTimelockController.sol  # Timelock controller
├── scripts/
│   ├── deploy.js                     # Full deployment script
│   └── interact.js                   # Interaction demo script  
├── test/
│   └── Governance.test.js            # Comprehensive test suite
├── frontend/
│   ├── components/
│   │   ├── Navbar.js                 # Navigation + wallet connection
│   │   ├── ProposalCard.js           # Proposal list item
│   │   ├── VotingPanel.js            # Voting interface
│   │   └── VoteChart.js              # Recharts vote visualization
│   ├── pages/
│   │   ├── index.js                  # Proposals list
│   │   ├── create.js                 # Create proposal form
│   │   ├── delegate.js               # Delegate voting power
│   │   └── proposals/[id].js         # Proposal detail + voting
│   ├── lib/
│   │   ├── contracts.js              # ABIs and constants
│   │   └── utils.js                  # Helper functions
│   ├── store/
│   │   └── useStore.js               # Zustand global state
│   └── styles/
│       └── globals.css               # Tailwind CSS
├── Dockerfile.hardhat                # Hardhat node container
├── Dockerfile.frontend               # Next.js frontend container
├── docker-compose.yml                # Orchestrate all services
├── hardhat.config.js                 # Hardhat configuration
├── package.json                      # Root dependencies
└── .env.example                      # Environment variable template
```

---

## Prerequisites

- [Node.js](https://nodejs.org/) v18+
- [npm](https://npmjs.com/) or yarn
- [MetaMask](https://metamask.io/) browser extension
- [Docker](https://www.docker.com/) (optional, for containerized setup)

---

## Quick Start (Docker)

The fastest way to run the entire platform:

```bash
# Clone the repository
git clone <your-repo-url>
cd decentralized-governance-platform

# Copy environment variables
cp .env.example .env

# Start all services (Hardhat node + Frontend)
docker-compose up --build

# In a separate terminal, deploy contracts
docker-compose exec hardhat-node npx hardhat run scripts/deploy.js --network localhost
```

Services:
- **Hardhat Node**: http://localhost:8545
- **Frontend**: http://localhost:3000

---

## Local Development

### 1. Install Dependencies

```bash
# Root (Hardhat + contracts)
npm install

# Frontend
cd frontend && npm install
```

### 2. Set Up Environment

```bash
cp .env.example .env
# Edit .env with your values
```

### 3. Start Local Blockchain

```bash
npx hardhat node
```

### 4. Deploy Contracts

In a new terminal:

```bash
npx hardhat run scripts/deploy.js --network localhost
```

This will:
- Deploy `GovernanceToken`, `GovernanceTimelockController`, and `MyGovernor`
- Configure roles on the Timelock
- Save addresses to `deployments/deployment.json`
- Write `frontend/.env.local` with contract addresses

### 5. Start Frontend

```bash
cd frontend
npm run dev
```

Visit http://localhost:3000

### 6. Configure MetaMask

1. Add a custom network:
   - Network Name: `Hardhat Local`
   - RPC URL: `http://127.0.0.1:8545`
   - Chain ID: `31337`
   - Currency Symbol: `ETH`
2. Import a test account using a private key from the Hardhat node output
3. Connect your wallet on the frontend

---

## Smart Contracts

### GovernanceToken.sol

- ERC-20 with 18 decimals
- Max supply: 1,000,000 GOV
- Initial mint: 100,000 GOV to deployer
- Inherits `ERC20Votes` for snapshot-based voting power
- `delegate(address)` — activates voting power
- `mint(address, uint256)` — owner-only minting up to max supply

### MyGovernor.sol

| Parameter | Value |
|-----------|-------|
| Voting Delay | 1 block |
| Voting Period | 50,400 blocks (~7 days) |
| Proposal Threshold | 1,000 GOV |
| Quorum | 4% of total supply |
| Timelock Delay | 1 hour |

**Key functions:**
- `proposeWithType(targets, values, calldatas, description, votingType)` — create proposal
- `castVote(proposalId, support)` — standard vote
- `castVoteWithReason(proposalId, support, reason)` — standard vote with reason
- `castQuadraticVote(proposalId, support, tokensCost, reason)` — quadratic vote
- `state(proposalId)` — get current proposal state

**Voting Types:**
- `0` = Standard: weight = token balance at snapshot
- `1` = Quadratic: weight = floor(sqrt(tokens committed))

### Quadratic Voting Formula

```
voting_power = floor(sqrt(tokens_committed))
tokens_cost  = voting_power²

Example: commit 10,000 tokens → floor(sqrt(10000)) = 100 votes of weight
```

---

## Frontend

### Pages

| Route | Description |
|-------|-------------|
| `/` | Proposals list with filtering and search |
| `/create` | Create a new governance proposal |
| `/proposals/[id]` | Proposal detail, vote results chart, voting panel |
| `/delegate` | Delegate voting power |

### data-testid Attributes

| Test ID | Element |
|---------|---------|
| `connect-wallet-button` | Wallet connect button in Navbar |
| `user-address` | Displayed connected address |
| `proposal-list-item` | Each proposal card on the list page |
| `vote-for-button` | "For" vote button |
| `vote-against-button` | "Against" vote button |
| `vote-abstain-button` | "Abstain" vote button |

---

## Testing

```bash
# Run all tests
npm test

# Run tests with gas report
REPORT_GAS=true npm test

# Run tests with coverage
npm run coverage
```

### Test Coverage

- GovernanceToken deployment, minting, delegation
- Vote power snapshots
- Proposal lifecycle (Pending → Active → Succeeded/Defeated → Executed)
- Proposal threshold enforcement
- Voting period enforcement (before/after)
- Standard voting (1T1V)
- Quadratic voting with sqrt calculation
- Quorum requirement
- Events (ProposalCreated, VoteCast, ProposalExecuted)
- Abstain voting
- Double vote prevention

---

## Deployment

### Sepolia Testnet

1. Set up `.env`:
   ```
   PRIVATE_KEY=<your-test-wallet-private-key>
   SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/<your-project-id>
   ETHERSCAN_API_KEY=<your-etherscan-key>
   ```

2. Deploy:
   ```bash
   npx hardhat run scripts/deploy.js --network sepolia
   ```

3. Verify contracts:
   ```bash
   npx hardhat verify --network sepolia <CONTRACT_ADDRESS> <CONSTRUCTOR_ARGS>
   ```

---

## Environment Variables

See [.env.example](.env.example) for all required variables.

| Variable | Description |
|----------|-------------|
| `PRIVATE_KEY` | Deployer private key (test wallet only) |
| `SEPOLIA_RPC_URL` | Infura/Alchemy Sepolia RPC endpoint |
| `ETHERSCAN_API_KEY` | For contract verification |
| `NEXT_PUBLIC_GOVERNANCE_TOKEN_ADDRESS` | Deployed token contract address |
| `NEXT_PUBLIC_GOVERNOR_ADDRESS` | Deployed governor contract address |
| `NEXT_PUBLIC_RPC_URL` | RPC URL for frontend to connect to |
| `NEXT_PUBLIC_CHAIN_ID` | Chain ID (31337 for local, 11155111 for Sepolia) |

---

## Security Notes

- Uses OpenZeppelin's audited contracts as the foundation
- Snapshot-based voting prevents vote manipulation via token purchases
- Timelock controller adds a delay before proposal execution
- Quadratic voting enforces token balance checks at snapshot block
- No raw private keys are committed (use `.env`, never commit secrets)
- Checks-Effects-Interactions pattern followed in contract logic

---

## License

MIT
