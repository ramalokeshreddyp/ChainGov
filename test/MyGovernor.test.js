const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, mine } = require("@nomicfoundation/hardhat-network-helpers");

describe("MyGovernor", function () {
  let governanceToken;
  let governor;
  let owner, addr1, addr2, addr3;
  
  const VOTING_DELAY = 1;
  const VOTING_PERIOD = 50400;
  const QUORUM_PERCENTAGE = 4;
  const PROPOSAL_THRESHOLD = ethers.parseEther("1000");
  const INITIAL_SUPPLY = ethers.parseEther("1000000");

  beforeEach(async function () {
    [owner, addr1, addr2, addr3] = await ethers.getSigners();
    
    // Deploy GovernanceToken
    const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
    governanceToken = await GovernanceToken.deploy(INITIAL_SUPPLY);
    await governanceToken.waitForDeployment();
    
    // Deploy Governor
    const MyGovernor = await ethers.getContractFactory("MyGovernor");
    governor = await MyGovernor.deploy(
      await governanceToken.getAddress(),
      VOTING_DELAY,
      VOTING_PERIOD,
      QUORUM_PERCENTAGE,
      PROPOSAL_THRESHOLD
    );
    await governor.waitForDeployment();
    
    // Distribute tokens and delegate
    await governanceToken.transfer(addr1.address, ethers.parseEther("100000"));
    await governanceToken.transfer(addr2.address, ethers.parseEther("50000"));
    await governanceToken.transfer(addr3.address, ethers.parseEther("25000"));
    
    await governanceToken.delegate(owner.address);
    await governanceToken.connect(addr1).delegate(addr1.address);
    await governanceToken.connect(addr2).delegate(addr2.address);
    await governanceToken.connect(addr3).delegate(addr3.address);
    
    await mine(1);
  });

  describe("Deployment", function () {
    it("Should set the correct parameters", async function () {
      expect(await governor.name()).to.equal("MyGovernor");
      expect(await governor.votingDelay()).to.equal(VOTING_DELAY);
      expect(await governor.votingPeriod()).to.equal(VOTING_PERIOD);
      expect(await governor.proposalThreshold()).to.equal(PROPOSAL_THRESHOLD);
    });

    it("Should calculate quorum correctly", async function () {
      const currentBlock = await time.latestBlock();
      const quorum = await governor.quorum(currentBlock - 1);
      const expectedQuorum = (INITIAL_SUPPLY * BigInt(QUORUM_PERCENTAGE)) / 100n;
      expect(quorum).to.equal(expectedQuorum);
    });
  });

  describe("Proposal Creation", function () {
    it("Should allow creation of a standard voting proposal", async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Mint 1000 tokens to addr1";
      const VotingType = { Standard: 0, Quadratic: 1 };

      await expect(
        governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard)
      ).to.emit(governor, "ProposalCreated");
    });

    it("Should allow creation of a quadratic voting proposal", async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Mint 1000 tokens to addr1 (Quadratic)";
      const VotingType = { Standard: 0, Quadratic: 1 };

      const tx = await governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Quadratic);
      const receipt = await tx.wait();
      
      // Get proposal ID from event
      const event = receipt.logs.find(log => {
        try {
          return governor.interface.parseLog(log)?.name === "ProposalCreated";
        } catch {
          return false;
        }
      });
      const proposalId = governor.interface.parseLog(event).args.proposalId;
      
      expect(await governor.proposalVotingType(proposalId)).to.equal(VotingType.Quadratic);
    });

    it("Should reject proposal from address below threshold", async function () {
      // Get a fresh address (5th signer)
      const signers = await ethers.getSigners();
      const newAddr = signers[4]; // Use 5th signer (owner is 0, addr1-3 are 1-3)
      
      await governanceToken.transfer(newAddr.address, ethers.parseEther("500"));
      await governanceToken.connect(newAddr).delegate(newAddr.address);
      await mine(1);

      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Should fail";
      const VotingType = { Standard: 0, Quadratic: 1 };

      await expect(
        governor.connect(newAddr)['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard)
      ).to.be.revertedWith("Governor: proposer votes below proposal threshold");
    });
  });

  describe("Proposal Lifecycle", function () {
    let proposalId;
    const VotingType = { Standard: 0, Quadratic: 1 };

    beforeEach(async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Test Proposal";

      const tx = await governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard);
      const receipt = await tx.wait();
      
      const event = receipt.logs.find(log => {
        try {
          return governor.interface.parseLog(log)?.name === "ProposalCreated";
        } catch {
          return false;
        }
      });
      proposalId = governor.interface.parseLog(event).args.proposalId;
    });

    it("Should start in Pending state", async function () {
      const ProposalState = {
        Pending: 0,
        Active: 1,
        Canceled: 2,
        Defeated: 3,
        Succeeded: 4,
        Queued: 5,
        Expired: 6,
        Executed: 7
      };
      
      expect(await governor.state(proposalId)).to.equal(ProposalState.Pending);
    });

    it("Should move to Active state after voting delay", async function () {
      await mine(VOTING_DELAY + 1);
      
      const ProposalState = {
        Pending: 0,
        Active: 1,
        Canceled: 2,
        Defeated: 3,
        Succeeded: 4,
        Queued: 5,
        Expired: 6,
        Executed: 7
      };
      
      expect(await governor.state(proposalId)).to.equal(ProposalState.Active);
    });

    it("Should reject votes before voting period starts", async function () {
      const VoteType = { Against: 0, For: 1, Abstain: 2 };
      
      await expect(
        governor.connect(addr1).castVote(proposalId, VoteType.For)
      ).to.be.reverted;
    });

    it("Should move to Succeeded state after successful vote", async function () {
      await mine(VOTING_DELAY);
      
      const VoteType = { Against: 0, For: 1, Abstain: 2 };
      
      // Vote with enough tokens to reach quorum
      await governor.connect(addr1).castVote(proposalId, VoteType.For);
      
      // Move past voting period
      await mine(VOTING_PERIOD);
      
      const ProposalState = {
        Pending: 0,
        Active: 1,
        Canceled: 2,
        Defeated: 3,
        Succeeded: 4,
        Queued: 5,
        Expired: 6,
        Executed: 7
      };
      
      expect(await governor.state(proposalId)).to.equal(ProposalState.Succeeded);
    });

    it("Should move to Defeated state if quorum not met", async function () {
      await mine(VOTING_DELAY + 1);
      
      // Don't vote or vote with insufficient tokens
      
      // Move past voting period
      await mine(VOTING_PERIOD + 1);
      
      const ProposalState = {
        Pending: 0,
        Active: 1,
        Canceled: 2,
        Defeated: 3,
        Succeeded: 4,
        Queued: 5,
        Expired: 6,
        Executed: 7
      };
      
      expect(await governor.state(proposalId)).to.equal(ProposalState.Defeated);
    });
  });

  describe("Standard Voting", function () {
    let proposalId;
    const VotingType = { Standard: 0, Quadratic: 1 };
    const VoteType = { Against: 0, For: 1, Abstain: 2 };

    beforeEach(async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Standard Voting Test";

      const tx = await governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard);
      const receipt = await tx.wait();
      
      const event = receipt.logs.find(log => {
        try {
          return governor.interface.parseLog(log)?.name === "ProposalCreated";
        } catch {
          return false;
        }
      });
      proposalId = governor.interface.parseLog(event).args.proposalId;
      
      await mine(VOTING_DELAY);
    });

    it("Should cast vote with weight equal to token balance", async function () {
      await expect(governor.connect(addr1).castVote(proposalId, VoteType.For))
        .to.emit(governor, "VoteCast")
        .withArgs(addr1.address, proposalId, VoteType.For, ethers.parseEther("100000"), "");
    });

    it("Should count votes correctly", async function () {
      await governor.connect(addr1).castVote(proposalId, VoteType.For);
      await governor.connect(addr2).castVote(proposalId, VoteType.Against);
      
      const proposal = await governor.proposalVotes(proposalId);
      expect(proposal.forVotes).to.equal(ethers.parseEther("100000"));
      expect(proposal.againstVotes).to.equal(ethers.parseEther("50000"));
    });

    it("Should use voting power from snapshot block", async function () {
      // addr1 votes
      await governor.connect(addr1).castVote(proposalId, VoteType.For);
      
      // Transfer tokens after voting - should not affect the vote
      await governanceToken.connect(addr1).transfer(addr2.address, ethers.parseEther("50000"));
      
      const proposal = await governor.proposalVotes(proposalId);
      expect(proposal.forVotes).to.equal(ethers.parseEther("100000")); // Original balance
    });
  });

  describe("Quadratic Voting", function () {
    let proposalId;
    const VotingType = { Standard: 0, Quadratic: 1 };
    const VoteType = { Against: 0, For: 1, Abstain: 2 };

    beforeEach(async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Quadratic Voting Test";

      const tx = await governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Quadratic);
      const receipt = await tx.wait();
      
      const event = receipt.logs.find(log => {
        try {
          return governor.interface.parseLog(log)?.name === "ProposalCreated";
        } catch {
          return false;
        }
      });
      proposalId = governor.interface.parseLog(event).args.proposalId;
      
      await mine(VOTING_DELAY + 1);
    });

    it("Should cast quadratic vote with correct cost", async function () {
      const votesToCast = 100n; // Want to cast 100 votes
      const expectedCost = votesToCast * votesToCast; // Cost = 10000 tokens
      
      const params = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [votesToCast]);
      
      await expect(
        governor.connect(addr1).castVoteWithReasonAndParams(proposalId, VoteType.For, "", params)
      ).to.emit(governor, "QuadraticVoteCast")
        .withArgs(addr1.address, proposalId, VoteType.For, votesToCast, expectedCost);
    });

    it("Should reject vote if user has insufficient tokens", async function () {
      const votesToCast = 1000000000000n; // Want to cast 1 trillion votes
      // Cost would be 10^24 tokens, but addr2 only has 50000 * 10^18 (5 * 10^22)
      
      const params = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [votesToCast]);
      
      await expect(
        governor.connect(addr2).castVoteWithReasonAndParams(proposalId, VoteType.For, "", params)
      ).to.be.revertedWith("Governor: insufficient voting power for quadratic vote");
    });

    it("Should track votes used correctly", async function () {
      const votesToCast = 100n;
      const expectedCost = 10000n;
      
      const params = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [votesToCast]);
      await governor.connect(addr1).castVoteWithReasonAndParams(proposalId, VoteType.For, "", params);
      
      const votesUsed = await governor.getQuadraticVotesUsed(proposalId, addr1.address);
      expect(votesUsed).to.equal(expectedCost);
    });

    it("Should allow casting votes up to calculated cost", async function () {
      // Cast 70 votes which costs 4900 tokens (addr2 has 50000)
      let params = ethers.AbiCoder.defaultAbiCoder().encode(["uint256"], [70n]);
      await governor.connect(addr2).castVoteWithReasonAndParams(proposalId, VoteType.For, "", params);
      
      const votesUsed = await governor.getQuadraticVotesUsed(proposalId, addr2.address);
      expect(votesUsed).to.equal(4900n); // 70^2 = 4900
    });
  });

  describe("Events", function () {
    it("Should emit ProposalCreated event", async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Event Test";
      const VotingType = { Standard: 0, Quadratic: 1 };

      await expect(
        governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard)
      ).to.emit(governor, "ProposalCreated");
    });

    it("Should emit VoteCast event", async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("mint", [addr1.address, ethers.parseEther("1000")])];
      const description = "Vote Event Test";
      const VotingType = { Standard: 0, Quadratic: 1 };
      const VoteType = { Against: 0, For: 1, Abstain: 2 };

      const tx = await governor['propose(address[],uint256[],bytes[],string,uint8)'](targets, values, calldatas, description, VotingType.Standard);
      const receipt = await tx.wait();
      
      const event = receipt.logs.find(log => {
        try {
          return governor.interface.parseLog(log)?.name === "ProposalCreated";
        } catch {
          return false;
        }
      });
      const proposalId = governor.interface.parseLog(event).args.proposalId;
      
      await mine(VOTING_DELAY);

      await expect(governor.connect(addr1).castVote(proposalId, VoteType.For))
        .to.emit(governor, "VoteCast");
    });
  });
});

