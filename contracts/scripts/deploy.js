// Deploys AgentKeyRegistry to BNB Chain and verifies it on BscScan.
//
// Real:      DEPLOYER_PRIVATE_KEY=... BSCSCAN_API_KEY=... npx hardhat run scripts/deploy.js --network bsc
// Rehearsal: DEPLOY_DRY_RUN=1 npx hardhat run scripts/deploy.js
//            Runs the same steps on a throwaway in-process chain, sends nothing, and prints
//            the gas the real deployment will need.
const hre = require("hardhat");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const MAINNET_RPC = process.env.BSC_RPC_URL || "https://bsc-dataseed.bnbchain.org";

async function main() {
  const dryRun = hre.network.name === "hardhat";
  if (dryRun && !process.env.DEPLOY_DRY_RUN) {
    throw new Error("No network selected. Use --network bsc, or DEPLOY_DRY_RUN=1 for a rehearsal.");
  }
  const { ethers } = hre;

  const { chainId } = await ethers.provider.getNetwork();
  if (chainId !== 56n) throw new Error(`Expected BNB Chain (56), got chain ${chainId}`);

  if (dryRun) {
    // The throwaway chain has no Agent ID token; put a stand-in at its address.
    const mock = await ethers.deployContract("MockAgentId");
    await hre.network.provider.send("hardhat_setCode", [AGENT_ID, await ethers.provider.getCode(mock.target)]);
  }
  if ((await ethers.provider.getCode(AGENT_ID)) === "0x") {
    throw new Error("Agent ID contract not found at expected address");
  }

  const [deployer] = await ethers.getSigners();
  if (!deployer) throw new Error("No deployer account. Set DEPLOYER_PRIVATE_KEY.");
  const balance = await ethers.provider.getBalance(deployer.address);
  console.log(`Deployer ${deployer.address}${dryRun ? " (throwaway)" : `, balance ${ethers.formatEther(balance)} BNB`}`);

  const registry = await ethers.deployContract("AgentKeyRegistry", [AGENT_ID]);
  await registry.waitForDeployment();
  const receipt = await registry.deploymentTransaction().wait(dryRun ? 1 : 5);
  if ((await registry.AGENT_ID()) !== ethers.getAddress(AGENT_ID)) throw new Error("Deployed registry points at the wrong token");
  console.log(`AgentKeyRegistry deployed at ${registry.target} (gas used ${receipt.gasUsed})`);

  if (dryRun) {
    const gasPrice = (await new ethers.JsonRpcProvider(MAINNET_RPC, 56, { staticNetwork: true }).getFeeData()).gasPrice;
    console.log(`Rehearsal only: nothing was sent to BNB Chain.`);
    console.log(`At the current mainnet gas price the deployment costs about ${ethers.formatEther(receipt.gasUsed * gasPrice)} BNB.`);
    return;
  }
  await hre.run("verify:verify", { address: registry.target, constructorArguments: [AGENT_ID] });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
