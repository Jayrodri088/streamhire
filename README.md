# StreamHire

A client pays a freelancer by the minute on a live call. Each minute is a Fiber payment that has already settled. Stopping the timer stops the next payment. The most either side can lose on a dropped call is one minute.

This is a new project for the Fiber Product Hackathon, 4–18 December 2026. It runs on CKB testnet. Nothing here was carried over from an older repository.

## Commands

```powershell
npm install
npm run dev
npm test
npm run lint
npm run typecheck
npm run smoke
```

`npm run dev` starts the API on `127.0.0.1:8787` and the web app. `npm run smoke` needs both Fiber nodes and `npm run dev:server` already running. It pays one testnet minute and then stops the session.

## What is real

Not built yet. See `STATUS.md`. The intended real path is channel funding, a per-minute keysend, pause and stop, a spend cap, and a live ticker. Fiat cash-out, tax, KYC, and disputes will be labeled as mocked.

## Why a payment channel

Card and marketplace fees make a short call expensive, and someone has to pay or work first. A channel lets a small payment settle each minute without a new on-chain transaction, and without a platform holding the whole fee.

## Run the nodes

Pinned versions: fiber-pay 0.3.3, fnn 0.9.1, Node 20 or newer. Testnet only. Profiles live in `.fiber-pay/`, which is not committed.

```powershell
fiber-pay --profile client config init --network testnet --rpc-port 8227 --p2p-port 8228 --proxy-port 8229 --json
fiber-pay --profile freelancer config init --network testnet --rpc-port 8327 --p2p-port 8328 --proxy-port 8329 --json
fiber-pay --profile freelancer config set fiber.auto_accept_channel_ckb_funding_amount 0 --type number
fiber-pay --profile client node start --daemon
fiber-pay --profile freelancer node start --daemon
fiber-pay --profile client node ready --json
fiber-pay --profile freelancer node ready --json
```

The client node is the only one that needs CKB. Read its funding address, then claim at least 1200 testnet CKB at https://faucet.nervos.org/.

```powershell
$client = fiber-pay --profile client node status --json | ConvertFrom-Json
$client.data.balance.fundingAddress
$client.data.balance.fundingAddressTotalCkb
```

After that balance is at least 1200, connect the two local nodes and open one 1000 CKB channel. Take the freelancer address that contains `/tcp/8328/` and replace `/ip4/0.0.0.0/` with `/ip4/127.0.0.1/`.

```powershell
$freelancer = fiber-pay --profile freelancer node info --json | ConvertFrom-Json
fiber-pay --profile client peer connect <freelancer-multiaddr> --json
fiber-pay --profile client channel open --peer $freelancer.data.pubkey --funding 1000 --idempotency-key streamhire-ch1 --json
fiber-pay --profile client channel watch --until CHANNEL_READY --timeout 1800 --json
```

Checked on 2026-12-05: both nodes were ready on fnn 0.9.1, and one channel reached `CHANNEL_READY`. The freelancer node must hold at least 99 CKB. Fiber rejects an accept of 0.

## Docs

- `docs/brief.md` — locked product decisions
- `docs/design/DESIGN.md` — visual rules, written before UI
- `docs/plans/` — build order
