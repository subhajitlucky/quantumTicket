const { ethers, network } = require("hardhat");
const { assertDeployNetwork } = require("./network-policy");
const { resolveNewOwner } = require("./ownership");

async function main() {
  console.log("🚀 Deploying QuantumTicket contract...");

  // Fail closed before reading keys or broadcasting. Mainnet is blocked by
  // default because the deployer key becomes the contract owner (secp256k1
  // ECDSA, not post-quantum).
  const decision = await assertDeployNetwork(ethers.provider, {
    operation: "QuantumTicket deployment"
  });
  if (decision.warning) {
    console.warn(`SECURITY WARNING: ${decision.warning}`);
  }

  const [deployer] = await ethers.getSigners();
  const balance = await ethers.provider.getBalance(deployer.address);

  console.log("Network:", network.name, `(chain ${decision.chainId.toString()})`);
  console.log("Deploying with account:", deployer.address);
  console.log("Account balance:", ethers.formatEther(balance), "ETH");

  if (process.env.NEW_OWNER) {
    // Validate the planned owner early. Do not auto-transfer: the operator
    // should verify the deployment before changing ownership.
    const plannedOwner = resolveNewOwner(process.env.NEW_OWNER, deployer.address);
    console.log("Planned owner after transfer:", plannedOwner);
  } else {
    console.warn(
      "WARNING: NEW_OWNER is not set. The deployer key will own the contract. Transfer ownership to a multisig/hardware wallet immediately after deployment."
    );
  }

  if (balance === 0n) {
    throw new Error("Deployer has no ETH on this network. Fund the deployer account before deploying.");
  }

  const QuantumTicket = await ethers.getContractFactory("QuantumTicket");
  const quantumTicket = await QuantumTicket.deploy();
  await quantumTicket.waitForDeployment();

  const contractAddress = await quantumTicket.getAddress();
  const finalBalance = await ethers.provider.getBalance(deployer.address);

  console.log("\n✅ QuantumTicket deployed to:", contractAddress);
  console.log("💰 Remaining balance:", ethers.formatEther(finalBalance), "ETH");
  console.log("📝 Contract name:", await quantumTicket.name());
  console.log("📝 Contract symbol:", await quantumTicket.symbol());
  console.log("📝 Contract owner:", await quantumTicket.owner());

  console.log("\nNext steps:");
  console.log(`1. Update VITE_CONTRACT_ADDRESS in Vercel and locally: ${contractAddress}`);
  if (network.name === "sepolia") {
    console.log(`2. Verify on Etherscan: npx hardhat verify --network ${network.name} ${contractAddress}`);
  } else {
    console.log("2. Verify on Etherscan after deploying to a public network");
  }
  console.log("3. Transfer ownership to a multisig/hardware wallet:");
  console.log(
    `   CONTRACT_ADDRESS=${contractAddress} NEW_OWNER=0x... npx hardhat run scripts/transfer-ownership.js --network ${network.name}`
  );
  console.log(
    `4. Seed demo events: CONTRACT_ADDRESS=${contractAddress} npx hardhat run scripts/seed-demo-events.js --network ${network.name}`
  );
  if (network.name === "sepolia") {
    console.log(`5. View: https://sepolia.etherscan.io/address/${contractAddress}`);
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
