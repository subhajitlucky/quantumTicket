'use strict';

const { ethers } = require('hardhat');
const { assertDeployNetwork } = require('./network-policy');
const { resolveNewOwner, transferContractOwnership } = require('./ownership');

function contractAddressFromEnv() {
  const raw = process.env.CONTRACT_ADDRESS;
  if (!raw || String(raw).trim() === '') {
    throw new Error('Set CONTRACT_ADDRESS to the deployed QuantumTicket address.');
  }
  try {
    return ethers.getAddress(String(raw).trim());
  } catch {
    throw new Error(`CONTRACT_ADDRESS is not a valid Ethereum address: ${raw}`);
  }
}

async function main() {
  const contractAddress = contractAddressFromEnv();
  const decision = await assertDeployNetwork(ethers.provider, {
    operation: 'ownership transfer'
  });

  if (decision.warning) {
    console.warn(`SECURITY WARNING: ${decision.warning}`);
  }

  const [signer] = await ethers.getSigners();
  const contract = await ethers.getContractAt('QuantumTicket', contractAddress, signer);
  const currentOwner = await contract.owner();

  console.log(`Contract:      ${contractAddress}`);
  console.log(`Chain ID:      ${decision.chainId.toString()}`);
  console.log(`Signer:        ${signer.address}`);
  console.log(`Current owner: ${currentOwner}`);

  if (process.env.DRY_RUN === 'true') {
    const plannedOwner = resolveNewOwner(process.env.NEW_OWNER, currentOwner);
    const code = await ethers.provider.getCode(plannedOwner);
    console.log(`Planned owner: ${plannedOwner}${code === '0x' ? ' (EOA)' : ' (contract)'}`);
    console.log('DRY_RUN=true: no transaction sent.');
    return;
  }

  const result = await transferContractOwnership({
    contract,
    signer,
    newOwner: process.env.NEW_OWNER,
    provider: ethers.provider
  });

  if (!result.isContract) {
    console.warn(
      'WARNING: NEW_OWNER has no bytecode; it looks like an externally owned account. A Safe/multisig is strongly recommended for production ownership.'
    );
  }

  console.log('\n✅ Ownership transferred');
  console.log(`   From:  ${result.previousOwner}`);
  console.log(`   To:    ${result.newOwner}${result.isContract ? ' (contract)' : ' (EOA)'}`);
  console.log(`   Tx:    ${result.txHash}`);
  console.log(`   Block: ${result.blockNumber}`);
  console.log(
    '\nKeep the old deployer key only until the new owner has confirmed it can pause/unpause and withdraw platform fees.'
  );
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(`Ownership transfer failed: ${error.message}`);
    process.exit(1);
  });
