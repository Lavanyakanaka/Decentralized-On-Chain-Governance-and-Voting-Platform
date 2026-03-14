/**
 * Interaction script for demonstrating the governance platform functionality.
 * Run with: npx hardhat run scripts/interact.js --network localhost
 *
 * Prerequisites: Run deploy.js first, then start hardhat node.
 */
const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer, voter1, voter2, voter3] = await ethers.getSigners();

  // Load deployment info
  const deploymentPath = path.join(__dirname, "../deployments/deployment.json");
  if (!fs.existsSync(deploymentPath)) {
    throw new Error("Please run deploy.js first!");
  }

  const deployment = JSON.parse(fs.readFileSync(deploymentPath, "utf8"));
  console.log("Loaded deployment:", deployment);

  const governanceToken = await ethers.getContractAt(
    "GovernanceToken",
    deployment.contracts.GovernanceToken
  );
  const governor = await ethers.getContractAt(
    "MyGovernor",
    deployment.contracts.MyGovernor
  );

  console.log("\n=== Governance Interaction Demo ===\n");

  // -------------------------------------------------------
  // 1. Distribute tokens to voters
  // -------------------------------------------------------
  console.log("1. Distributing tokens to voters...");
  await governanceToken.mint(voter1.address, ethers.parseEther("10000"));
  await governanceToken.mint(voter2.address, ethers.parseEther("5000"));
  await governanceToken.mint(voter3.address, ethers.parseEther("2000"));
  console.log("  Voter1:", ethers.formatEther(await governanceToken.balanceOf(voter1.address)), "GOV");
  console.log("  Voter2:", ethers.formatEther(await governanceToken.balanceOf(voter2.address)), "GOV");
  console.log("  Voter3:", ethers.formatEther(await governanceToken.balanceOf(voter3.address)), "GOV");

  // -------------------------------------------------------
  // 2. Delegate voting power
  // -------------------------------------------------------
  console.log("\n2. Delegating voting power...");
  await governanceToken.connect(voter1).delegate(voter1.address);
  await governanceToken.connect(voter2).delegate(voter2.address);
  await governanceToken.connect(voter3).delegate(voter3.address);
  console.log("  ✓ All voters delegated to themselves");

  // Wait a block for snapshot to be ready
  await ethers.provider.send("evm_mine", []);

  console.log(
    "  Voter1 votes:",
    ethers.formatEther(await governanceToken.getVotes(voter1.address))
  );

  // -------------------------------------------------------
  // 3. Create a standard voting proposal
  // -------------------------------------------------------
  console.log("\n3. Creating a standard voting proposal...");
  const proposalDescription = "Standard Proposal: Increase protocol fee to 0.5%";
  const encodedCall = governor.interface.encodeFunctionData("setVotingDelay", [2]);

  const proposeTx = await governor
    .connect(deployer)
    .proposeWithType(
      [await governor.getAddress()],
      [0],
      [encodedCall],
      proposalDescription,
      0 // Standard
    );
  const proposeReceipt = await proposeTx.wait();
  const proposalCreatedEvent = proposeReceipt.logs.find(
    (log) => log.fragment && log.fragment.name === "ProposalCreated"
  );

  // Get proposalId from event
  const proposalId = proposalCreatedEvent
    ? proposalCreatedEvent.args[0]
    : await governor.hashProposal(
        [await governor.getAddress()],
        [0],
        [encodedCall],
        ethers.id(proposalDescription)
      );

  console.log("  ✓ Proposal created with ID:", proposalId.toString());
  console.log("  Status: Pending");

  // -------------------------------------------------------
  // 4. Fast-forward past voting delay
  // -------------------------------------------------------
  console.log("\n4. Fast-forwarding past voting delay...");
  await ethers.provider.send("evm_mine", []);
  await ethers.provider.send("evm_mine", []);
  console.log("  Status:", getStateName(await governor.state(proposalId)));

  // -------------------------------------------------------
  // 5. Cast votes
  // -------------------------------------------------------
  console.log("\n5. Casting votes...");
  await governor.connect(voter1).castVoteWithReason(proposalId, 1, "For the fee increase");
  await governor.connect(voter2).castVoteWithReason(proposalId, 0, "Against the fee increase");
  await governor.connect(voter3).castVoteWithReason(proposalId, 2, "Abstaining");
  console.log("  ✓ Votes cast");

  const [, forVotes, againstVotes, abstainVotes] = await governor.proposalVotes(proposalId);
  console.log("  For:", ethers.formatEther(forVotes), "GOV");
  console.log("  Against:", ethers.formatEther(againstVotes), "GOV");
  console.log("  Abstain:", ethers.formatEther(abstainVotes), "GOV");

  console.log("\n=== Demo Complete ===");
}

function getStateName(stateNum) {
  const states = ["Pending", "Active", "Canceled", "Defeated", "Succeeded", "Queued", "Expired", "Executed"];
  return states[stateNum] || "Unknown";
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
