const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, mine } = require("@nomicfoundation/hardhat-network-helpers");

// Proposal State enum from OpenZeppelin Governor
const ProposalState = {
  Pending: 0,
  Active: 1,
  Canceled: 2,
  Defeated: 3,
  Succeeded: 4,
  Queued: 5,
  Expired: 6,
  Executed: 7,
};

const VotingType = {
  Standard: 0,
  Quadratic: 1,
};

describe("GovernanceToken", function () {
  let governanceToken;
  let owner, addr1, addr2;

  beforeEach(async function () {
    [owner, addr1, addr2] = await ethers.getSigners();
    const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
    governanceToken = await GovernanceToken.deploy(owner.address);
    await governanceToken.waitForDeployment();
  });

  describe("Deployment", function () {
    it("Should set the correct name and symbol", async function () {
      expect(await governanceToken.name()).to.equal("GovernanceToken");
      expect(await governanceToken.symbol()).to.equal("GOV");
    });

    it("Should mint initial supply to owner", async function () {
      const expectedSupply = ethers.parseEther("100000");
      expect(await governanceToken.balanceOf(owner.address)).to.equal(expectedSupply);
    });

    it("Should set decimals to 18", async function () {
      expect(await governanceToken.decimals()).to.equal(18);
    });
  });

  describe("Minting", function () {
    it("Owner can mint tokens", async function () {
      const amount = ethers.parseEther("1000");
      await governanceToken.mint(addr1.address, amount);
      expect(await governanceToken.balanceOf(addr1.address)).to.equal(amount);
    });

    it("Non-owner cannot mint tokens", async function () {
      const amount = ethers.parseEther("1000");
      await expect(
        governanceToken.connect(addr1).mint(addr2.address, amount)
      ).to.be.revertedWithCustomError(governanceToken, "OwnableUnauthorizedAccount");
    });

    it("Cannot exceed max supply", async function () {
      const overSupply = ethers.parseEther("1000001");
      await expect(
        governanceToken.mint(addr1.address, overSupply)
      ).to.be.revertedWith("GovernanceToken: exceeds max supply");
    });
  });

  describe("Vote Delegation (Requirement #4)", function () {
    it("Token holders can delegate voting power", async function () {
      await governanceToken.mint(addr1.address, ethers.parseEther("1000"));
      const tx = await governanceToken.connect(addr1).delegate(addr1.address);
      await expect(tx).to.emit(governanceToken, "DelegateChanged");
    });

    it("Can delegate to another address", async function () {
      await governanceToken.mint(addr1.address, ethers.parseEther("1000"));
      const tx = await governanceToken.connect(addr1).delegate(addr2.address);
      await expect(tx).to.emit(governanceToken, "DelegateChanged").withArgs(
        addr1.address,
        ethers.ZeroAddress,
        addr2.address
      );

      // Mine a block so the snapshot is ready
      await mine(1);
      expect(await governanceToken.getVotes(addr2.address)).to.equal(
        ethers.parseEther("1000")
      );
    });

    it("Tokens without delegation have no voting power", async function () {
      await governanceToken.mint(addr1.address, ethers.parseEther("1000"));
      await mine(1);
      expect(await governanceToken.getVotes(addr1.address)).to.equal(0);
    });
  });

  describe("Vote Power Snapshot (Requirement #10)", function () {
    it("Voting power is recorded at the snapshot block", async function () {
      await governanceToken.mint(addr1.address, ethers.parseEther("1000"));
      await governanceToken.connect(addr1).delegate(addr1.address);
      await mine(1);

      const snapshotBlock = (await ethers.provider.getBlockNumber()) - 1;
      const powerAtSnapshot = await governanceToken.getPastVotes(addr1.address, snapshotBlock);

      // Transfer tokens after snapshot
      await governanceToken
        .connect(addr1)
        .transfer(addr2.address, ethers.parseEther("500"));
      await mine(1);

      // Power at snapshot should remain the same
      const powerAtSnapshotAfterTransfer = await governanceToken.getPastVotes(
        addr1.address,
        snapshotBlock
      );
      expect(powerAtSnapshotAfterTransfer).to.equal(powerAtSnapshot);
    });
  });
});

describe("MyGovernor", function () {
  let governanceToken;
  let timelockController;
  let governor;
  let owner, proposer, voter1, voter2, voter3;

  const VOTING_DELAY = 1n;    // 1 block
  const VOTING_PERIOD = 50400n; // 50400 blocks
  const MIN_DELAY = 3600;     // 1 hour timelock

  beforeEach(async function () {
    [owner, proposer, voter1, voter2, voter3] = await ethers.getSigners();

    // Deploy GovernanceToken
    const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
    governanceToken = await GovernanceToken.deploy(owner.address);
    await governanceToken.waitForDeployment();

    // Deploy TimelockController
    const GovernanceTimelockController = await ethers.getContractFactory(
      "GovernanceTimelockController"
    );
    timelockController = await GovernanceTimelockController.deploy(
      MIN_DELAY,
      [],
      [ethers.ZeroAddress],
      owner.address
    );
    await timelockController.waitForDeployment();

    // Deploy Governor
    const MyGovernor = await ethers.getContractFactory("MyGovernor");
    governor = await MyGovernor.deploy(
      await governanceToken.getAddress(),
      await timelockController.getAddress()
    );
    await governor.waitForDeployment();

    // Setup roles
    const PROPOSER_ROLE = await timelockController.PROPOSER_ROLE();
    const CANCELLER_ROLE = await timelockController.CANCELLER_ROLE();
    const DEFAULT_ADMIN_ROLE = await timelockController.DEFAULT_ADMIN_ROLE();

    await timelockController.grantRole(PROPOSER_ROLE, await governor.getAddress());
    await timelockController.grantRole(CANCELLER_ROLE, await governor.getAddress());
    await timelockController.revokeRole(DEFAULT_ADMIN_ROLE, owner.address);

    // Distribute tokens and delegate
    await governanceToken.mint(proposer.address, ethers.parseEther("5000"));
    await governanceToken.mint(voter1.address, ethers.parseEther("10000"));
    await governanceToken.mint(voter2.address, ethers.parseEther("5000"));
    await governanceToken.mint(voter3.address, ethers.parseEther("2000"));

    await governanceToken.connect(proposer).delegate(proposer.address);
    await governanceToken.connect(voter1).delegate(voter1.address);
    await governanceToken.connect(voter2).delegate(voter2.address);
    await governanceToken.connect(voter3).delegate(voter3.address);

    // Mine a block to activate delegation checkpoints
    await mine(1);
  });

  // Helper: create a dummy proposal
  async function createProposal(signer, description = "Test Proposal", vType = VotingType.Standard) {
    const targets = [await governanceToken.getAddress()];
    const values = [0];
    const calldatas = [governanceToken.interface.encodeFunctionData("name")];

    const tx = await governor
      .connect(signer)
      .proposeWithType(targets, values, calldatas, description, vType);
    const receipt = await tx.wait();

    const event = receipt.logs.find(
      (log) => log.fragment && log.fragment.name === "ProposalCreated"
    );
    return event ? event.args[0] : null;
  }

  // -------------------------------------------------------
  // Governance Settings
  // -------------------------------------------------------
  describe("Governance Settings", function () {
    it("Should have the correct voting delay", async function () {
      expect(await governor.votingDelay()).to.equal(VOTING_DELAY);
    });

    it("Should have the correct voting period", async function () {
      expect(await governor.votingPeriod()).to.equal(VOTING_PERIOD);
    });

    it("Should have the correct proposal threshold", async function () {
      expect(await governor.proposalThreshold()).to.equal(
        ethers.parseEther("1000")
      );
    });

    it("Should have 4% quorum", async function () {
      const supply = await governanceToken.totalSupply();
      const currentBlock = await ethers.provider.getBlockNumber();
      const quorum = await governor.quorum(currentBlock - 1);
      const expectedQuorum = (supply * 4n) / 100n;
      expect(quorum).to.equal(expectedQuorum);
    });
  });

  // -------------------------------------------------------
  // Requirement #5: Proposal Threshold
  // -------------------------------------------------------
  describe("Proposal Threshold (Requirement #5)", function () {
    it("Allows proposals from addresses with enough tokens", async function () {
      // proposer has 5000 tokens, threshold is 1000
      await expect(createProposal(proposer)).to.not.be.reverted;
    });

    it("Rejects proposals from addresses below threshold", async function () {
      // voter3 has 2000 tokens, but let's create a new address with < 1000 tokens
      const [, , , , , lowBalanceUser] = await ethers.getSigners();
      await governanceToken.mint(lowBalanceUser.address, ethers.parseEther("500"));
      await governanceToken.connect(lowBalanceUser).delegate(lowBalanceUser.address);
      await mine(1);

      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("name")];

      await expect(
        governor
          .connect(lowBalanceUser)
          .proposeWithType(targets, values, calldatas, "Low balance proposal", VotingType.Standard)
      ).to.be.reverted;
    });
  });

  // -------------------------------------------------------
  // Requirement #6 & #7: Proposal Lifecycle & Voting Period
  // -------------------------------------------------------
  describe("Proposal Lifecycle (Requirements #6, #7)", function () {
    it("New proposal starts as Pending", async function () {
      const proposalId = await createProposal(proposer);
      expect(await governor.state(proposalId)).to.equal(ProposalState.Pending);
    });

    it("Becomes Active after voting delay", async function () {
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + 1);
      expect(await governor.state(proposalId)).to.equal(ProposalState.Active);
    });

    it("Cannot vote before voting period starts", async function () {
      const proposalId = await createProposal(proposer);
      // Still in Pending state (voting delay not passed)
      await expect(
        governor.connect(voter1).castVote(proposalId, 1)
      ).to.be.revertedWithCustomError(governor, "GovernorUnexpectedProposalState");
    });

    it("Cannot vote after voting period ends", async function () {
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + Number(VOTING_PERIOD) + 2);

      await expect(
        governor.connect(voter1).castVote(proposalId, 1)
      ).to.be.revertedWithCustomError(governor, "GovernorUnexpectedProposalState");
    });

    it("Proposal is Defeated when quorum not met", async function () {
      // Mine initial blocks to ensure fresh delegation checkpoints
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + 1);

      // Cast very few votes (voter3 = 2000, but quorum requires 4% of ~122000 = ~4880 tokens)
      await governor.connect(voter3).castVote(proposalId, 1); // 2000 GOV
      await mine(Number(VOTING_PERIOD) + 1);

      expect(await governor.state(proposalId)).to.equal(ProposalState.Defeated);
    });

    it("Proposal Succeeded when quorum met and majority For", async function () {
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + 1);

      // voter1 = 10000 votes, meets quorum and majority
      await governor.connect(voter1).castVote(proposalId, 1); // For

      await mine(Number(VOTING_PERIOD) + 1);
      expect(await governor.state(proposalId)).to.equal(ProposalState.Succeeded);
    });
  });

  // -------------------------------------------------------
  // Requirement #8: Standard Voting (1 token = 1 vote)
  // -------------------------------------------------------
  describe("Standard Voting Mechanism (Requirement #8)", function () {
    it("Votes are proportional to token balance (1:1)", async function () {
      const proposalId = await createProposal(proposer, "Standard vote test", VotingType.Standard);
      await mine(Number(VOTING_DELAY) + 1);

      await governor.connect(voter1).castVote(proposalId, 1); // For
      await governor.connect(voter2).castVote(proposalId, 0); // Against

      const [againstVotes, forVotes] = await governor.proposalVotes(proposalId);
      expect(forVotes).to.equal(ethers.parseEther("10000"));
      expect(againstVotes).to.equal(ethers.parseEther("5000"));
    });

    it("Emits VoteCast event", async function () {
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + 1);

      await expect(
        governor.connect(voter1).castVote(proposalId, 1)
      ).to.emit(governor, "VoteCast");
    });

    it("Prevents double voting", async function () {
      const proposalId = await createProposal(proposer);
      await mine(Number(VOTING_DELAY) + 1);

      await governor.connect(voter1).castVote(proposalId, 1);
      await expect(
        governor.connect(voter1).castVote(proposalId, 1)
      ).to.be.revertedWithCustomError(governor, "GovernorAlreadyCastVote");
    });
  });

  // -------------------------------------------------------
  // Requirement #9: Quadratic Voting
  // -------------------------------------------------------
  describe("Quadratic Voting Mechanism (Requirement #9)", function () {
    it("Quadratic voting power = sqrt(tokens committed)", async function () {
      const proposalId = await createProposal(
        proposer,
        "Quadratic proposal",
        VotingType.Quadratic
      );
      await mine(Number(VOTING_DELAY) + 1);

      // Commit 10000 tokens => sqrt(10000) = 100 votes
      const tokensCost = ethers.parseEther("10000");
      await governor
        .connect(voter1)
        .castQuadraticVote(proposalId, 1, tokensCost, "For");

      const [, forVotes] = await governor.proposalVotes(proposalId);
      // sqrt(10000 * 10^18) = sqrt(10000) * 10^9
      expect(forVotes).to.equal(100n * 10n ** 9n);
    });

    it("Rejects quadratic vote if insufficient token balance", async function () {
      const proposalId = await createProposal(
        proposer,
        "Quadratic not enough",
        VotingType.Quadratic
      );
      await mine(Number(VOTING_DELAY) + 1);

      // voter3 only has 2000 tokens, but tries to commit 20000
      const tokensCost = ethers.parseEther("20000");
      await expect(
        governor
          .connect(voter3)
          .castQuadraticVote(proposalId, 1, tokensCost, "Overcommit")
      ).to.be.revertedWith("MyGovernor: insufficient voting power for quadratic vote");
    });

    it("Rejects standard castVote on quadratic proposal", async function () {
      const proposalId = await createProposal(
        proposer,
        "Quadratic, no direct vote",
        VotingType.Quadratic
      );
      await mine(Number(VOTING_DELAY) + 1);

      await expect(
        governor.connect(voter1).castVote(proposalId, 1)
      ).to.be.revertedWith("MyGovernor: use castQuadraticVote for quadratic proposals");
    });

    it("Prevents double voting in quadratic mode", async function () {
      const proposalId = await createProposal(
        proposer,
        "Quadratic double vote",
        VotingType.Quadratic
      );
      await mine(Number(VOTING_DELAY) + 1);

      await governor
        .connect(voter1)
        .castQuadraticVote(proposalId, 1, ethers.parseEther("100"), "First vote");

      await expect(
        governor
          .connect(voter1)
          .castQuadraticVote(proposalId, 1, ethers.parseEther("100"), "Second vote")
      ).to.be.revertedWith("MyGovernor: vote already cast");
    });

    it("Emits QuadraticVoteCast event", async function () {
      const proposalId = await createProposal(
        proposer,
        "Quadratic event test",
        VotingType.Quadratic
      );
      await mine(Number(VOTING_DELAY) + 1);

      await expect(
        governor
          .connect(voter1)
          .castQuadraticVote(proposalId, 1, ethers.parseEther("100"), "")
      ).to.emit(governor, "QuadraticVoteCast");
    });

    it("sqrt helper function works correctly", async function () {
      expect(await governor.sqrt(0)).to.equal(0);
      expect(await governor.sqrt(1)).to.equal(1);
      expect(await governor.sqrt(4)).to.equal(2);
      expect(await governor.sqrt(9)).to.equal(3);
      expect(await governor.sqrt(100)).to.equal(10);
      expect(await governor.sqrt(10000)).to.equal(100);
    });
  });

  // -------------------------------------------------------
  // Requirement #10: Snapshot-based Voting Power
  // -------------------------------------------------------
  describe("Vote Power Snapshot (Requirement #10)", function () {
    it("Token transfers after proposal do not affect voting power", async function () {
      const proposalId = await createProposal(proposer, "Snapshot test");
      const snapshotBlock = Number(await governor.proposalSnapshot(proposalId));

      // Ensure the snapshot block is in the past before reading past votes
      const currentBlock = await ethers.provider.getBlockNumber();
      if (currentBlock <= snapshotBlock) {
        await mine(snapshotBlock - currentBlock + 1);
      }

      // voter1 transfers all tokens AFTER proposal creation
      await governanceToken
        .connect(voter1)
        .transfer(voter2.address, ethers.parseEther("10000"));
      await mine(1);

      // voter1 should still have voting power from snapshot
      const powerAtSnapshot = await governanceToken.getPastVotes(
        voter1.address,
        snapshotBlock - 1
      );
      expect(powerAtSnapshot).to.equal(ethers.parseEther("10000"));

      // voter1 can still vote
      await mine(Number(VOTING_DELAY));
      await governor.connect(voter1).castVote(proposalId, 1);

      const [, forVotes] = await governor.proposalVotes(proposalId);
      expect(forVotes).to.equal(ethers.parseEther("10000"));
    });
  });

  // -------------------------------------------------------
  // Requirement #11: Quorum
  // -------------------------------------------------------
  describe("Quorum Requirement (Requirement #11)", function () {
    it("Proposal fails if For votes dont meet quorum", async function () {
      const proposalId = await createProposal(proposer, "Quorum test failing");
      await mine(Number(VOTING_DELAY) + 1);

      // voter3 = 2000 tokens, quorum ~4880 GOV
      await governor.connect(voter3).castVote(proposalId, 1);
      await mine(Number(VOTING_PERIOD) + 1);

      expect(await governor.state(proposalId)).to.equal(ProposalState.Defeated);
    });

    it("Proposal succeeds when For votes meet quorum", async function () {
      const proposalId = await createProposal(proposer, "Quorum test passing");
      await mine(Number(VOTING_DELAY) + 1);

      // voter1 = 10000 tokens (> quorum ~4880 GOV)
      await governor.connect(voter1).castVote(proposalId, 1);
      await mine(Number(VOTING_PERIOD) + 1);

      expect(await governor.state(proposalId)).to.equal(ProposalState.Succeeded);
    });

    it("Proposal is Defeated if only abstain votes are cast", async function () {
      const proposalId = await createProposal(proposer, "Abstain quorum test");
      await mine(Number(VOTING_DELAY) + 1);

      await governor.connect(voter1).castVote(proposalId, 2); // Abstain
      await governor.connect(voter2).castVote(proposalId, 2); // Abstain
      await mine(Number(VOTING_PERIOD) + 1);

      expect(await governor.state(proposalId)).to.equal(ProposalState.Defeated);
    });
  });

  // -------------------------------------------------------
  // Requirement #12: Events
  // -------------------------------------------------------
  describe("Events (Requirement #12)", function () {
    it("Emits ProposalCreated on new proposal", async function () {
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("name")];
      const description = "Event test proposal";

      await expect(
        governor
          .connect(proposer)
          .proposeWithType(targets, values, calldatas, description, VotingType.Standard)
      ).to.emit(governor, "ProposalCreated");
    });

    it("Emits VoteCast when vote is cast", async function () {
      const proposalId = await createProposal(proposer, "VoteCast event test");
      await mine(Number(VOTING_DELAY) + 1);

      await expect(
        governor.connect(voter1).castVoteWithReason(proposalId, 1, "For")
      ).to.emit(governor, "VoteCast");
    });

    it("Emits ProposalExecuted on execution", async function () {
      const proposalDescription = "Execute me";
      const targets = [await governanceToken.getAddress()];
      const values = [0];
      const calldatas = [governanceToken.interface.encodeFunctionData("name")];

      const proposeTx = await governor
        .connect(proposer)
        .proposeWithType(targets, values, calldatas, proposalDescription, VotingType.Standard);
      const receipt = await proposeTx.wait();
      const event = receipt.logs.find(
        (log) => log.fragment && log.fragment.name === "ProposalCreated"
      );
      const proposalId = event.args[0];

      await mine(Number(VOTING_DELAY) + 1);
      await governor.connect(voter1).castVote(proposalId, 1);
      await mine(Number(VOTING_PERIOD) + 1);

      // Queue
      const descriptionHash = ethers.id(proposalDescription);
      await governor.queue(targets, values, calldatas, descriptionHash);

      // Wait for timelock
      await time.increase(MIN_DELAY + 1);

      // Execute
      await expect(
        governor.execute(targets, values, calldatas, descriptionHash)
      ).to.emit(governor, "ProposalExecuted");
    });
  });

  // -------------------------------------------------------
  // Abstain Voting
  // -------------------------------------------------------
  describe("Abstain Voting", function () {
    it("Abstain votes are tracked but dont count toward For/Against", async function () {
      const proposalId = await createProposal(proposer, "Abstain test");
      await mine(Number(VOTING_DELAY) + 1);

      await governor.connect(voter1).castVote(proposalId, 2); // Abstain
      await governor.connect(voter2).castVote(proposalId, 2); // Abstain

      const [againstVotes, forVotes, abstainVotes] = await governor.proposalVotes(proposalId);
      expect(forVotes).to.equal(0);
      expect(againstVotes).to.equal(0);
      expect(abstainVotes).to.equal(
        ethers.parseEther("10000") + ethers.parseEther("5000")
      );
    });
  });
});
