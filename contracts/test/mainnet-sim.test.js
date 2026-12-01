// Opt-in: simulates the registry against the real Agent ID token on BNB Chain using
// eth_call with a state override. Read-only: sends no transaction and deploys nothing.
// Run with: BSC_LIVE=1 npx hardhat test test/mainnet-sim.test.js
// Add REGISTRY_ADDRESS=0x... to run the same checks against the deployed registry instead
// of a simulated copy.
const { expect } = require("chai");
const hre = require("hardhat");
const { ethers } = require("ethers");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";
const LIVE_REGISTRY = process.env.REGISTRY_ADDRESS;
// Where the simulated registry lives, or the deployed one when REGISTRY_ADDRESS is set.
const SCRATCH = LIVE_REGISTRY || "0x00000000000000000000000000000000A6e971A0";
const NON_HOLDER = "0x000000000000000000000000000000000000dEaD";
const TRANSFER = ethers.id("Transfer(address,address,uint256)");
const RPCS = (process.env.BSC_RPC_URL ? [process.env.BSC_RPC_URL] : []).concat([
  "https://bsc-rpc.publicnode.com",
  "https://bsc-dataseed.bnbchain.org",
  "https://bsc-dataseed1.bnbchain.org",
]);

async function firstWorking(fn) {
  let lastError;
  for (const url of RPCS) {
    try {
      return await fn(new ethers.JsonRpcProvider(url, 56, { staticNetwork: true }));
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Run one RPC request, rotating endpoints and backing off when public RPCs rate-limit. */
async function withRetry(fn, attempts = 6) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    const url = RPCS[i % RPCS.length];
    try {
      return await fn(new ethers.JsonRpcProvider(url, 56, { staticNetwork: true }));
    } catch (err) {
      lastError = err;
      await sleep(500 * 2 ** Math.floor(i / RPCS.length));
    }
  }
  throw lastError;
}

/** Find an address that currently holds an Agent ID, from recent mint/transfer logs. */
async function findHolder() {
  if (process.env.AGENT_ID_HOLDER) return ethers.getAddress(process.env.AGENT_ID_HOLDER);
  const balanceOf = (provider, who) =>
    new ethers.Contract(AGENT_ID, ["function balanceOf(address) view returns (uint256)"], provider).balanceOf(who);
  const head = await withRetry((p) => p.getBlockNumber());
  const step = 2_000;
  for (let to = head; to > head - 200_000; to -= step) {
    const logs = await withRetry((p) =>
      p.getLogs({ address: AGENT_ID, topics: [TRANSFER], fromBlock: to - step + 1, toBlock: to }),
    );
    for (const log of logs.reverse()) {
      const recipient = ethers.getAddress("0x" + log.topics[2].slice(26));
      if (recipient !== ethers.ZeroAddress && (await withRetry((p) => balanceOf(p, recipient))) > 0n) return recipient;
    }
  }
  throw new Error("No recent Agent ID holder found in logs");
}

(process.env.BSC_LIVE ? describe : describe.skip)("AgentKeyRegistry against the real Agent ID token (simulated)", function () {
  this.timeout(180_000);
  let registry, runtimeCode, holder;

  // Raw JSON-RPC so that a revert is returned as data, not retried on the next endpoint.
  const simulate = async (from, data) => {
    const body = JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ from, to: SCRATCH, data }, "latest", ...(LIVE_REGISTRY ? [] : [{ [SCRATCH]: { code: runtimeCode } }])],
    });
    let lastError;
    for (const url of RPCS) {
      try {
        const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body });
        const json = await res.json();
        if (json.result !== undefined) return { result: json.result };
        if (json.error?.data) return { revert: json.error.data };
        lastError = new Error(JSON.stringify(json.error));
      } catch (err) {
        lastError = err;
      }
    }
    throw lastError;
  };

  before(async () => {
    // Deployed locally only to obtain runtime bytecode with the real token address embedded.
    registry = await hre.ethers.deployContract("AgentKeyRegistry", [AGENT_ID]);
    runtimeCode = await hre.ethers.provider.getCode(registry.target);
    holder = await findHolder();
    console.log(`      using Agent ID holder ${holder}${LIVE_REGISTRY ? `, deployed registry ${LIVE_REGISTRY}` : ""}`);
  });

  const registerData = async () => {
    const now = await firstWorking(async (p) => (await p.getBlock("latest")).timestamp);
    return registry.interface.encodeFunctionData("registerKey", [ethers.id("agentlane-sim"), now + 7 * 86400]);
  };

  if (LIVE_REGISTRY) {
    it("runs the same bytecode as this repository", async () => {
      const live = await firstWorking((p) => p.getCode(LIVE_REGISTRY));
      expect(live).to.equal(runtimeCode);
    });
  }

  it("points at the real token", async () => {
    const { result: out } = await simulate(NON_HOLDER, registry.interface.encodeFunctionData("AGENT_ID"));
    expect(ethers.getAddress("0x" + out.slice(26))).to.equal(ethers.getAddress(AGENT_ID));
  });

  it("lets a real Agent ID holder register a key", async () => {
    expect(await simulate(holder, await registerData())).to.deep.equal({ result: "0x" });
  });

  it("rejects an address without an Agent ID", async () => {
    const { revert } = await simulate(NON_HOLDER, await registerData());
    expect(revert).to.equal(registry.interface.getError("NotAgentIdHolder").selector);
  });

  it("reports an unknown key as invalid", async () => {
    const { result: out } = await simulate(NON_HOLDER, registry.interface.encodeFunctionData("isValid", [ethers.id("unknown")]));
    const [valid, owner] = registry.interface.decodeFunctionResult("isValid", out);
    expect(valid).to.equal(false);
    expect(owner).to.equal(ethers.ZeroAddress);
  });
});
