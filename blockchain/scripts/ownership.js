'use strict';

const { ethers } = require('hardhat');

/**
 * Validate the intended new owner before sending an ownership transaction.
 * @param {string} rawNewOwner
 * @param {string} [currentOwner]
 * @returns {string} checksummed address
 */
function resolveNewOwner(rawNewOwner, currentOwner) {
  if (rawNewOwner === undefined || rawNewOwner === null || String(rawNewOwner).trim() === '') {
    throw new Error('NEW_OWNER is required (a multisig or hardware-wallet address).');
  }

  let newOwner;
  try {
    newOwner = ethers.getAddress(String(rawNewOwner).trim());
  } catch {
    throw new Error(`NEW_OWNER is not a valid Ethereum address: ${String(rawNewOwner)}`);
  }

  if (newOwner === ethers.ZeroAddress) {
    throw new Error('NEW_OWNER cannot be the zero address.');
  }

  if (currentOwner && newOwner.toLowerCase() === currentOwner.toLowerCase()) {
    throw new Error('NEW_OWNER is already the contract owner.');
  }

  return newOwner;
}

/**
 * Transfer QuantumTicket ownership and verify the result.
 *
 * @param {object} options
 * @param {object} options.contract contract instance connected to the owner signer
 * @param {object} options.signer the connected signer
 * @param {string} options.newOwner intended new owner (multisig recommended)
 * @param {object} options.provider ethers provider
 */
async function transferContractOwnership({ contract, signer, newOwner, provider }) {
  if (!contract || typeof contract.owner !== 'function' || typeof contract.transferOwnership !== 'function') {
    throw new Error('A QuantumTicket contract instance is required.');
  }
  if (!provider || typeof provider.getCode !== 'function') {
    throw new Error('A provider is required to inspect the new owner.');
  }

  const currentOwner = await contract.owner();
  if (
    signer &&
    String(signer.address).toLowerCase() !== String(currentOwner).toLowerCase()
  ) {
    throw new Error(
      `The connected signer ${signer.address} is not the contract owner ${currentOwner}.`
    );
  }

  const resolvedNewOwner = resolveNewOwner(newOwner, currentOwner);
  const code = await provider.getCode(resolvedNewOwner);
  const isContract = code !== '0x';

  const tx = await contract.transferOwnership(resolvedNewOwner);
  const receipt = await tx.wait();

  const finalOwner = await contract.owner();
  if (finalOwner.toLowerCase() !== resolvedNewOwner.toLowerCase()) {
    throw new Error(
      `Ownership transfer did not take effect: expected ${resolvedNewOwner}, got ${finalOwner}.`
    );
  }

  return {
    previousOwner: currentOwner,
    newOwner: resolvedNewOwner,
    isContract,
    txHash: tx.hash,
    blockNumber: receipt.blockNumber
  };
}

module.exports = { resolveNewOwner, transferContractOwnership };
