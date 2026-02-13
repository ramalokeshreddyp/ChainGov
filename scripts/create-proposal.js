// Script to create a sample proposal
const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [signer] = await hre.ethers.getSigners();
  console.log("Creating proposal with account:", signer.address);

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

  // Check voting power
  const votes = await token.getVotes(signer.address);
  const threshold = await governor.proposalThreshold();

  console.log("Your voting power:", hre.ethers.formatEther(votes));
  console.log("Required threshold:", hre.ethers.formatEther(threshold));

  if (votes < threshold) {
    console.error("\n❌ Insufficient voting power to create proposal");
    console.log("You need to delegate your tokens first:");
    console.log('await token.delegate(yourAddress)');
    process.exit(1);
  }

  // Proposal: Mint 1000 tokens to a recipient
  const recipientAddress = process.env.RECIPIENT_ADDRESS || signer.address;
  const mintAmount = hre.ethers.parseEther("1000");

  const targets = [deployment.governanceToken];
  const values = [0];
  const calldatas = [token.interface.encodeFunctionData("mint", [recipientAddress, mintAmount])];
  const description = `Proposal #1: Mint ${hre.ethers.formatEther(mintAmount)} tokens to ${recipientAddress}`;
  const votingType = 0; // Standard voting

  console.log("\n=== Creating Proposal ===");
  console.log("Description:", description);
  console.log("Voting Type:", votingType === 0 ? "Standard" : "Quadratic");

  const tx = await governor.propose(targets, values, calldatas, description, votingType);
  const receipt = await tx.wait();

  // Get proposal ID from event
  const proposalCreatedEvent = receipt.logs.find(log => {
    try {
      return governor.interface.parseLog(log)?.name === "ProposalCreated";
    } catch {
      return false;
    }
  });

  if (!proposalCreatedEvent) {
    console.error("ProposalCreated event not found");
    process.exit(1);
  }

  const proposalId = governor.interface.parseLog(proposalCreatedEvent).args.proposalId;
  
  console.log("\n✅ Proposal created successfully!");
  console.log("Proposal ID:", proposalId.toString());
  console.log("Transaction hash:", receipt.hash);

  // Get proposal details
  const state = await governor.state(proposalId);
  const snapshot = await governor.proposalSnapshot(proposalId);
  const deadline = await governor.proposalDeadline(proposalId);

  console.log("\n=== Proposal Details ===");
  console.log("State:", ["Pending", "Active", "Canceled", "Defeated", "Succeeded", "Queued", "Expired", "Executed"][state]);
  console.log("Snapshot Block:", snapshot.toString());
  console.log("Deadline Block:", deadline.toString());
  console.log("\nℹ️  Voting will start after block", snapshot.toString());
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
