// Local end-to-end helper: deploys a mock Agent ID and the registry to a running
// `npx hardhat node`, marks the first account as a holder, and prints the addresses.
const hre = require("hardhat");

async function main() {
  const [holder] = await hre.ethers.getSigners();
  const agentId = await hre.ethers.deployContract("MockAgentId");
  await agentId.waitForDeployment();
  await (await agentId.setHolder(holder.address, true)).wait();
  const registry = await hre.ethers.deployContract("AgentKeyRegistry", [agentId.target]);
  await registry.waitForDeployment();
  console.log(JSON.stringify({ registry: registry.target, agentId: agentId.target, holder: holder.address }));
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
