const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("Starting deployment...\n");

  // Get signers
  const [deployer] = await hre.ethers.getSigners();
  console.log("Deploying contracts with account:", deployer.address);
  
  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log("Account balance:", hre.ethers.formatEther(balance), "ETH\n");

  // Deploy GovernanceToken
  console.log("Deploying GovernanceToken...");
  const initialSupply = hre.ethers.parseEther("1000000"); // 1 million tokens
  const GovernanceToken = await hre.ethers.getContractFactory("GovernanceToken");
  const governanceToken = await GovernanceToken.deploy(initialSupply);
  await governanceToken.waitForDeployment();
  const tokenAddress = await governanceToken.getAddress();
  console.log("GovernanceToken deployed to:", tokenAddress);

  // Deploy MyGovernor
  console.log("\nDeploying MyGovernor...");
  const votingDelay = 1; // 1 block
  const votingPeriod = 50400; // ~1 week (assuming 12-second blocks)
  const quorumPercentage = 4; // 4%
  const proposalThreshold = hre.ethers.parseEther("1000"); // 1000 tokens needed to propose

  const MyGovernor = await hre.ethers.getContractFactory("MyGovernor");
  const governor = await MyGovernor.deploy(
    tokenAddress,
    votingDelay,
    votingPeriod,
    quorumPercentage,
    proposalThreshold
  );
  await governor.waitForDeployment();
  const governorAddress = await governor.getAddress();
  console.log("MyGovernor deployed to:", governorAddress);

  // Delegate voting power to self for deployer to be able to create proposals
  console.log("\nDelegating voting power to deployer...");
  const delegateTx = await governanceToken.delegate(deployer.address);
  await delegateTx.wait();
  console.log("Voting power delegated");

  // Save deployment addresses
  const deploymentInfo = {
    network: hre.network.name,
    governanceToken: tokenAddress,
    governor: governorAddress,
    deployer: deployer.address,
    timestamp: new Date().toISOString(),
    config: {
      votingDelay,
      votingPeriod,
      quorumPercentage,
      proposalThreshold: hre.ethers.formatEther(proposalThreshold),
      initialSupply: hre.ethers.formatEther(initialSupply),
    },
  };

  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir);
  }

  const filePath = path.join(deploymentsDir, `${hre.network.name}.json`);
  fs.writeFileSync(filePath, JSON.stringify(deploymentInfo, null, 2));
  console.log("\nDeployment info saved to:", filePath);

  // Save frontend config
  const frontendConfig = {
    governanceToken: tokenAddress,
    governor: governorAddress,
    chainId: (await hre.ethers.provider.getNetwork()).chainId.toString(),
  };

  // Try to save to shared Docker volume first, then fall back to local path
  let frontendConfigDir = path.join(__dirname, "..", "frontend-data");
  if (!fs.existsSync(frontendConfigDir)) {
    // Not in Docker, use local path
    frontendConfigDir = path.join(__dirname, "..", "frontend", "src", "contracts");
  }
  
  if (!fs.existsSync(frontendConfigDir)) {
    fs.mkdirSync(frontendConfigDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(frontendConfigDir, "addresses.json"),
    JSON.stringify(frontendConfig, null, 2)
  );
  console.log("Frontend config saved");

  console.log("\n=== Deployment Summary ===");
  console.log("GovernanceToken:", tokenAddress);
  console.log("MyGovernor:", governorAddress);
  console.log("Network:", hre.network.name);
  console.log("==========================\n");
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
