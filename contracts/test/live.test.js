// Opt-in: read-only check that the real Agent ID token on BNB Chain exposes the one
// function the registry depends on. Sends no transactions.
// Run with: BSC_LIVE=1 npx hardhat test test/live.test.js
const { expect } = require("chai");
const { ethers } = require("ethers");

const AGENT_ID = "0x60b9262456de011f7d15a54cdd8c48baaa8b022f";

(process.env.BSC_LIVE ? describe : describe.skip)("Agent ID token on BNB Chain (read-only)", function () {
  this.timeout(60_000);

  it("is deployed, is the expected token, and answers balanceOf", async () => {
    const provider = new ethers.JsonRpcProvider(process.env.BSC_RPC_URL || "https://bsc-dataseed.bnbchain.org", 56, {
      staticNetwork: true,
    });
    expect(await provider.getCode(AGENT_ID)).to.not.equal("0x");
    const token = new ethers.Contract(
      AGENT_ID,
      ["function name() view returns (string)", "function symbol() view returns (string)", "function balanceOf(address) view returns (uint256)"],
      provider,
    );
    expect(await token.name()).to.equal("SPACE ID Agent ID");
    expect(await token.symbol()).to.equal("AI");
    expect(await token.balanceOf("0x000000000000000000000000000000000000dEaD")).to.equal(0n);
  });
});
