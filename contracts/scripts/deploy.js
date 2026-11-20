// Deploys AgentKeyRegistry to BNB Chain and verifies it on BscScan.
// Usage: DEPLOYER_PRIVATE_KEY=... BSCSCAN_API_KEY=... npx hardhat run scripts/deploy.js --network bsc
const hre = require("hardhat");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";

async function main() {
  const { chainId } = await hre.ethers.provider.getNetwork();
  if (chainId !== 56n) throw new Error(`Expected BNB Chain (56), got chain ${chainId}`);

  const code = await hre.ethers.provider.getCode(AGENT_ID);
  if (code === "0x") throw new Error("Agent ID contract not found at expected address");

  const registry = await hre.ethers.deployContract("AgentKeyRegistry", [AGENT_ID]);
  await registry.waitForDeployment();
  console.log("AgentKeyRegistry deployed at", registry.target);

  await registry.deploymentTransaction().wait(5);
  await hre.run("verify:verify", { address: registry.target, constructorArguments: [AGENT_ID] });
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
