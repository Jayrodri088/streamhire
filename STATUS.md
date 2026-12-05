# STATUS

Testnet only. A feature is Working only after a command was run and its output recorded.

| Feature                                         | Status  | Evidence                                                                                                                                                              |
| ----------------------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh repository                                | Working | This repo, created 2026-12-04. Not copied from an older project.                                                                                                      |
| Design direction                                | Partial | Draft in `docs/design/DESIGN.md` (2026-12-04). Editorial paper-and-ink. Not yet built.                                                                                |
| Build plan                                      | Partial | `docs/plans/2026-12-04-streamhire.md`. T0 and T1 done. T2 not started.                                                                                                                |
| Testnet nodes and channel                       | Working | 2026-12-05: fiber-pay 0.3.3, fnn 0.9.1. `fiber-pay --profile client channel list --state CHANNEL_READY --json` returned `success: true`. Channel `0x29d6f54e1e7ebe6a448de710e4650a26e570e790233daa4424c61b9971e781e0`, freelancer pubkey `0350adcc1d6e46c09c4820fc48d5dda6ec5a01f3016c4ad62fea64b110da82d464`, local balance `0x14fa60e500` (901 CKB). Funding tx `0xd28f5d18c9d78e28abd7169a7fc0a27f2113808bc55b6ca018ca6a3138896e41`. |
| App scaffold                                    | Partial | 2026-12-05: `npm install` exited 0. `npx tsc -p tsconfig.json --showConfig` exited 0. `better-sqlite3` opened an in-memory database. No application source yet.       |
| One keysend from script                         | Working | 2026-12-05: `npm run pay:once -- --shannons 1000000` exited 0. Hash `0x4d02e339c69229ba24b79ae500633c7688fccf43b8e449ae1b98a99269a51052`, status Success, fee 0 shannons. Local balance 90100000000 to 90099000000. |
| Payment loop (prepay, per-minute keysend, stop) | Partial | One settled keysend from a script. The per-minute session loop is not built.                                                                                         |
| Fiat cash-out, tax, KYC, disputes               | Mocked  | Out of the hackathon demo on purpose.                                                                                                                                 |
