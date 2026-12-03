# QuantumTicket contracts (Hardhat)

Solidity contract for the QuantumTicket NFT ticketing dApp on the Sepolia testnet.

## Quick start

```shell
npm install
npx hardhat test
```

## Deploy to Sepolia

1. Create `blockchain/.env` (copy `.env.example`) and set:
   - `SEPOLIA_RPC_URL` — any Sepolia RPC endpoint
   - `PRIVATE_KEY` — a dedicated burner deployer with Sepolia ETH (this becomes the contract owner)
   - `ETHERSCAN_API_KEY` — optional, for verification

2. Deploy:

```shell
npm run deploy
# or: npx hardhat run scripts/deploy.js --network sepolia
```

3. Verify on Etherscan:

```shell
npx hardhat verify --network sepolia <CONTRACT_ADDRESS>
```

4. Transfer ownership to a multisig or hardware wallet. A Safe/multisig is
   strongly recommended because the owner can pause the contract and withdraw
   platform fees:

```shell
CONTRACT_ADDRESS=<CONTRACT_ADDRESS> \
NEW_OWNER=<SAFE_OR_HARDWARE_WALLET_ADDRESS> \
npm run transfer-ownership
```

Preview the transfer without sending a transaction by adding `DRY_RUN=true`.

5. Seed three demo events with future dates:

```shell
CONTRACT_ADDRESS=<CONTRACT_ADDRESS> npm run seed
```

6. Update `VITE_CONTRACT_ADDRESS` in the frontend (Vercel env + local `.env`).

## Deployment network policy

The deploy, seed, and ownership-transfer scripts run a fail-closed chain check
before touching a key or broadcasting a transaction:

- Sepolia (`11155111`) and Hardhat (`31337`) are allowed by default.
- Add other testnets with `ALLOWED_DEPLOY_CHAIN_IDS`.
- Ethereum mainnet (`1`) is blocked by default because the deployer/owner key is
  secp256k1 ECDSA, which is not post-quantum.
- Mainnet only becomes reachable with both explicit opt-ins:
  - `ALLOW_MAINNET_DEPLOY=true`
  - `MAINNET_DEPLOY_ACK=I_ACCEPT_ECDSA_QUANTUM_RISK`
- If the chain ID cannot be read, the operation is refused rather than assumed
  safe.

The mainnet opt-in is an explicit risk acknowledgement, not a claim of safety.
Ethereum L1 does not verify ML-DSA; a full migration requires PQ-capable account
abstraction or a PQ-capable chain.

## Security notes

- Organizer ticket sales are escrowed per event and unlock after the event date, so pre-event refunds stay funded.
- Platform fees are tracked separately and can never touch organizer escrow.
- `PRIVATE_KEY` is a hot key in `.env`. Use a dedicated burner for deployment
  and transfer ownership immediately. Do not keep mainnet funds on it.
- The owner can pause/unpause and withdraw platform fees. If the new owner is a
  contract, confirm it can receive ETH; `withdrawPlatformFees` sends the fees to
  `owner()`.
- Ownership transfer is verified on-chain by the script: it checks the signer is
  the current owner, rejects zero/same-address transfers, and confirms the new
  owner after the transaction.
