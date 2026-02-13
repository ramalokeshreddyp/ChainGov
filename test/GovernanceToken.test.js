const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, mine } = require("@nomicfoundation/hardhat-network-helpers");

describe("GovernanceToken", function () {
  let governanceToken;
  let owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    
    const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
    const initialSupply = ethers.parseEther("1000000");
    governanceToken = await GovernanceToken.deploy(initialSupply);
    await governanceToken.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the right name and symbol", async function () {
      expect(await governanceToken.name()).to.equal("GovernanceToken");
      expect(await governanceToken.symbol()).to.equal("GOV");
    });

    it("Should assign the total supply to the owner", async function () {
      const ownerBalance = await governanceToken.balanceOf(owner.address);
      expect(await governanceToken.totalSupply()).to.equal(ownerBalance);
    });
  });

  describe("Delegation", function () {
    it("Should allow token holders to delegate voting power", async function () {
      // Transfer tokens to addr1
      await governanceToken.transfer(addr1.address, ethers.parseEther("1000"));
      
      // Delegate voting power to addr2
      await expect(governanceToken.connect(addr1).delegate(addr2.address))
        .to.emit(governanceToken, "DelegateChanged")
        .withArgs(addr1.address, ethers.ZeroAddress, addr2.address);
      
      // Check voting power
      const votingPower = await governanceToken.getVotes(addr2.address);
      expect(votingPower).to.equal(ethers.parseEther("1000"));
    });

    it("Should update voting power when tokens are transferred after delegation", async function () {
      // Transfer tokens and delegate
      await governanceToken.transfer(addr1.address, ethers.parseEther("1000"));
      await governanceToken.connect(addr1).delegate(addr1.address);
      
      // Mine a block to update voting power
      await mine(1);
      
      let votingPower = await governanceToken.getVotes(addr1.address);
      expect(votingPower).to.equal(ethers.parseEther("1000"));
      
      // Transfer more tokens
      await governanceToken.transfer(addr1.address, ethers.parseEther("500"));
      await mine(1);
      
      votingPower = await governanceToken.getVotes(addr1.address);
      expect(votingPower).to.equal(ethers.parseEther("1500"));
    });

    it("Should allow self-delegation", async function () {
      await governanceToken.transfer(addr1.address, ethers.parseEther("1000"));
      await governanceToken.connect(addr1).delegate(addr1.address);
      
      await mine(1);
      
      const votingPower = await governanceToken.getVotes(addr1.address);
      expect(votingPower).to.equal(ethers.parseEther("1000"));
    });
  });

  describe("Snapshots", function () {
    it("Should maintain historical voting power", async function () {
      await governanceToken.transfer(addr1.address, ethers.parseEther("1000"));
      await governanceToken.connect(addr1).delegate(addr1.address);
      
      const block1 = await time.latestBlock();
      await mine(1);
      
      // Transfer more tokens
      await governanceToken.transfer(addr1.address, ethers.parseEther("500"));
      const block2 = await time.latestBlock();
      await mine(1);
      
      // Check historical voting power
      const pastVotes = await governanceToken.getPastVotes(addr1.address, block1);
      expect(pastVotes).to.equal(ethers.parseEther("1000"));
      
      const currentVotes = await governanceToken.getVotes(addr1.address);
      expect(currentVotes).to.equal(ethers.parseEther("1500"));
    });
  });

  describe("Minting", function () {
    it("Should allow minting new tokens", async function () {
      const mintAmount = ethers.parseEther("1000");
      await governanceToken.mint(addr1.address, mintAmount);
      
      expect(await governanceToken.balanceOf(addr1.address)).to.equal(mintAmount);
    });
  });
});
