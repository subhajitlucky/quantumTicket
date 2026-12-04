require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "cancun",
    },
  },
  networks: {
    // Mainnet is intentionally not configured. The deploy, seed, and
    // transfer-ownership scripts also refuse chain 1 unless both
    // ALLOW_MAINNET_DEPLOY and MAINNET_DEPLOY_ACK are set explicitly.
    hardhat: {
      // Use Hardhat's built-in network for testing
    },
    ...(process.env.PRIVATE_KEY && process.env.PRIVATE_KEY !== "your-private-key-here" ? {
    sepolia: {
      url: process.env.SEPOLIA_RPC_URL || "",
        accounts: [process.env.PRIVATE_KEY],
    },
    } : {}),
  },
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY,
  },
};
