require("@nomicfoundation/hardhat-toolbox");

const { DEPLOYER_PRIVATE_KEY, BSC_RPC_URL, BSCSCAN_API_KEY } = process.env;

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: "paris",
    },
  },
  networks: {
    // DEPLOY_DRY_RUN=1 makes the in-process network report BNB Chain's id, so the deploy
    // script can be rehearsed without sending anything.
    hardhat: process.env.DEPLOY_DRY_RUN ? { chainId: 56 } : {},
    bsc: {
      url: BSC_RPC_URL || "https://bsc-dataseed.bnbchain.org",
      chainId: 56,
      accounts: DEPLOYER_PRIVATE_KEY ? [DEPLOYER_PRIVATE_KEY] : [],
    },
  },
  etherscan: { apiKey: BSCSCAN_API_KEY || "" },
};
