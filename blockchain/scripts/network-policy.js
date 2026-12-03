'use strict';

/**
 * Deployment and privileged-operation guard for QuantumTicket.
 *
 * The deployer key becomes the contract owner and can pause the contract and
 * withdraw platform fees. It is a secp256k1 ECDSA key, which is not
 * post-quantum. Ethereum L1 does not verify ML-DSA, so the safe default is to
 * allow only testnets/local chains and refuse mainnet unless the operator makes
 * an explicit, awkward risk acknowledgement.
 *
 * This module is fail-closed: if the chain ID cannot be read, the operation is
 * refused rather than assumed safe.
 */

const MAINNET_CHAIN_ID = 1n;
const DEFAULT_ALLOWED_CHAIN_IDS = Object.freeze([11155111n, 31337n]); // Sepolia + Hardhat
const MAINNET_ACK_PHRASE = 'I_ACCEPT_ECDSA_QUANTUM_RISK';

class DeployNetworkError extends Error {
  constructor(message, code = 'DEPLOY_NETWORK_BLOCKED') {
    super(message);
    this.name = 'DeployNetworkError';
    this.code = code;
  }
}

function parseChainIdList(raw = process.env.ALLOWED_DEPLOY_CHAIN_IDS) {
  if (raw === undefined || raw === null || String(raw).trim() === '') {
    return [...DEFAULT_ALLOWED_CHAIN_IDS];
  }

  const values = String(raw)
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  if (values.length === 0) {
    return [...DEFAULT_ALLOWED_CHAIN_IDS];
  }

  return values.map((value) => {
    if (!/^\d+$/.test(value)) {
      throw new DeployNetworkError(
        `Invalid chain ID in ALLOWED_DEPLOY_CHAIN_IDS: ${value}`,
        'INVALID_ALLOWED_CHAIN_IDS'
      );
    }
    return BigInt(value);
  });
}

function mainnetOptIn() {
  return (
    process.env.ALLOW_MAINNET_DEPLOY === 'true' &&
    process.env.MAINNET_DEPLOY_ACK === MAINNET_ACK_PHRASE
  );
}

/**
 * Evaluate a chain ID without making an RPC call.
 * @param {bigint|number|string} chainId
 */
function evaluateChain(chainId) {
  let id;
  try {
    id = BigInt(chainId);
  } catch {
    return {
      allowed: false,
      chainId: null,
      code: 'INVALID_CHAIN_ID',
      reason: `Invalid chain ID: ${String(chainId)}`
    };
  }

  if (id === MAINNET_CHAIN_ID) {
    if (mainnetOptIn()) {
      return {
        allowed: true,
        chainId: id,
        code: 'MAINNET_OPT_IN',
        reason:
          'Ethereum mainnet was explicitly enabled. This is NOT quantum-safe: the deployer/owner key is secp256k1 ECDSA.',
        warning:
          'Mainnet ECDSA ownership is enabled. A quantum adversary could forge the owner key. Use a multisig/hardware wallet and migrate to a PQ-capable account abstraction or chain.'
      };
    }

    return {
      allowed: false,
      chainId: id,
      code: 'MAINNET_DEPLOY_BLOCKED',
      reason:
        'Ethereum mainnet is blocked because the deployer key becomes the contract owner and uses secp256k1 ECDSA, which is not post-quantum. Use Sepolia or a local chain for this prototype, or complete a PQ-capable custody migration and set ALLOW_MAINNET_DEPLOY plus MAINNET_DEPLOY_ACK explicitly.'
    };
  }

  let allowedIds;
  try {
    allowedIds = parseChainIdList();
  } catch (error) {
    return {
      allowed: false,
      chainId: id,
      code: error.code || 'INVALID_ALLOWED_CHAIN_IDS',
      reason: error.message
    };
  }

  if (!allowedIds.includes(id)) {
    return {
      allowed: false,
      chainId: id,
      code: 'CHAIN_NOT_ALLOWED',
      reason: `Chain ${id} is not in ALLOWED_DEPLOY_CHAIN_IDS (${allowedIds.join(', ')}).`
    };
  }

  return {
    allowed: true,
    chainId: id,
    code: 'ALLOWED',
    reason: `Chain ${id} is allowed for testnet/prototype use.`
  };
}

async function assertDeployNetwork(provider, { operation = 'deployment' } = {}) {
  if (!provider || typeof provider.getNetwork !== 'function') {
    throw new DeployNetworkError(
      'Could not verify the chain ID because the provider does not support getNetwork(). Refusing the operation.',
      'CHAIN_CHECK_FAILED'
    );
  }

  let network;
  try {
    network = await provider.getNetwork();
  } catch (error) {
    throw new DeployNetworkError(
      `Could not verify the chain ID (${error.message}). Refusing the operation.`,
      'CHAIN_CHECK_FAILED'
    );
  }

  const decision = evaluateChain(network.chainId);
  if (!decision.allowed) {
    throw new DeployNetworkError(`${operation} refused: ${decision.reason}`, decision.code);
  }

  return decision;
}

module.exports = {
  MAINNET_CHAIN_ID,
  MAINNET_ACK_PHRASE,
  DeployNetworkError,
  parseChainIdList,
  evaluateChain,
  assertDeployNetwork
};
