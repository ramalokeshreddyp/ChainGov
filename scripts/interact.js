// Script to interact with deployed contracts
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [signer] = await hre.ethers.getSigners();
  console.log("Interacting with contracts using account:", signer.address);

  // Load deployment info
  const deploymentPath = path.join(__dirname, "..", "deployments", `${hre.network.name}.json`);
  
  if (!fs.existsSync(deploymentPath)) {
    console.error("Deployment file not found. Please deploy contracts first.");
    process.exit(1);
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));

  // Get contract instances
  const token = await hre.ethers.getContractAt("GovernanceToken", deployment.governanceToken);
  const governor = await hre.ethers.getContractAt("MyGovernor", deployment.governor);

  // Display contract information
  console.log("\n=== Contract Information ===");
  console.log("GovernanceToken:", deployment.governanceToken);
  console.log("Governor:", deployment.governor);

  // Token information
  const name = await token.name();
  const symbol = await token.symbol();
  const totalSupply = await token.totalSupply();
  const balance = await token.balanceOf(signer.address);
  const votes = await token.getVotes(signer.address);

  console.log("\n=== Token Information ===");
  console.log("Name:", name);
  console.log("Symbol:", symbol);
  console.log("Total Supply:", hre.ethers.formatEther(totalSupply));
  console.log("Your Balance:", hre.ethers.formatEther(balance));
  console.log("Your Voting Power:", hre.ethers.formatEther(votes));

  // Governor information
  const proposalThreshold = await governor.proposalThreshold();
  const votingDelay = await governor.votingDelay();
  const votingPeriod = await governor.votingPeriod();
  const currentBlock = await hre.ethers.provider.getBlockNumber();
  const quorum = await governor.quorum(currentBlock - 1);

  console.log("\n=== Governor Information ===");
  console.log("Proposal Threshold:", hre.ethers.formatEther(proposalThreshold), "tokens");
  console.log("Voting Delay:", votingDelay.toString(), "blocks");
  console.log("Voting Period:", votingPeriod.toString(), "blocks");
  console.log("Quorum:", hre.ethers.formatEther(quorum), "tokens");

  // Example: Create a proposal
  console.log("\n=== Example: Create a Proposal ===");
  console.log("To create a proposal, use:");
  console.log('npx hardhat run scripts/create-proposal.js --network localhost');
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
