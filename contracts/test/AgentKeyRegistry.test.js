const { expect } = require("chai");
const { ethers } = require("hardhat");
const { time, loadFixture } = require("@nomicfoundation/hardhat-network-helpers");

const DAY = 24 * 60 * 60;
const key = (n) => ethers.zeroPadValue(ethers.toBeHex(n), 32);

describe("AgentKeyRegistry", () => {
  async function deploy() {
    const [holder, other, outsider] = await ethers.getSigners();
    const agentId = await (await ethers.getContractFactory("MockAgentId")).deploy();
    await agentId.setHolder(holder.address, true);
    await agentId.setHolder(other.address, true);
    const registry = await (await ethers.getContractFactory("AgentKeyRegistry")).deploy(agentId.target);
    return { registry, agentId, holder, other, outsider };
  }
  const inDays = async (d) => (await time.latest()) + d * DAY;

  it("rejects a zero Agent ID address", async () => {
    const f = await ethers.getContractFactory("AgentKeyRegistry");
    await expect(f.deploy(ethers.ZeroAddress)).to.be.revertedWithCustomError(f, "ZeroAddress");
  });

  it("registers a key for an Agent ID holder", async () => {
    const { registry, holder } = await loadFixture(deploy);
    const exp = await inDays(7);
    await expect(registry.registerKey(key(1), exp))
      .to.emit(registry, "KeyRegistered")
      .withArgs(key(1), holder.address, exp);
    const [valid, owner, expiresAt] = await registry.isValid(key(1));
    expect(valid).to.equal(true);
    expect(owner).to.equal(holder.address);
    expect(expiresAt).to.equal(exp);
    expect((await registry.keysOf(holder.address))[0]).to.equal(key(1));
  });

  it("rejects callers without an Agent ID", async () => {
    const { registry, outsider } = await loadFixture(deploy);
    await expect(registry.connect(outsider).registerKey(key(1), await inDays(1)))
      .to.be.revertedWithCustomError(registry, "NotAgentIdHolder");
  });

  it("rejects the zero key", async () => {
    const { registry } = await loadFixture(deploy);
    await expect(registry.registerKey(ethers.ZeroHash, await inDays(1)))
      .to.be.revertedWithCustomError(registry, "ZeroKey");
  });

  it("rejects expiry in the past, now, or beyond MAX_TTL", async () => {
    const { registry } = await loadFixture(deploy);
    const now = await time.latest();
    await expect(registry.registerKey(key(1), now - 1)).to.be.revertedWithCustomError(registry, "InvalidExpiry");
    await time.setNextBlockTimestamp(now + 10);
    await expect(registry.registerKey(key(1), now + 10)).to.be.revertedWithCustomError(registry, "InvalidExpiry");
    await time.setNextBlockTimestamp(now + 20);
    await expect(registry.registerKey(key(1), now + 20 + 30 * DAY + 1))
      .to.be.revertedWithCustomError(registry, "InvalidExpiry");
    await time.setNextBlockTimestamp(now + 30);
    await registry.registerKey(key(1), now + 30 + 30 * DAY); // exactly MAX_TTL is allowed
  });

  it("never lets a key be registered twice, even by another holder or after expiry", async () => {
    const { registry, other } = await loadFixture(deploy);
    await registry.registerKey(key(1), await inDays(1));
    await expect(registry.connect(other).registerKey(key(1), await inDays(1)))
      .to.be.revertedWithCustomError(registry, "KeyAlreadyRegistered");
    await time.increase(2 * DAY);
    await expect(registry.registerKey(key(1), await inDays(1)))
      .to.be.revertedWithCustomError(registry, "KeyAlreadyRegistered");
  });

  it("caps live keys at two and frees slots on expiry or revocation", async () => {
    const { registry } = await loadFixture(deploy);
    await registry.registerKey(key(1), await inDays(1));
    await registry.registerKey(key(2), await inDays(5));
    await expect(registry.registerKey(key(3), await inDays(5)))
      .to.be.revertedWithCustomError(registry, "TooManyActiveKeys");

    await time.increase(2 * DAY); // key 1 expires
    await registry.registerKey(key(3), await inDays(5));
    expect((await registry.isValid(key(1)))[0]).to.equal(false);
    expect((await registry.isValid(key(2)))[0]).to.equal(true);
    expect((await registry.isValid(key(3)))[0]).to.equal(true);

    await registry.revokeKey(key(2));
    await registry.registerKey(key(4), await inDays(5));
    expect((await registry.isValid(key(4)))[0]).to.equal(true);
  });

  it("only lets the owner revoke, and only once", async () => {
    const { registry, holder, other } = await loadFixture(deploy);
    await registry.registerKey(key(1), await inDays(1));
    await expect(registry.connect(other).revokeKey(key(1)))
      .to.be.revertedWithCustomError(registry, "NotKeyOwner");
    await expect(registry.revokeKey(key(9))).to.be.revertedWithCustomError(registry, "NotKeyOwner");
    await expect(registry.revokeKey(key(1))).to.emit(registry, "KeyRevoked").withArgs(key(1), holder.address);
    expect((await registry.isValid(key(1)))[0]).to.equal(false);
    await expect(registry.revokeKey(key(1))).to.be.revertedWithCustomError(registry, "AlreadyRevoked");
  });

  it("invalidates a key at expiry", async () => {
    const { registry } = await loadFixture(deploy);
    const exp = await inDays(1);
    await registry.registerKey(key(1), exp);
    await time.increaseTo(exp - 1);
    expect((await registry.isValid(key(1)))[0]).to.equal(true);
    await time.increaseTo(exp);
    expect((await registry.isValid(key(1)))[0]).to.equal(false);
  });

  it("invalidates keys when the owner no longer holds an Agent ID", async () => {
    const { registry, agentId, holder } = await loadFixture(deploy);
    await registry.registerKey(key(1), await inDays(1));
    await agentId.setHolder(holder.address, false);
    expect((await registry.isValid(key(1)))[0]).to.equal(false);
    await agentId.setHolder(holder.address, true);
    expect((await registry.isValid(key(1)))[0]).to.equal(true);
  });

  it("reports unknown keys as invalid with zero owner", async () => {
    const { registry } = await loadFixture(deploy);
    const [valid, owner, expiresAt] = await registry.isValid(key(42));
    expect(valid).to.equal(false);
    expect(owner).to.equal(ethers.ZeroAddress);
    expect(expiresAt).to.equal(0);
  });

  it("keeps owners' slots independent", async () => {
    const { registry, other } = await loadFixture(deploy);
    await registry.registerKey(key(1), await inDays(1));
    await registry.registerKey(key(2), await inDays(1));
    await registry.connect(other).registerKey(key(3), await inDays(1));
    expect((await registry.isValid(key(3)))[1]).to.equal(other.address);
  });
});
