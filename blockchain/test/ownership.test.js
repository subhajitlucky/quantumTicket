'use strict';

const { expect } = require('chai');
const { ethers } = require('hardhat');
const { resolveNewOwner, transferContractOwnership } = require('../scripts/ownership');

describe('QuantumTicket ownership transfer', function () {
  let QuantumTicket;
  let quantumTicket;
  let owner;
  let newOwner;
  let outsider;

  beforeEach(async function () {
    [owner, newOwner, outsider] = await ethers.getSigners();
    QuantumTicket = await ethers.getContractFactory('QuantumTicket');
    quantumTicket = await QuantumTicket.deploy();
  });

  describe('resolveNewOwner', function () {
    it('rejects missing, zero, and unchanged owners', async function () {
      const currentOwner = await quantumTicket.owner();

      expect(() => resolveNewOwner(undefined, currentOwner)).to.throw(/NEW_OWNER is required/);
      expect(() => resolveNewOwner('', currentOwner)).to.throw(/NEW_OWNER is required/);
      expect(() => resolveNewOwner(ethers.ZeroAddress, currentOwner)).to.throw(/zero address/);
      expect(() => resolveNewOwner(currentOwner, currentOwner)).to.throw(/already the contract owner/);
    });

    it('rejects malformed addresses', function () {
      expect(() => resolveNewOwner('0xnot-an-address')).to.throw(/not a valid Ethereum address/);
    });

    it('returns a checksummed address', function () {
      const resolved = resolveNewOwner(newOwner.address.toLowerCase(), owner.address);
      expect(resolved).to.equal(newOwner.address);
    });
  });

  describe('transferContractOwnership', function () {
    it('transfers ownership and verifies the new owner', async function () {
      const result = await transferContractOwnership({
        contract: quantumTicket,
        signer: owner,
        newOwner: newOwner.address,
        provider: ethers.provider
      });

      expect(result.previousOwner).to.equal(owner.address);
      expect(result.newOwner).to.equal(newOwner.address);
      expect(result.isContract).to.equal(false);
      expect(await quantumTicket.owner()).to.equal(newOwner.address);
    });

    it('refuses to transact when the signer is not the current owner', async function () {
      const asOutsider = quantumTicket.connect(outsider);
      await expect(
        transferContractOwnership({
          contract: asOutsider,
          signer: outsider,
          newOwner: newOwner.address,
          provider: ethers.provider
        })
      ).to.be.rejectedWith(/is not the contract owner/);

      expect(await quantumTicket.owner()).to.equal(owner.address);
    });

    it('refuses to transfer ownership to the current owner', async function () {
      await expect(
        transferContractOwnership({
          contract: quantumTicket,
          signer: owner,
          newOwner: owner.address,
          provider: ethers.provider
        })
      ).to.be.rejectedWith(/already the contract owner/);
    });
  });
});
