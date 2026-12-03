'use strict';

const assert = require('node:assert/strict');
const {
  evaluateChain,
  assertDeployNetwork,
  DeployNetworkError,
  MAINNET_ACK_PHRASE
} = require('../scripts/network-policy');

const MANAGED_ENV = [
  'ALLOWED_DEPLOY_CHAIN_IDS',
  'ALLOW_MAINNET_DEPLOY',
  'MAINNET_DEPLOY_ACK'
];
const originalEnv = Object.fromEntries(MANAGED_ENV.map((key) => [key, process.env[key]]));

function resetPolicyEnv() {
  for (const key of MANAGED_ENV) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
}

describe('QuantumTicket deployment network policy', function () {
  beforeEach(resetPolicyEnv);
  after(resetPolicyEnv);

  it('allows Sepolia and Hardhat, and blocks mainnet by default', function () {
    assert.equal(evaluateChain(11155111n).allowed, true);
    assert.equal(evaluateChain(31337n).allowed, true);

    const mainnet = evaluateChain(1n);
    assert.equal(mainnet.allowed, false);
    assert.equal(mainnet.code, 'MAINNET_DEPLOY_BLOCKED');
    assert.match(mainnet.reason, /not post-quantum/i);
  });

  it('rejects unknown chains by default', function () {
    const decision = evaluateChain(84532n);
    assert.equal(decision.allowed, false);
    assert.equal(decision.code, 'CHAIN_NOT_ALLOWED');
  });

  it('extends the allowlist with ALLOWED_DEPLOY_CHAIN_IDS', function () {
    process.env.ALLOWED_DEPLOY_CHAIN_IDS = '11155111,84532';
    assert.equal(evaluateChain(84532n).allowed, true);
    assert.equal(evaluateChain(1n).allowed, false);
  });

  it('does not let the allowlist bypass the mainnet opt-in', function () {
    process.env.ALLOWED_DEPLOY_CHAIN_IDS = '1';
    assert.equal(evaluateChain(1n).allowed, false);
    assert.equal(evaluateChain(1n).code, 'MAINNET_DEPLOY_BLOCKED');
  });

  it('fails closed on an invalid allowlist', function () {
    process.env.ALLOWED_DEPLOY_CHAIN_IDS = 'sepolia';
    const decision = evaluateChain(11155111n);
    assert.equal(decision.allowed, false);
    assert.equal(decision.code, 'INVALID_ALLOWED_CHAIN_IDS');
  });

  it('requires both mainnet opt-ins and still warns', function () {
    process.env.ALLOW_MAINNET_DEPLOY = 'true';
    assert.equal(evaluateChain(1n).allowed, false);

    process.env.MAINNET_DEPLOY_ACK = 'wrong';
    assert.equal(evaluateChain(1n).allowed, false);

    process.env.MAINNET_DEPLOY_ACK = MAINNET_ACK_PHRASE;
    const decision = evaluateChain(1n);
    assert.equal(decision.allowed, true);
    assert.equal(decision.code, 'MAINNET_OPT_IN');
    assert.match(decision.warning, /not quantum-safe|quantum adversary/i);
  });

  it('assertDeployNetwork reads the chain and refuses mainnet', async function () {
    const sepolia = { getNetwork: async () => ({ chainId: 11155111n }) };
    const decision = await assertDeployNetwork(sepolia, { operation: 'test deploy' });
    assert.equal(decision.allowed, true);
    assert.equal(decision.chainId, 11155111n);

    const mainnet = { getNetwork: async () => ({ chainId: 1n }) };
    await assert.rejects(
      () => assertDeployNetwork(mainnet, { operation: 'test deploy' }),
      (error) => {
        assert.ok(error instanceof DeployNetworkError);
        assert.equal(error.code, 'MAINNET_DEPLOY_BLOCKED');
        assert.match(error.message, /test deploy refused/i);
        return true;
      }
    );
  });

  it('fails closed when the chain cannot be read', async function () {
    const down = {
      getNetwork: async () => {
        throw new Error('rpc unavailable');
      }
    };
    await assert.rejects(
      () => assertDeployNetwork(down),
      (error) => error instanceof DeployNetworkError && error.code === 'CHAIN_CHECK_FAILED'
    );

    await assert.rejects(
      () => assertDeployNetwork(null),
      (error) => error instanceof DeployNetworkError && error.code === 'CHAIN_CHECK_FAILED'
    );
  });
});
