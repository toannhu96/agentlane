// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

/// @notice Minimal view of the Agent ID token (ERC-721, non-transferable).
interface IAgentId {
    function balanceOf(address owner) external view returns (uint256);
}

/// @title AgentKeyRegistry
/// @notice Binds Ed25519 request-signing keys (Web Bot Auth) to Agent ID holders.
/// @dev No owner, no admin, not upgradeable, holds no funds. Nobody can mint,
///      pause, freeze or withdraw anything. A key is controlled only by the
///      address that registered it.
contract AgentKeyRegistry {
    /// @notice Longest lifetime a key may be registered for.
    uint64 public constant MAX_TTL = 30 days;

    /// @notice Keys one address may hold at once (two allows rotation overlap).
    uint256 public constant MAX_KEYS_PER_OWNER = 2;

    /// @notice The Agent ID token contract.
    IAgentId public immutable AGENT_ID;

    struct KeyRecord {
        address owner;
        uint64 registeredAt;
        uint64 expiresAt;
        bool revoked;
    }

    mapping(bytes32 pubKey => KeyRecord) private _records;
    mapping(address owner => bytes32[MAX_KEYS_PER_OWNER]) private _slots;

    event KeyRegistered(bytes32 indexed pubKey, address indexed owner, uint64 expiresAt);
    event KeyRevoked(bytes32 indexed pubKey, address indexed owner);

    error ZeroAddress();
    error ZeroKey();
    error NotAgentIdHolder();
    error KeyAlreadyRegistered();
    error InvalidExpiry();
    error TooManyActiveKeys();
    error NotKeyOwner();
    error AlreadyRevoked();

    constructor(IAgentId agentId) {
        if (address(agentId) == address(0)) revert ZeroAddress();
        AGENT_ID = agentId;
    }

    /// @notice Register an Ed25519 public key for the caller.
    /// @dev The caller must hold an Agent ID. A public key can be registered
    ///      only once, ever; rotate by registering a fresh key. There is no
    ///      on-chain proof of possession: registering a key you cannot sign
    ///      with gains nothing, since verifiers check the HTTP signature.
    /// @param pubKey Raw 32-byte Ed25519 public key.
    /// @param expiresAt Unix time after which the key is invalid.
    function registerKey(bytes32 pubKey, uint64 expiresAt) external {
        if (pubKey == bytes32(0)) revert ZeroKey();
        if (AGENT_ID.balanceOf(msg.sender) == 0) revert NotAgentIdHolder();
        if (_records[pubKey].owner != address(0)) revert KeyAlreadyRegistered();
        if (expiresAt <= block.timestamp || expiresAt > block.timestamp + MAX_TTL) {
            revert InvalidExpiry();
        }

        bytes32[MAX_KEYS_PER_OWNER] storage slots = _slots[msg.sender];
        uint256 free = MAX_KEYS_PER_OWNER;
        for (uint256 i = 0; i < MAX_KEYS_PER_OWNER; ++i) {
            if (!_isLive(_records[slots[i]])) {
                free = i;
                break;
            }
        }
        if (free == MAX_KEYS_PER_OWNER) revert TooManyActiveKeys();

        slots[free] = pubKey;
        _records[pubKey] = KeyRecord({
            owner: msg.sender,
            registeredAt: uint64(block.timestamp),
            expiresAt: expiresAt,
            revoked: false
        });

        emit KeyRegistered(pubKey, msg.sender, expiresAt);
    }

    /// @notice Permanently revoke one of the caller's keys.
    function revokeKey(bytes32 pubKey) external {
        KeyRecord storage record = _records[pubKey];
        if (record.owner != msg.sender) revert NotKeyOwner();
        if (record.revoked) revert AlreadyRevoked();
        record.revoked = true;
        emit KeyRevoked(pubKey, msg.sender);
    }

    /// @notice Whether a key is usable right now.
    /// @return valid True when registered, unrevoked, unexpired and the owner
    ///         still holds an Agent ID.
    /// @return owner Address that registered the key (zero if unknown).
    /// @return expiresAt Expiry of the key (zero if unknown).
    function isValid(bytes32 pubKey) external view returns (bool valid, address owner, uint64 expiresAt) {
        KeyRecord storage record = _records[pubKey];
        owner = record.owner;
        expiresAt = record.expiresAt;
        valid = _isLive(record) && AGENT_ID.balanceOf(owner) > 0;
    }

    /// @notice Full stored record for a key.
    function getKey(bytes32 pubKey) external view returns (KeyRecord memory) {
        return _records[pubKey];
    }

    /// @notice The key slots of an owner (may include expired or revoked keys).
    function keysOf(address owner) external view returns (bytes32[MAX_KEYS_PER_OWNER] memory) {
        return _slots[owner];
    }

    function _isLive(KeyRecord storage record) private view returns (bool) {
        return record.owner != address(0) && !record.revoked && record.expiresAt > block.timestamp;
    }
}
