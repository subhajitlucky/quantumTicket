# Security

## Dependency alerts

Dependabot security updates remain enabled. The following transitive
dependencies are currently **risk-accepted** because there is no compatible
patched release; do not force them with `npm audit fix --force`,
`--legacy-peer-deps`, or a global override:

| Package | Why it is held |
|---|---|
| `minimatch` | Dev-only Hardhat toolchain. Patched `11.x` is API-incompatible with the `glob@7` used by the Hardhat 2 test stack; revisit with the Hardhat 3 migration. |
| `zod` | Transitive through `viem`/`abitype`. The patched `4.x` line is incompatible with the current `abitype`/wagmi stack; revisit after an upstream viem/abitype upgrade. |
| `decode-uri-component` | Transitive through WalletConnect/`query-string`. The patched `0.5.1` release is ESM-only and breaks the CJS require path; revisit with the WalletConnect upgrade. |
| `uuid` | Transitive through WalletConnect/MetaMask. Current consumers use the v8/v9 API; a major upgrade needs an upstream migration. |
| `elliptic` | Low severity and no fixed release currently available. |

The Dependabot alerts for these entries are dismissed as `tolerable_risk` with
the same rationale, so the Dependabot Updates workflow does not fail while the
upstream migrations are pending.

## Verification

Before merging dependency changes, run:

```bash
cd blockchain && npm ci && npx hardhat test
cd ../frontend && npm ci && npm run lint && npm run build
```

Do not merge a dependency PR that requires `--force` or `--legacy-peer-deps`
without an explicit migration review.
