# How StreamHire moves one minute

StreamHire runs two Fiber nodes on the same machine. The client node pays the freelancer node through one channel. The browser never talks to either node.

The choice is server nodes, not a node in each browser. A browser node would make each person get testnet CKB, open a channel, and wait for confirmations. That does not fit three screens. The demo has to finish every time. The cost is that the operator holds both nodes for the demo. A later version can let the client pay from their own node.

## Path of one minute

```mermaid
flowchart LR
  browser[Browser]
  api[API and SSE]
  scheduler[Scheduler]
  adapter[fiber.ts]
  clientNode[client fnn]
  channel[Channel]
  freelancerNode[freelancer fnn]
  browser --> api --> scheduler --> adapter --> clientNode --> channel --> freelancerNode
```

The browser opens one SSE connection. That connection is how the server knows the person is still on the page. The scheduler ticks every second. At the start of a minute it asks `src/server/fiber.ts` to send one keysend. The clock stays on the minute boundary until that keysend succeeds or fails. The screen draws the snapshot from the server. It does not decide the payment state itself.

`src/server/fiber.ts` is the only file that imports `@fiber-pay/sdk`. Node RPC stays on `127.0.0.1`. The client profile uses port 8227. The freelancer profile uses port 8327.

## Decisions

The option list and the reasons are in `docs/plans/2026-12-04-streamhire.md`. These are the choices that code follows.

| Topic | Choice | Why |
| --- | --- | --- |
| Who holds the nodes | Two fnn processes on the host | The demo can settle a minute without a wallet setup step. |
| Who counts as present | An open SSE connection, with 30 seconds to reconnect | A payment starts only while both people have the page open. |
| When a minute is paid | At the start of the minute | The freelancer is not working an unpaid minute. The client can lose that one prepaid minute. |
| Where the cap comes from | A reservation on the open channel | Opening a new channel is too slow for a live call. |
| Node version | fnn 0.9.1 with fiber-pay 0.3.3 | That pair is the one this machine runs. Do not upgrade during the hackathon. |
| How the app calls Fiber | `@fiber-pay/sdk` inside `src/server/fiber.ts` | The CLI is for starting nodes and opening the channel, not for each minute. |
| Repeat sends | One database row per attempt, written before send | The key is `sessionId:minute:attempt`. A failed attempt can be retried. An in-flight attempt is not sent again. |
| Live updates | SSE snapshot every scheduler tick | The UI renders that snapshot. |
| App stack | Vite 6, React 18, Express 5, `tsx` | The scheduler has to keep running in one process. |
| Stored money | Shannons as TEXT in `better-sqlite3` | The code reads them back with `BigInt`. |
| Login | A random token in the URL fragment `#k=` | The server stores the SHA-256 of the token. The fragment is not sent to a proxy. |
| Checks | Vitest, Biome, and `tsc --noEmit` | One command each. |
| Host | A Linux VPS, systemd, and Caddy | RPC and the Fiber ports stay on localhost. Not deployed yet. |

## Limits

These are the limits of this build.

- The operator runs both nodes. Creating a session reserves channel balance. The visitor does not send CKB.
- There is one channel. Every open session draws on it.
- A stopped call does not return the minute that already started.
- The link is the login. Anyone with the token can act as that role.
- A payment row left in `created` with no payment hash is marked failed. The stored message says the payment was interrupted before it was sent. The code does not ask the node before that mark. A retry can send the minute twice if the first send had already been accepted.
- Cash-out, tax, ID checks, and disputes are not built. The README marks them Mocked. The product screens do not list them.

## Where the code lives

`src/server/session.ts` is the state machine. `src/server/scheduler.ts` sends and polls. `src/server/db.ts` stores sessions and attempts. `src/server/events.ts` tracks presence. `src/web/screens/Setup.tsx`, `Room.tsx`, and `Live.tsx` are the three screens. `scripts/pay-once.ts` sends one keysend. `scripts/smoke.ts` runs one session through the API.
