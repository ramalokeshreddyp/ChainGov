# Decentralized On-Chain Governance and Voting Platform

A complete decentralized autonomous organization (DAO) governance platform built with Solidity smart contracts, Hardhat, Next.js, and Docker. This platform enables token-based governance with support for both standard (1 token = 1 vote) and quadratic voting mechanisms.

## 🌟 Features

- **ERC-20 Governance Token** with voting capabilities (ERC20Votes)
- **Dual Voting Mechanisms**:
  - Standard voting (1 token = 1 vote)
  - Quadratic voting (cost = votes²)
- **Complete Proposal Lifecycle**: Pending → Active → Succeeded/Defeated → Executed
- **Vote Delegation**: Delegate voting power to other addresses
- **Snapshot-based Voting**: Voting power determined at proposal creation
- **Quorum Requirements**: Configurable minimum participation
- **Modern Web3 Frontend**: Built with Next.js, Wagmi, and RainbowKit
- **Fully Dockerized**: One-command deployment with Docker Compose

## 📋 Table of Contents

- [Architecture](#architecture)
- [Prerequisites](#prerequisites)
- [Quick Start](#quick-start)
- [Project Structure](#project-structure)
- [Smart Contracts](#smart-contracts)
- [Frontend](#frontend)
- [Testing](#testing)
- [Configuration](#configuration)

## 🏗️ Architecture

### Smart Contracts

1. **GovernanceToken.sol**: ERC-20 token with voting and delegation capabilities
2. **MyGovernor.sol**: Governor contract implementing both standard and quadratic voting

### Frontend

- **Next.js 14**: React framework with App Router
- **Wagmi v2**: React Hooks for Ethereum
- **RainbowKit**: Wallet connection UI
- **Ethers.js v6**: Ethereum library
- **Tailwind CSS**: Styling

### Infrastructure

- **Hardhat**: Smart contract development environment
- **Docker**: Containerization
- **Docker Compose**: Multi-container orchestration

## 🔧 Prerequisites

- **Docker** and **Docker Compose** installed
- **MetaMask** or another Web3 wallet browser extension
- **Node.js 18+** (if running locally without Docker)
- **npm** or **yarn**

## 🚀 Quick Start

### Using Docker (Recommended)

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd ChainGov
   ```

2. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```

3. **Start all services**
   ```bash
   docker-compose up --build
   ```

   This will:
   - Start a local Hardhat blockchain node on port 8545
   - Deploy the smart contracts
   - Start the Next.js frontend on port 3000

4. **Access the application**
   - Open your browser to `http://localhost:3000`
   - Connect your MetaMask wallet
   - Configure MetaMask for the local network:
     - Network Name: Hardhat Local
     - RPC URL: `http://localhost:8545`
     - Chain ID: `31337`
     - Currency Symbol: `ETH`

5. **Import test accounts to MetaMask**
   
   When Hardhat node starts, it creates test accounts. Check the Docker logs:
   ```bash
   docker-compose logs hardhat-node
   ```
   
   You'll see account addresses and private keys. Import them to MetaMask to have test ETH and governance tokens.

### Local Development (Without Docker)

1. **Install dependencies**
   ```bash
   npm install
   cd frontend && npm install
   cd ..
   ```

2. **Start Hardhat node**
   ```bash
   npx hardhat node
   ```

3. **Deploy contracts** (in a new terminal)
   ```bash
   npx hardhat run scripts/deploy.js --network localhost
   ```

4. **Start the frontend** (in a new terminal)
   ```bash
   cd frontend
   npm run dev
   ```

5. **Access the application at** `http://localhost:3000`

## 📁 Project Structure

```
bonus/
├── contracts/              # Smart contracts
│   ├── GovernanceToken.sol
│   └── MyGovernor.sol
├── scripts/               # Deployment scripts
│   └── deploy.js
├── test/                  # Contract tests
│   ├── GovernanceToken.test.js
│   └── MyGovernor.test.js
├── frontend/              # Next.js frontend
│   ├── src/
│   │   ├── app/          # Next.js App Router pages
│   │   ├── components/   # React components
│   │   ├── config/       # Web3 configuration
│   │   ├── contracts/    # ABIs and addresses
│   │   └── styles/       # CSS files
│   ├── package.json
│   └── next.config.js
├── deployments/           # Deployment artifacts
├── Dockerfile.hardhat     # Hardhat node Docker image
├── Dockerfile.frontend    # Frontend Docker image
├── docker-compose.yml     # Docker orchestration
├── hardhat.config.js      # Hardhat configuration
├── package.json           # Root dependencies
├── .env.example          # Environment variables template
└── README.md             # This file
```

## 📜 Smart Contracts

### GovernanceToken

An ERC-20 token with voting capabilities:

- **Total Supply**: 1,000,000 tokens (configurable)
- **Features**:
  - Standard ERC-20 functions
  - Vote delegation
  - Snapshot mechanism for voting power
  - ERC-20 Permit for gasless approvals

**Key Functions**:
```solidity
function delegate(address delegatee) external
function getVotes(address account) external view returns (uint256)
function getPastVotes(address account, uint256 blockNumber) external view returns (uint256)
```

### MyGovernor

OpenZeppelin Governor with dual voting mechanisms:

- **Voting Delay**: 1 block (time before voting starts)
- **Voting Period**: 50,400 blocks (~1 week)
- **Quorum**: 4% of total supply
- **Proposal Threshold**: 1,000 tokens

**Voting Types**:

1. **Standard Voting**: 1 token = 1 vote
2. **Quadratic Voting**: Cost = votes²
   - Example: Casting 10 votes costs 100 tokens
   - Reduces influence of large token holders

**Key Functions**:
```solidity
function propose(
    address[] memory targets,
    uint256[] memory values,
    bytes[] memory calldatas,
    string memory description,
    VotingType votingType
) public returns (uint256)

function castVote(uint256 proposalId, uint8 support) public returns (uint256)

function castVoteWithReasonAndParams(
    uint256 proposalId,
    uint8 support,
    string calldata reason,
    bytes memory params
) public returns (uint256)
```

**Proposal States**:
- 0: Pending (before voting starts)
- 1: Active (voting in progress)
- 2: Canceled
- 3: Defeated (quorum not met or majority voted against)
- 4: Succeeded (ready to execute)
- 5: Queued
- 6: Expired
- 7: Executed

## 🎨 Frontend

### Components

1. **WalletConnect**: Wallet connection button with RainbowKit
2. **ProposalList**: Display all proposals with voting interface
3. **CreateProposal**: Form to create new proposals
4. **Providers**: Web3 context providers

### Features

- ✅ Connect cryptocurrency wallets (MetaMask, WalletConnect, etc.)
- ✅ View all proposals with real-time status
- ✅ Vote on active proposals (For/Against/Abstain)
- ✅ Create new proposals with custom function calls
- ✅ Choose voting mechanism (Standard or Quadratic)
- ✅ View voting power and delegation status
- ✅ Real-time vote counts and proposal states

### Key Pages

- **Home (`/`)**: Main dashboard with proposal list and creation form

## 🧪 Testing

Run the comprehensive test suite:

```bash
# Run all tests
npx hardhat test

# Run with coverage
npx hardhat coverage
```

### Test Coverage

The test suite covers:
- ✅ Token deployment and distribution
- ✅ Vote delegation
- ✅ Snapshot mechanism
- ✅ Proposal creation and lifecycle
- ✅ Standard voting (1 token = 1 vote)
- ✅ Quadratic voting (cost = votes²)
- ✅ Quorum requirements
- ✅ Voting period enforcement
- ✅ Event emissions

## ⚙️ Configuration

### Hardhat Configuration

Edit `hardhat.config.js`:
```javascript
module.exports = {
  solidity: "0.8.20",
  networks: {
    hardhat: { chainId: 31337 },
    sepolia: { url: SEPOLIA_RPC_URL, accounts: [PRIVATE_KEY] }
  }
};
```

### Governor Parameters

Edit in `scripts/deploy.js`:
```javascript
const votingDelay = 1;           // blocks
const votingPeriod = 50400;      // blocks
const quorumPercentage = 4;      // 4%
const proposalThreshold = ethers.parseEther("1000"); // 1000 tokens
```

### Frontend Configuration

Edit `frontend/src/config/wagmi.js` for chain configuration.

## 🐛 Troubleshooting

### Docker Issues

**Problem**: Containers won't start
```bash
# Clean Docker resources
docker-compose down -v
docker system prune -a
docker-compose up --build
```

**Problem**: Port already in use
```bash
# Change ports in docker-compose.yml
ports:
  - "8546:8545"  # Changed from 8545
  - "3001:3000"  # Changed from 3000
```

### MetaMask Issues

**Problem**: Transactions fail with nonce errors
- Reset MetaMask account: Settings → Advanced → Reset Account

**Problem**: Cannot connect to local network
- Ensure RPC URL is `http://localhost:8545`
- Chain ID must be `31337`
- Try disabling and re-enabling MetaMask

### Contract Issues

**Problem**: "below proposal threshold" error
- Ensure you have ≥1000 tokens delegated
- Check delegation: `await token.delegates(yourAddress)`

**Problem**: "proposal not found" error
- The proposal may not exist
- Check proposal ID is correct
- Ensure you're on the right network

### Frontend Issues

**Problem**: "Wrong network" message
- Switch MetaMask to Hardhat Local network
- Check chain ID is 31337

**Problem**: Contracts not found
- Ensure contracts are deployed
- Check `frontend/src/contracts/addresses.json` has correct addresses
- Redeploy contracts if needed

## 📝 Environment Variables

See `.env.example` for all required environment variables:

```env
# Hardhat
PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
SEPOLIA_RPC_URL=https://sepolia.infura.io/v3/YOUR_INFURA_PROJECT_ID
ETHERSCAN_API_KEY=YOUR_ETHERSCAN_API_KEY
```

**Note**: The default private key is from Hardhat's test accounts. Never use it with real funds.

## 🛠️ Technology Stack

- **Smart Contracts**: Solidity 0.8.24
- **Framework**: Hardhat
- **Libraries**: OpenZeppelin Contracts v5
- **Frontend**: Next.js 14, React 18
- **Web3**: Wagmi v2, Ethers.js v6, RainbowKit
- **Styling**: Tailwind CSS
- **Containerization**: Docker, Docker Compose
- **Testing**: Mocha, Chai, Hardhat Network Helpers