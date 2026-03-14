const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

/**
 * Deployment script for the Governance Platform.
 *
 * Deploys in order:
 * 1. GovernanceToken (ERC-20 with ERC20Votes)
 * 2. GovernanceTimelockController
 * 3. MyGovernor (main governance contract)
 * 4. Configures roles on the Timelock
 */
async function main() {
  const [deployer] = await ethers.getSigners();

  console.log("=================================================");
  console.log("Deploying Governance Platform contracts...");
  console.log("Deployer address:", deployer.address);
  console.log(
    "Deployer balance:",
    ethers.formatEther(await ethers.provider.getBalance(deployer.address)),
    "ETH"
  );
  console.log("=================================================\n");

  // -------------------------------------------------------
  // 1. Deploy GovernanceToken
  // -------------------------------------------------------
  console.log("Step 1: Deploying GovernanceToken...");
  const GovernanceToken = await ethers.getContractFactory("GovernanceToken");
  const governanceToken = await GovernanceToken.deploy(deployer.address);
  await governanceToken.waitForDeployment();
  const tokenAddress = await governanceToken.getAddress();
  console.log("  ✓ GovernanceToken deployed to:", tokenAddress);

  // Delegate tokens to self so deployer has voting power
  const delegateTx = await governanceToken.delegate(deployer.address);
  await delegateTx.wait();
  console.log("  ✓ Deployer delegated voting power to self");

  // -------------------------------------------------------
  // 2. Deploy GovernanceTimelockController
  // -------------------------------------------------------
  console.log("\nStep 2: Deploying GovernanceTimelockController...");
  const minDelay = 3600; // 1 hour timelock
  const proposers = []; // Will be set to governor after deploy
  const executors = [ethers.ZeroAddress]; // Anyone can execute
  const admin = deployer.address; // Temporary admin during setup

  const GovernanceTimelockController = await ethers.getContractFactory(
    "GovernanceTimelockController"
  );
  const timelockController = await GovernanceTimelockController.deploy(
    minDelay,
    proposers,
    executors,
    admin
  );
  await timelockController.waitForDeployment();
  const timelockAddress = await timelockController.getAddress();
  console.log("  ✓ GovernanceTimelockController deployed to:", timelockAddress);

  // -------------------------------------------------------
  // 3. Deploy MyGovernor
  // -------------------------------------------------------
  console.log("\nStep 3: Deploying MyGovernor...");
  const MyGovernor = await ethers.getContractFactory("MyGovernor");
  const governor = await MyGovernor.deploy(tokenAddress, timelockAddress);
  await governor.waitForDeployment();
  const governorAddress = await governor.getAddress();
  console.log("  ✓ MyGovernor deployed to:", governorAddress);

  // -------------------------------------------------------
  // 4. Configure TimelockController roles
  // -------------------------------------------------------
  console.log("\nStep 4: Configuring TimelockController roles...");

  const PROPOSER_ROLE = await timelockController.PROPOSER_ROLE();
  const EXECUTOR_ROLE = await timelockController.EXECUTOR_ROLE();
  const CANCELLER_ROLE = await timelockController.CANCELLER_ROLE();
  const DEFAULT_ADMIN_ROLE = await timelockController.DEFAULT_ADMIN_ROLE();

  // Grant PROPOSER_ROLE to Governor (only governor can queue)
  const grantProposerTx = await timelockController.grantRole(
    PROPOSER_ROLE,
    governorAddress
  );
  await grantProposerTx.wait();
  console.log("  ✓ Granted PROPOSER_ROLE to Governor");

  // Grant CANCELLER_ROLE to Governor (governor can also cancel)
  const grantCancellerTx = await timelockController.grantRole(
    CANCELLER_ROLE,
    governorAddress
  );
  await grantCancellerTx.wait();
  console.log("  ✓ Granted CANCELLER_ROLE to Governor");

  // Revoke admin role from deployer (decentralize governance)
  const revokeAdminTx = await timelockController.revokeRole(
    DEFAULT_ADMIN_ROLE,
    deployer.address
  );
  await revokeAdminTx.wait();
  console.log("  ✓ Revoked DEFAULT_ADMIN_ROLE from deployer");

  // -------------------------------------------------------
  // 5. Display governance parameters
  // -------------------------------------------------------
  console.log("\n=================================================");
  console.log("Governance Parameters:");
  console.log(
    "  Voting Delay:",
    (await governor.votingDelay()).toString(),
    "blocks"
  );
  console.log(
    "  Voting Period:",
    (await governor.votingPeriod()).toString(),
    "blocks"
  );
  console.log(
    "  Proposal Threshold:",
    ethers.formatEther(await governor.proposalThreshold()),
    "GOV"
  );
  const latestBlock = await ethers.provider.getBlock("latest");
  console.log(
    "  Quorum (current):",
    ethers.formatEther(await governor.quorum(latestBlock.number - 1)),
    "GOV"
  );
  console.log("  Timelock Delay:", minDelay, "seconds");
  console.log("=================================================\n");

  // -------------------------------------------------------
  // 6. Save deployment info
  // -------------------------------------------------------
  const deploymentInfo = {
    network: (await ethers.provider.getNetwork()).name,
    chainId: (await ethers.provider.getNetwork()).chainId.toString(),
    deployer: deployer.address,
    contracts: {
      GovernanceToken: tokenAddress,
      GovernanceTimelockController: timelockAddress,
      MyGovernor: governorAddress,
    },
    timestamp: new Date().toISOString(),
  };

  const deploymentPath = path.join(__dirname, "../deployments");
  if (!fs.existsSync(deploymentPath)) {
    fs.mkdirSync(deploymentPath, { recursive: true });
  }
  fs.writeFileSync(
    path.join(deploymentPath, "deployment.json"),
    JSON.stringify(deploymentInfo, null, 2)
  );
  console.log("✓ Deployment info saved to deployments/deployment.json");

  // Also write to frontend environment
  const frontendEnvPath = path.join(__dirname, "../frontend/.env.local");
  const envContent = `# Auto-generated by deployment script
NEXT_PUBLIC_GOVERNANCE_TOKEN_ADDRESS=${tokenAddress}
NEXT_PUBLIC_GOVERNOR_ADDRESS=${governorAddress}
NEXT_PUBLIC_TIMELOCK_ADDRESS=${timelockAddress}
NEXT_PUBLIC_CHAIN_ID=${deploymentInfo.chainId}
NEXT_PUBLIC_RPC_URL=http://localhost:8545
NEXT_PUBLIC_NETWORK_NAME=${deploymentInfo.network}
`;

  if (fs.existsSync(path.join(__dirname, "../frontend"))) {
    fs.writeFileSync(frontendEnvPath, envContent);
    console.log("✓ Frontend .env.local updated");
  }

  console.log("\n✅ Deployment complete!");
  console.log("  Token:    ", tokenAddress);
  console.log("  Timelock: ", timelockAddress);
  console.log("  Governor: ", governorAddress);

  return { governanceToken, timelockController, governor };
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("Deployment failed:", error);
    process.exit(1);
  });
