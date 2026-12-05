# Parent note (2026-12-04)

The design director wrote `docs/design/DESIGN.md` and the planner wrote the plan below. The planner could not read DESIGN.md, because it had not been saved yet.

- Visuals, type, colour, motion, and the ban on a Stop confirmation dialog: DESIGN.md wins.
- Payment timing: this plan prepays at the start of each minute, and the clock waits until that keysend settles. DESIGN.md still says "at the end of each minute" in a few sentences. Before the live screen is built, change those sentences to match this plan. Do not change the tokens.
- Default form values: 1.00 CKB per minute and a 30 minute cap, as this plan says. DESIGN.md examples of 0.50 and 15.00 are layout samples.
- The note "Unused funds stay yours when the session ends" stays out of the UI. The operator holds both nodes for the demo, and unused channel balance is not returned to a separate wallet.
- fnn is pinned to v0.9.1 because that is the node bundled with the installed fiber-pay 0.3.3. Confirm with `fiber-pay --version` and node info before any payment code. If the binary is not v0.9.1, stop and record the real version.

---

# Plan: StreamHire — per-minute Fiber keysend sessions (testnet)

## Goal and non-goals

**Goal.** A client sets a rate and a cap. The freelancer joins. StreamHire sends one real CKB-testnet keysend at the start of every minute, and only after a minute has settled does that minute's work time run. Either side can pause or stop. The ticker counts only settled payments. It takes three screens to reach the first settled minute.

**Constraints.**

- Testnet only.
- Money is integer shannons (`bigint`). It is formatted as CKB only in the UI.
- Node RPC listens on `127.0.0.1` only.
- The first slice is a script that makes one real keysend and records it in `STATUS.md`.

**Non-goals for this plan:**

- Real fiat cash-out, tax, KYC and disputes. These are shown in the UI and labelled "Not in this demo".
- Browser or WASM nodes.
- Biscuit auth.
- A new channel per session.
- Hold invoices.
- Per-second streaming.
- Accounts or login.
- Mainnet.
- Marketing page polish, the market note, the first-100-users plan and the video. These get a separate plan after the UI freezes.

**Facts verified locally.** Shell commands, web fetch and web search were blocked in this read-only session, so the facts below come from the installed package source:

- `@fiber-pay/cli` 0.3.3 is installed globally. Its `@fiber-pay/node` sets `DEFAULT_FIBER_VERSION = "v0.9.1"`.
- Its `@fiber-pay/sdk` 0.3.3 has `peerDependencies` `@nervosnetwork/fiber-js ~0.9.1`.
- `fiber-pay payment send` does keysend through `--to <pubkey> --amount <CKB>`. Internally that becomes `send_payment { target_pubkey, amount: hex, keysend: true, max_fee_amount? }`.
- The SDK types confirm:
  - `SendPaymentParams` has `target_pubkey`, `amount`, `keysend`, `max_fee_amount`.
  - `PaymentInfo.status` is `'Created' | 'Inflight' | 'Success' | 'Failed'`, and the fee is in `fee: HexString`.
  - `NodeInfo.pubkey` and `NodeInfo.version` exist.
  - `Channel` has `local_balance`, `remote_balance`, `channel_outpoint: { tx_hash, index } | null` and `state.state_name`.
  - `ListChannelsParams` has `pubkey`.
- `FiberRpcClient({ url, timeout?, biscuitToken? })` is exported from `@fiber-pay/sdk`. It has `nodeInfo()`, `listChannels()`, `sendPayment()` and `getPayment({ payment_hash })`.
- Fiber config defaults: `auto_accept_channel_ckb_funding_amount` is 100 CKB, and 0 turns it off. `rpc.listening_addr` should be localhost.
- `~/.fiber-pay` does not exist yet, so no node has ever run on this machine.

## Decisions

| Decision                        | Options considered                                                                                                                                                                                                       | Choice                                                                                                                                        | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node shape                      | (a) A browser node per user through fiber-js/WASM. (b) Server: two fnn nodes on the StreamHire host, a "client" payer and a "freelancer" payee, joined by one direct channel. (c) Hybrid: browser pays, server receives. | **(b) Server**                                                                                                                                | The demo has to work every time, and judges score that first. Options (a) and (c) need each user to get on-chain CKB, open a channel (minutes of confirmations) and set up COOP/COEP for WASM. That cannot fit in three screens. With (b) the funding is real and on-chain, done once. Every minute is a real keysend over a real channel, and the RPC never leaves localhost. The honest cost is that the operator holds both nodes during the demo. That is labelled in the UI and README, and (c) goes on the roadmap. |
| Freelancer "online" requirement | (a) Ignore it, since the server node is always online. (b) Count an open session screen as presence.                                                                                                                     | **(b)** An open SSE connection per role counts as presence, with a 30 s grace for reconnects. A payment fires only if both roles are present. | The brief says "the open session screen is that presence". It also protects the client when the freelancer walks away.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Pay timing                      | (a) Pay at the end of each minute. (b) Pay at the start of each minute, and the clock holds at the minute boundary until that minute settles.                                                                            | **(b) Prepay and hold at the boundary**                                                                                                       | The freelancer never works unpaid time. The client can lose at most one prepaid minute. The first keysend fires the moment the client presses Start, so the demo shows a settled minute within seconds.                                                                                                                                                                                                                                                                                                                   |
| "Pre-funded session"            | (a) Open a channel per session. (b) Reserve the cap against the existing channel's outbound balance.                                                                                                                     | **(b)**                                                                                                                                       | Opening a channel takes on-chain confirmations, which is too slow for a live call. Creating a session checks `local_balance − reserved by other open sessions ≥ cap + fee buffer`. The funding transaction is real and linked in the UI.                                                                                                                                                                                                                                                                                  |
| fnn version                     | (a) v0.10.1, which the skill docs and AGENTS.md name. (b) v0.9.1, bundled with the installed fiber-pay 0.3.3.                                                                                                            | **Pin fnn v0.9.1 and @fiber-pay/cli plus @fiber-pay/sdk 0.3.3, exact**                                                                        | That is the tested pairing actually installed, and SDK 0.3.3 types target 0.9.x. Channel V2 in v0.10 adds nothing for two nodes we control, and v0.10 cannot open channels with older peers anyway. Do not upgrade mid-hackathon. T0 corrects AGENTS.md.                                                                                                                                                                                                                                                                  |
| Fiber client in the app         | (a) Shell out to the `fiber-pay` CLI. (b) `@fiber-pay/sdk` `FiberRpcClient` straight to fnn RPC. (c) Hand-rolled fetch.                                                                                                  | **(b)**, wrapped in one adapter file `src/server/fiber.ts`                                                                                    | Typed calls, no process spawning, and a version change touches one file. Use the CLI only for operations: node lifecycle, peer and channel.                                                                                                                                                                                                                                                                                                                                                                               |
| Payment idempotency             | (a) Rely on fnn. (b) Our own attempt row with a unique key, written _before_ `send_payment`.                                                                                                                             | **(b)** Key `${sessionId}:${minute}:${attempt}`, plus a partial unique index on (session, minute) where state ≠ failed.                       | Keysend has no invoice to dedupe on, and the CLI passes `idempotencyKey: undefined` for keysend. Never resend while an attempt is `Inflight`.                                                                                                                                                                                                                                                                                                                                                                             |
| Live updates                    | (a) Polling. (b) SSE that pushes a full snapshot on every scheduler tick (1 s). (c) WebSocket.                                                                                                                           | **(b) SSE**                                                                                                                                   | It is one-way, works through Vite's proxy and Caddy, and doubles as the presence signal. The UI renders the server snapshot and never works out state on its own.                                                                                                                                                                                                                                                                                                                                                         |
| Stack                           | Next.js; Vite+React SPA plus an Express server; Hono                                                                                                                                                                     | **Vite 6 + React 18 SPA, Express 5 server, run with `tsx`, one root `package.json`, npm**                                                     | A long-running in-process scheduler doesn't fit serverless or Next's HMR. Express is the most familiar to a light model. One package means no workspace setup.                                                                                                                                                                                                                                                                                                                                                            |
| Persistence                     | JSON file; `better-sqlite3`; `node:sqlite`                                                                                                                                                                               | **`better-sqlite3`**, with shannons stored as TEXT decimal strings                                                                            | fiber-pay already builds `better-sqlite3` on this machine. TEXT plus `BigInt()` keeps every money value exact.                                                                                                                                                                                                                                                                                                                                                                                                            |
| Auth                            | Accounts; magic links; per-role random tokens                                                                                                                                                                            | **Per-role 32-byte random tokens in the URL fragment `#k=`**, stored server-side as SHA-256                                                   | No account screen, so we stay inside three screens. A fragment is never sent to proxies. Clearly a demo-grade measure.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Tests and lint                  | Jest/ESLint; Vitest/Biome                                                                                                                                                                                                | **Vitest + Biome + `tsc --noEmit`**                                                                                                           | Minimal configuration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Hosting                         | Docker Compose; plain VPS with systemd and Caddy                                                                                                                                                                         | **Linux VPS: two fiber-pay profiles, the app under systemd, Caddy for TLS.** Firewall open on 22, 80 and 443 only.                            | Fewest moving parts. fnn RPC and P2P stay on 127.0.0.1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**Deliberately not doing:**

- Biscuit tokens, since RPC is localhost-only and `fiber.ts` is the method allow-list.
- Refunds for a partial minute. Stopping simply ends payments; this is labelled.
- Routing through public testnet nodes.
- More than one channel.
- Multiple concurrent sessions beyond the reservation check.

## Architecture notes

**File layout** (created over the tasks below):

```
package.json  tsconfig.json  biome.json  vite.config.ts  index.html  .env.example
scripts/pay-once.ts         # T2: vertical slice, one real keysend
scripts/smoke.ts            # T9: API end-to-end, one settled minute
src/shared/money.ts         # parseCkb / formatCkb / hex <-> bigint
src/shared/types.ts         # SessionSnapshot and API DTOs (shared server/web)
src/server/fiber.ts         # ONLY file importing @fiber-pay/sdk
src/server/session.ts       # pure state machine
src/server/db.ts            # sqlite schema + queries
src/server/scheduler.ts     # 1 s tick loop
src/server/events.ts        # presence registry + SSE hub
src/server/snapshot.ts      # db rows -> SessionSnapshot
src/server/config.ts        # env parsing
src/server/api.ts           # express routes
src/server/main.ts          # bootstrap
src/web/main.tsx  src/web/App.tsx  src/web/api.ts
src/web/styles/tokens.css   # from DESIGN.md (or the path it names)
src/web/styles/app.css
src/web/screens/Setup.tsx (S1)  Room.tsx (S2)  Live.tsx (S3)
src/web/components/Notices.tsx  CopyField.tsx  Tally.tsx
tests/money.test.ts  tests/session.test.ts  tests/db.test.ts  tests/scheduler.test.ts
docs/architecture.md
deploy/Caddyfile  deploy/streamhire.service
data/                       # gitignored sqlite
```

**Nodes.** Both are managed with fiber-pay profiles:

| Profile      | Role  | RPC            | P2P  | Runtime proxy |
| ------------ | ----- | -------------- | ---- | ------------- |
| `client`     | payer | 127.0.0.1:8227 | 8228 | 8229          |
| `freelancer` | payee | 127.0.0.1:8327 | 8328 | 8329          |

- The `freelancer` node has `fiber.auto_accept_channel_ckb_funding_amount = 0`, so only the client node needs faucet CKB.
- There is one channel, client → freelancer, funded with 1000 CKB.

**Environment** (`.env.example`; no secrets in it):

```
PAYER_RPC_URL=http://127.0.0.1:8227
PAYEE_RPC_URL=http://127.0.0.1:8327
HOST=127.0.0.1
PORT=8787
DB_PATH=./data/streamhire.db
MAX_FEE_SHANNONS=1000000
EXPLORER_TX_URL=https://testnet.explorer.nervos.org/transaction/
```

On the VPS, set `FIBER_KEY_PASSWORD` in the environment only. Locally the fiber-pay default password is acceptable.

**Adapter** (`src/server/fiber.ts`):

```ts
export type FiberPaymentStatus = "Created" | "Inflight" | "Success" | "Failed";
export interface ChannelSummary {
	ready: boolean;
	channelId: string | null;
	localShannons: bigint;
	remoteShannons: bigint;
	fundingTxHash: string | null;
}
export interface FiberAdapter {
	nodeInfo(): Promise<{ pubkey: string; version: string }>;
	channelTo(peerPubkey: string): Promise<ChannelSummary>; // list_channels {pubkey}; pick first CHANNEL_READY
	sendKeysend(a: {
		targetPubkey: string;
		amountShannons: bigint;
		maxFeeShannons: bigint;
	}): Promise<{
		paymentHash: string;
		status: FiberPaymentStatus;
		feeShannons: bigint;
		error?: string;
	}>;
	getPayment(
		paymentHash: string,
	): Promise<{
		status: FiberPaymentStatus;
		feeShannons: bigint;
		error?: string;
	}>;
}
export function createFiberAdapter(o: {
	rpcUrl: string;
	timeoutMs?: number;
}): FiberAdapter;
export type FiberErrorCode =
	| "node_unreachable"
	| "no_route"
	| "insufficient_balance"
	| "timeout"
	| "peer_offline"
	| "unknown";
export function mapFiberError(e: unknown): {
	code: FiberErrorCode;
	message: string;
	raw: string;
};
```

Adapter rules:

- Amounts go out as `'0x' + n.toString(16)` and come back in as `BigInt(hex)`.
- `send_payment` params are exactly `{ target_pubkey, amount, keysend: true, max_fee_amount }`.
- Error mapping matches on `FiberRpcError.message`, case-insensitive:
  - "timeout" → `timeout`
  - "fetch failed" or "ECONNREFUSED" → `node_unreachable`
  - "route" → `no_route`
  - "balance" or "insufficient" → `insufficient_balance`
  - "peer" → `peer_offline`
  - anything else → `unknown`
- Log every raw error as structured JSON. Never send it to the UI.

**State machine** (`src/server/session.ts`, pure functions, no I/O):

```ts
type Role = "client" | "freelancer";
type SessionState = "waiting" | "live" | "paused" | "ended";
type PauseReason =
	| "client"
	| "freelancer"
	| "payment_failed"
	| "client_offline"
	| "freelancer_offline";
type EndReason = "client_stopped" | "freelancer_stopped" | "cap_reached";
interface SessionCore {
	state: SessionState;
	pauseReason: PauseReason | null;
	endReason: EndReason | null;
	activeMs: number;
	settledMinutes: number;
	capMinutes: number;
	failedAttempts: number;
	inFlight: { minute: number; attempt: number } | null;
}
type Presence = { client: boolean; freelancer: boolean };
type Command = { type: "start" | "pause" | "resume" | "stop"; by: Role };
export function applyCommand(
	s: SessionCore,
	c: Command,
	p: Presence,
):
	| { ok: true; next: SessionCore }
	| { ok: false; code: "forbidden" | "invalid_state" | "peer_offline" };
export function tick(
	s: SessionCore,
	elapsedMs: number,
	p: Presence,
): { next: SessionCore; pay: { minute: number; attempt: number } | null };
export function onPaymentResult(
	s: SessionCore,
	r: { minute: number; attempt: number; outcome: "succeeded" | "failed" },
): SessionCore;
```

Command rules:

- `start`: client only (otherwise `forbidden`). Only from `waiting` (otherwise `invalid_state`). Needs both roles present (otherwise `peer_offline`). Result: `live`, `activeMs = 0`.
- `pause`: either role, from `live`. Result: `paused`, with `pauseReason` set to the role that paused.
- `resume`: either role, from `paused`, needs both present. Result: `live`, `pauseReason = null`. If the pause reason was `payment_failed`, also set `failedAttempts = 0`.
- `stop`: either role, from `waiting`, `live` or `paused`. Result: `ended`, with `endReason` set to `client_stopped` or `freelancer_stopped`. Stopping an `ended` session returns `invalid_state`.

`tick` rules:

- Only `live` sessions change; everything else returns unchanged with `pay: null`.
- Clamp `elapsedMs` to the range 0–5000.
- `boundary = settledMinutes * 60000`.
- If `inFlight` is set: `activeMs = boundary`, `pay: null`. This is the hold.
- Else, if `activeMs + elapsed < boundary`: add `elapsed` to `activeMs`.
- Else set `activeMs = boundary`, then take the first rule that applies:
  1. `settledMinutes >= capMinutes` → `ended` with `cap_reached`.
  2. Client not present → `paused` with `client_offline`.
  3. Freelancer not present → `paused` with `freelancer_offline`.
  4. Otherwise set `inFlight = { minute: settledMinutes + 1, attempt: failedAttempts + 1 }` and return it as `pay`.

`onPaymentResult` rules:

- Ignore the result unless it matches `inFlight`, then clear `inFlight`.
- `succeeded`: `settledMinutes++` and `failedAttempts = 0`. This applies in any state, so a late success after a stop still counts, because it is true.
- `failed`: `failedAttempts++`. If that reaches 2 and the state is `live`, move to `paused` with `payment_failed`. With one failure, the next tick retries as attempt 2.

**Database** (`src/server/db.ts`):

- `sessions` has these columns:
  - `id` TEXT PRIMARY KEY (16 random bytes, base64url).
  - `client_name`, `freelancer_name`.
  - `rate_shannons` TEXT, `cap_minutes` INT.
  - `client_token_hash`, `freelancer_token_hash`.
  - `state`, `pause_reason`, `end_reason`.
  - `active_ms` INT, `settled_minutes` INT, `failed_attempts` INT.
  - `in_flight_minute` INT NULL, `in_flight_attempt` INT NULL.
  - `created_at`, `updated_at` (ISO strings).
- `payments` has these columns:
  - `id` INTEGER PK AUTOINCREMENT, `session_id`, `minute_index`, `attempt`.
  - `idempotency_key` TEXT UNIQUE.
  - `amount_shannons` TEXT, `fee_shannons` TEXT NULL.
  - `payment_hash` TEXT NULL.
  - `state` ∈ `created | pending | succeeded | failed`.
  - `error_code`, `error_message`.
  - `created_at`, `updated_at`, `settled_at`.
- Add `CREATE UNIQUE INDEX one_live_attempt ON payments(session_id, minute_index) WHERE state != 'failed'`.
- Payment transitions are only `created → pending → succeeded | failed` or `created → failed`.

**Scheduler** (`src/server/scheduler.ts`): `setInterval` every 1000 ms with a re-entrancy guard. `tickOnce(now)` does the following:

1. For each `live` session, compute `tick()` and save the core. If it returns `pay`:
   - Insert a `created` row.
   - Call `sendKeysend` with amount = rate.
   - On return, mark the row `pending` with its hash. If the returned status is already `Success` or `Failed`, resolve it immediately.
   - If the call throws, mark the row `failed` with the mapped code, then call `onPaymentResult(failed)`.
2. For every `pending` row, call `getPayment`. On `Success`, record the fee and `settled_at`, then call `onPaymentResult(succeeded)`. On `Failed`, call `onPaymentResult(failed)`. On `Inflight` or `Created`, do nothing and never resend.
3. Any `created` row with no hash that is older than 30 s (a crash mid-send) becomes `failed` with `interrupted`, followed by `onPaymentResult(failed)`.
4. Call `onChange(sessionId)` for every touched session and every session with SSE subscribers.

**API** (Express 5, JSON, all under `/api`). Every money field in a response is a decimal string of shannons. Tokens arrive in the `X-Session-Token` header, or `?token=` for SSE only.

| Route                                              | Rules                                                                                                                                                                                                                                                                                                                                                                                                                   |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/health`                                  | Returns `{ ok, fnnVersion, payeePubkeyShort, channel: { ready, localShannons, fundingTxHash, explorerUrl } }`.                                                                                                                                                                                                                                                                                                          |
| `POST /api/sessions`                               | Body `{ clientName, freelancerName, rateCkb: string, capMinutes: number }`. Names are trimmed, 1–40 characters. `rateCkb` is 0.01–100 with at most 2 decimals. `capMinutes` is an integer from 1 to 120. Reservation check: `local − Σ(rate×(cap−settled)) over sessions not ended ≥ rate×cap + MAX_FEE_SHANNONS×cap`, otherwise 409 `insufficient_balance`. Returns 201 `{ sessionId, clientToken, freelancerToken }`. |
| `GET /api/sessions/:id`                            | Returns a `SessionSnapshot` for the token's role. A missing or wrong token gets 404, not 403.                                                                                                                                                                                                                                                                                                                           |
| `GET /api/sessions/:id/events?token=`              | SSE. Sends `event: snapshot` once per second and `: ping` every 15 s. The open connection counts as presence.                                                                                                                                                                                                                                                                                                           |
| `POST /api/sessions/:id/{start,pause,resume,stop}` | Calls `applyCommand`. Responds 200 with a snapshot, or 409 with `{ code }`.                                                                                                                                                                                                                                                                                                                                             |

**Snapshot type** (`src/shared/types.ts`):

```ts
interface SessionSnapshot {
	id: string;
	role: Role;
	clientName: string;
	freelancerName: string;
	rateShannons: string;
	capMinutes: number;
	capShannons: string;
	state: SessionState;
	pauseReason: PauseReason | null;
	endReason: EndReason | null;
	activeMs: number;
	settledMinutes: number;
	settledShannons: string;
	settling: { minute: number; sinceMs: number } | null;
	presence: { client: boolean; freelancer: boolean };
	minutes: {
		minute: number;
		amountShannons: string;
		feeShannons: string;
		paymentHash: string;
		settledAt: string;
	}[]; // succeeded only, ascending
	lastError: { code: string; message: string } | null;
	funding: { fundingTxHash: string | null; explorerUrl: string | null };
}
```

**UI copy.** This is decided here, so the implementer does not invent copy. Visuals come only from DESIGN.md.

- **Every screen:**
  - Persistent banner: "Testnet. Payments use test CKB with no value."
  - Footer list titled "Not in this demo", with the items "Fiat cash-out", "Tax", "KYC" and "Disputes". Each item carries a "Mocked" tag.
- **S1 landing and setup (`/`):**
  - Headline: "Pay by the minute. Each minute settles before it starts."
  - Fields: "Your name", "Freelancer's name", "Rate (CKB per minute)" (default `1.00`), "Cap (minutes)" (default `30`).
  - Line under the fields: "Most you can spend: {cap×rate} CKB".
  - Primary CTA: "Fund session · {cap×rate} CKB". After it succeeds, go to `/s/:id#k={clientToken}`.
- **S2 session room** (state `waiting`):
  - Client view:
    - CopyField labelled "Freelancer's link", holding `/s/:id#k={freelancerToken}`.
    - Presence line: "Waiting for {freelancerName} to open the link" or "{freelancerName} is here".
    - Primary CTA: "Start · pay first minute {rate} CKB". When disabled, the reason sits next to it: "Starts when {freelancerName} is here".
    - Tertiary: "Cancel session".
  - Freelancer view:
    - Line: "{clientName} pays you {rate} CKB at the start of each minute, up to {cap} minutes."
    - Line: "Keep this page open. Payments only send while you're here."
    - Status: "Waiting for {clientName} to start".
- **S3 live session** (states `live`, `paused` and `ended`, same route):
  - Big timer: `activeMs` as mm:ss.
  - Status line:
    - "Minute {n} settled"
    - "Settling minute {n}…" (after 30 s settling, add "Taking longer than usual")
    - "Paused by {name}"
    - "Paused: {name} left the call"
    - "Paused: payment didn't go through"
  - Tally: "Settled {settledShannons} CKB · {settledMinutes} of {cap} minutes".
  - Per-minute ledger rows: "Minute {n}", the amount, a short payment hash with copy, and the settled time.
  - Buttons: "Pause" or "Resume". "Stop session" is styled as destructive and asks to confirm: "Stop session? {freelancerName} has been paid {settled} CKB for {m} minutes. No more payments will be sent."
  - Ended headline: "Session ended", with the reason sentence, the final tally and a link "View channel funding transaction".
- **Error messages:**

| Code                        | Message                                                                             |
| --------------------------- | ----------------------------------------------------------------------------------- |
| `insufficient_balance`      | "This session is larger than the available channel balance. Lower the rate or cap." |
| `node_unreachable`          | "Can't reach the payment node. Nothing was charged for this minute."                |
| `no_route` / `peer_offline` | "The freelancer's payment node isn't reachable right now."                          |
| `timeout` / `unknown`       | "That payment didn't go through. You can resume to try again."                      |

## Tasks

### T0 Pin the toolchain, start two testnet nodes, open the channel

- **Tier:** standard
- **Files:** `AGENTS.md`, `README.md` (add a "Run the nodes" section), `.env.example`
- **Steps:**
  1. Run `fiber-pay --version`, which must print `0.3.3`, and `node --version`, which must be 20 or higher. Record both.
  2. Initialise both profiles:
     - `fiber-pay --profile client config init --network testnet --rpc-port 8227 --p2p-port 8228 --proxy-port 8229 --json`
     - `fiber-pay --profile freelancer config init --network testnet --rpc-port 8327 --p2p-port 8328 --proxy-port 8329 --json`
  3. Set up the freelancer profile:
     - `fiber-pay --profile freelancer config set fiber.auto_accept_channel_ckb_funding_amount 0 --type number`
     - Confirm it with `config get`.
  4. For both profiles, `config get rpc.listening_addr` must start with `127.0.0.1`. If it doesn't, `config set` it.
  5. Start both nodes:
     - `fiber-pay --profile client node start --daemon`
     - `fiber-pay --profile freelancer node start --daemon`
     - `node ready --json` must succeed for both.
  6. Run `fiber-pay --profile client node info --json` and record `data.version`. If it is not `0.9.1`, record the real value and use it everywhere in place of 0.9.1.
  7. Run `fiber-pay --profile client node status --json` and read `data.balance.fundingAddress`. **Ask the user** to claim testnet CKB at https://faucet.nervos.org/ to that address. Wait until `fundingAddressTotalCkb` is at least 1200.
  8. Run `fiber-pay --profile freelancer node info --json`. Take the address that contains `/tcp/8328/` and replace `/ip4/0.0.0.0/` with `/ip4/127.0.0.1/`. Then run `fiber-pay --profile client peer connect <addr> --json`.
  9. Open and confirm the channel:
     - `fiber-pay --profile client channel open --peer <freelancer pubkey> --funding 1000 --idempotency-key streamhire-ch1 --json`
     - `fiber-pay --profile client channel watch --until CHANNEL_READY --timeout 1800 --json`
  10. Write `.env.example` with exactly the keys under Environment in the architecture notes.
  11. README "Run the nodes": copy the commands above, PowerShell-compatible (use `ConvertFrom-Json`, not `jq`). Add the pinned versions: fiber-pay 0.3.3, fnn 0.9.1.
  12. AGENTS.md: replace "current node line (v0.10.x)" with "fnn v0.9.1 (bundled default of @fiber-pay/cli 0.3.3), pinned; do not upgrade mid-hackathon".
- **Acceptance:** `fiber-pay --profile client channel list --state CHANNEL_READY --json` returns `success:true` with at least one channel whose `pubkey` equals the freelancer pubkey and whose `local_balance` is above 0. Paste the output into the task report.
- **Depends on:** none. Needs the user for the faucet.

### T1 Repository scaffold

- **Tier:** light
- **Files:** `package.json`, `tsconfig.json`, `biome.json`
- **Steps:**
  1. `package.json`:
     - `"type": "module"`, `"private": true`, `"engines": { "node": ">=20" }`.
     - Exact pins: `@fiber-pay/sdk` `0.3.3`. Latest at install time, then pinned exact: `express@5`, `better-sqlite3`, `react@18`, `react-dom@18`.
     - Dev dependencies, pinned exact the same way: `typescript`, `tsx`, `vite@6`, `@vitejs/plugin-react`, `vitest`, `@biomejs/biome`, `concurrently`, `@types/express`, `@types/better-sqlite3`, `@types/react`, `@types/react-dom`, `@types/node`.
  2. Scripts:
     - `dev:server`: `tsx watch --env-file=.env src/server/main.ts`
     - `dev:web`: `vite`
     - `dev`: `concurrently -k npm:dev:server npm:dev:web`
     - `build`: `vite build`
     - `start`: `tsx --env-file=.env src/server/main.ts`
     - `test`: `vitest run`
     - `typecheck`: `tsc --noEmit`
     - `lint`: `biome check .`
     - `pay:once`: `tsx --env-file=.env scripts/pay-once.ts`
     - `smoke`: `tsx --env-file=.env scripts/smoke.ts`
  3. `tsconfig.json`: `strict`, `target ES2022`, `module ESNext`, `moduleResolution Bundler`, `jsx react-jsx`, `noEmit`, `allowImportingTsExtensions`. Include `src`, `scripts`, `tests`.
  4. `biome.json`: generate it with `npx @biomejs/biome init`. Ignore `dist` and `data`.
- **Acceptance:** `npm install` exits 0, and `npx tsc -p tsconfig.json --showConfig` exits 0.
- **Depends on:** none (it can run in parallel with T0).

### T2 First real keysend (the vertical slice)

- **Tier:** standard
- **Files:** `src/server/fiber.ts`, `scripts/pay-once.ts`, `STATUS.md`
- **Steps:**
  1. Implement `fiber.ts` exactly as specified under Adapter in the architecture notes.
     - Import only `FiberRpcClient` and `FiberRpcError` from `@fiber-pay/sdk`.
     - `channelTo` uses `listChannels({ pubkey })` and picks the first channel whose `state.state_name` matches `/CHANNEL_READY|ChannelReady/`.
  2. `pay-once.ts`:
     - Parse `--shannons <int>` (default `1000000`). Reject anything that is not a positive integer.
     - Create the payer and payee adapters from the environment.
     - Get the payee `pubkey`. Record `before = payer.channelTo(pubkey)`; it must be `ready`.
     - Call `sendKeysend` with `MAX_FEE_SHANNONS`.
     - Poll `getPayment` every 1 s, for at most 60 s, until it reaches `Success` or `Failed`.
     - Re-read the channel, retrying up to 5× at 1 s.
     - Print one JSON line: `{ fnnVersion, payeePubkey, amountShannons, paymentHash, status, feeShannons, elapsedMs, localBefore, localAfter }`, with bigint values as strings.
     - Exit 0 only if `status === 'Success'` and `localBefore − localAfter === amount + fee`.
  3. Update `STATUS.md`:
     - Add "Testnet nodes and channel | Working | fnn {version}, funding tx {hash}, {date}".
     - Add "One keysend from script | Working | `npm run pay:once -- --shannons 1000000` on {date}: hash {0x…}, status Success, fee {n} shannons".
     - Change "Payment loop" to Partial.
- **Acceptance:** `npm run pay:once -- --shannons 1000000` exits 0 and prints `"status":"Success"`. STATUS.md contains that payment hash. Commit.
- **Depends on:** T0, T1.

### T3 Money helpers

- **Tier:** light
- **Files:** `src/shared/money.ts`, `tests/money.test.ts`
- **Steps:**
  1. Export the constant `SHANNONS_PER_CKB = 100_000_000n`.
  2. `parseCkb(input: string, maxDecimals = 8): bigint`:
     - Only accepts `^\d+(\.\d+)?$` after trimming.
     - Throws `RangeError` when there are more decimals than `maxDecimals`.
     - Never uses floating point.
  3. `formatCkb(shannons: bigint, decimals: 2 | 8 = 2): string`:
     - Truncates toward zero and pads decimals.
     - Adds thousands separators with `,` in the integer part.
  4. `toHex(n: bigint): `0x${string}``, and `fromHex(h: string): bigint`.
  5. Tests:
     - `parseCkb('1')` = 100000000n.
     - `parseCkb('0.01')` = 1000000n.
     - `parseCkb('1.123456789')` throws.
     - `parseCkb('-1')` and `parseCkb('1e3')` throw.
     - `formatCkb(150000000n)` = `'1.50'`.
     - `formatCkb(123456789012n, 8)` = `'1,234.56789012'`.
     - Hex round-trips.
- **Acceptance:** `npm test -- tests/money.test.ts` passes.
- **Depends on:** T1.

### T4 Session state machine

- **Tier:** standard
- **Files:** `src/server/session.ts`, `src/shared/types.ts`, `tests/session.test.ts`
- **Steps:**
  1. Implement exactly the signatures and rules under State machine in the architecture notes.
  2. Put the `Role`, `SessionState`, `PauseReason`, `EndReason` and `SessionSnapshot` types in `types.ts`.
  3. Tests:
     - The client can start only from `waiting` with both present; the freelancer starting gets `forbidden`.
     - The first tick after start returns `pay` for minute 1, attempt 1.
     - While `inFlight` is set, `activeMs` holds at the boundary.
     - After a success, 59 s of ticks give no pay and 60 s gives pay for minute 2.
     - Two failures move to `paused` with `payment_failed`, and resume resets `failedAttempts`.
     - Being absent at a boundary pauses with the correct offline reason.
     - Reaching the cap ends with `cap_reached` and sends no extra pay.
     - Stop from `live` ends with the role's reason. Stop on an `ended` session gets `invalid_state`.
     - A late success after stop increments `settledMinutes`.
     - An elapsed value of 60000 is clamped to 5000.
- **Acceptance:** `npm test -- tests/session.test.ts` passes, with at least 11 tests.
- **Depends on:** T1.

### T5 SQLite store

- **Tier:** light
- **Files:** `src/server/db.ts`, `tests/db.test.ts`, `.gitignore` (add `data/`)
- **Steps:**
  1. `openDb(path)` creates the parent directory, sets `journal_mode=WAL` and runs the schema under Database in the architecture notes, `CREATE IF NOT EXISTS` style.
  2. Export these functions:
     - `createSession(input) → { id, clientToken, freelancerToken }`. Tokens are 32 random bytes in base64url, stored as SHA-256 hex.
     - `findSessionByToken(id, token) → { row, role } | null`.
     - `loadCore(id)` / `saveCore(id, core)`.
     - `listSessionsInStates(states[])`.
     - `insertAttempt({ sessionId, minute, attempt, amountShannons })`. It throws on unique violation.
     - `markPending(id, hash)`.
     - `markResult(id, { state, feeShannons?, errorCode?, errorMessage? })`.
     - `listSucceeded(sessionId)`.
     - `listPending()`.
     - `listStaleCreated(olderThanIso)`.
     - `reservedShannons(): bigint`, computed in JS from the rows of sessions that are not ended.
  3. Every money value goes in and out as a string or bigint, never a number.
- **Acceptance:** `npm test -- tests/db.test.ts` passes. It uses `:memory:` and checks that:
  - token lookup works and a wrong token returns null;
  - a duplicate `(session, minute)` non-failed insert throws;
  - after a failed row, a retry insert succeeds;
  - `reservedShannons` is correct.
- **Depends on:** T3, T4.

### T6 Payment scheduler

- **Tier:** standard
- **Files:** `src/server/scheduler.ts`, `tests/scheduler.test.ts`
- **Steps:**
  1. Write `class Scheduler` with:
     - A constructor taking `{ db, payer: FiberAdapter, payeePubkey: string, maxFeeShannons: bigint, presence: { isPresent(id, role, nowMs): boolean }, onChange(id): void, now?: () => number }`.
     - `start()` and `stop()`.
     - `tickOnce(): Promise<void>`.
  2. Implement the four steps under Scheduler in the architecture notes, in that order. Keep a `lastTickAt` map per session to compute elapsed time.
  3. Log structured JSON (`{ evt, sessionId, minute, attempt, paymentHash, status }`) on every payment transition.
  4. Tests use a fake adapter, a fake clock and an in-memory db:
     - Start, then minute 1 is sent and settled, giving `settledMinutes` 1.
     - A minute that stays `Inflight` across 10 ticks has `sendKeysend` called exactly once.
     - Two `Failed` attempts end in `paused` with `payment_failed`.
     - A `sendKeysend` that throws marks the row `failed` with `node_unreachable`.
     - A cap of 2 sends exactly 2 payments and then ends.
     - A stale `created` row becomes `interrupted`.
- **Acceptance:** `npm test -- tests/scheduler.test.ts` passes.
- **Depends on:** T2, T5.

### T7 Presence, SSE hub and snapshot

- **Tier:** standard
- **Files:** `src/server/events.ts`, `src/server/snapshot.ts`
- **Steps:**
  1. `events.ts` exports `PresenceRegistry` and `SseHub`:
     - `PresenceRegistry` has `connect(id, role)` and `disconnect(id, role, nowMs)`. `isPresent(id, role, nowMs)` is true if a connection is open, or the last one closed less than 30 s ago.
     - `SseHub` has `subscribe(id, role, res)`, which writes the SSE headers, keeps the response, and calls presence `connect`/`disconnect` on close.
     - `SseHub.publish(id, snapshotForRole: (role) => SessionSnapshot)` sends the role-specific snapshot to each subscriber.
     - It also sends a ping comment every 15 s.
  2. `snapshot.ts` exports `buildSnapshot(db, id, role, presence, channel: ChannelSummary, explorerTxUrl, nowMs): SessionSnapshot`:
     - `capShannons = rate × cap`.
     - `settledShannons = Σ amount over succeeded rows`.
     - `settling` comes from the in-flight row's `created_at`.
     - `lastError` comes from the latest failed row, mapped to the UI copy table.
- **Acceptance:** `npm run typecheck` exits 0, and `npm test` still passes.
- **Depends on:** T5, T6.

### T8 HTTP API and server bootstrap

- **Tier:** light
- **Files:** `src/server/config.ts`, `src/server/api.ts`, `src/server/main.ts`
- **Steps:**
  1. `config.ts` reads and validates the environment keys under Environment in the architecture notes. A missing or invalid value throws, naming the key. `HOST` defaults to `127.0.0.1`.
  2. `api.ts` exports `createApp(deps)` with exactly the routes and rules in the API table. Tokens never appear in logs.
  3. `main.ts`:
     - Load the config and open the db.
     - Create the payer and payee adapters and read the payee `nodeInfo`. If it fails, exit 1 with "Freelancer node not reachable at PAYEE_RPC_URL".
     - Cache `channelTo` and refresh it every 10 s.
     - Start the Scheduler, with `onChange` publishing through `SseHub`.
     - If `dist/web/index.html` exists, serve `dist/web`, with SPA fallback for `/` and `/s/*`.
     - `listen(PORT, HOST)`.
- **Acceptance:** With the nodes running, run `npm run dev:server`, then:
  - `curl.exe -s http://127.0.0.1:8787/api/health` returns `"ready":true`.
  - `curl.exe -s -X POST http://127.0.0.1:8787/api/sessions -H "Content-Type: application/json" -d "{\"clientName\":\"Ana\",\"freelancerName\":\"Ben\",\"rateCkb\":\"0.01\",\"capMinutes\":2}"` returns 201 with three ids or tokens.
  - A `rateCkb` of `"0.001"` returns 400.
- **Depends on:** T7.

### T9 End-to-end smoke test against real nodes

- **Tier:** standard
- **Files:** `scripts/smoke.ts`, `STATUS.md`, `README.md`
- **Steps:**
  1. `smoke.ts` (base URL from `SMOKE_BASE_URL`, default `http://127.0.0.1:8787`):
     - Create a session with rate `0.01` and cap 2.
     - Open both SSE streams with `fetch` and a body reader. They hold presence.
     - Wait 2 s, then POST `start` as the client.
     - Read snapshots until `settledMinutes >= 1` and `minutes[0].paymentHash` starts with `0x`, waiting at most 60 s.
     - POST `stop` as the freelancer, then assert `state === 'ended'` and `endReason === 'freelancer_stopped'`.
     - Print a JSON summary. Exit 0 on success and 1 otherwise.
  2. STATUS.md: set "Payment loop (prepay, per-minute keysend, stop)" to Working (API), with the command and payment hash. Add "Presence gate" and "Cap" rows as Partial (unit-tested), citing the `npm test` output.
  3. README Commands: replace "not chosen yet" with the real install, dev, test, lint and smoke commands.
- **Acceptance:** With `npm run dev:server` running, `npm run smoke` exits 0 and prints a real payment hash. Commit.
- **Depends on:** T8.

### T10 Apply the design direction already decided

- **Tier:** light
- **Files:** `src/web/styles/tokens.css` (or the single token file path DESIGN.md names), `index.html`, `vite.config.ts`
- **Steps:**
  1. Stop if `docs/design/DESIGN.md` does not exist (see Risks).
  2. Copy every token defined in DESIGN.md into the one token CSS file, as `:root` custom properties, using DESIGN.md's names and values verbatim. Follow docs/design/DESIGN.md; add no tokens.
  3. `index.html`:
     - `<div id="root">` and the script `/src/web/main.tsx`.
     - Font links only if DESIGN.md names them.
     - Title "StreamHire".
  4. `vite.config.ts`:
     - React plugin.
     - `build.outDir: 'dist/web'`.
     - `server.proxy` sending `/api` to `http://127.0.0.1:8787`, with no buffering so SSE works.
- **Acceptance:** Every `--*` property in the token file appears in DESIGN.md, and none is missing. The reviewer checks this with `rg -o -- "--[a-z0-9-]+" src/web/styles/tokens.css` against DESIGN.md.
- **Depends on:** T1. Can run in parallel with T2–T9 once DESIGN.md exists.

### T11 Web shell and API client

- **Tier:** light
- **Files:** `src/web/main.tsx`, `src/web/App.tsx`, `src/web/api.ts`
- **Steps:**
  1. `api.ts` exports:
     - `createSession`, `getSession`, `command(id, token, 'start' | 'pause' | 'resume' | 'stop')`.
     - `useSessionStream(id, token): { snapshot, connected }`. It uses `EventSource` on `/api/sessions/:id/events?token=` and reconnects, which the browser does by default.
     - `messageFor(code)`, following the error-message table under UI copy.
  2. `App.tsx`:
     - `/` renders `<Setup/>`.
     - `/s/:id` reads the token from `location.hash` `#k=`, saves it in `sessionStorage` under `sh:{id}`, and removes the hash with `history.replaceState`.
     - It renders `<Room/>` when `snapshot.state === 'waiting'` and `<Live/>` otherwise.
     - Any other path renders a link back to `/`.
     - Stub the three screens with placeholder components (replaced in T12–T14).
  3. `main.tsx` imports the token file, then `app.css`, then renders.
- **Acceptance:** `npm run typecheck` and `npm run build` exit 0.
- **Depends on:** T8, T10.

### T12 S1 landing and setup

- **Tier:** light
- **Files:** `src/web/screens/Setup.tsx`, `src/web/components/Notices.tsx`, `src/web/styles/app.css`
- **Steps:**
  1. Build S1 exactly as in UI copy: fields, the "Most you can spend" line computed with `parseCkb` and `formatCkb`, and the single primary CTA.
  2. `Notices.tsx` exports `TestnetBanner` and `NotInThisDemo` (with the Mocked tags). Use them on all screens.
  3. Validate on the client with the same limits as the server. Errors are tied to their inputs with `aria-describedby`.
  4. Follow docs/design/DESIGN.md; add no tokens. S1 layout and type come from DESIGN.md's S1 section.
- **Acceptance:** With `npm run dev`, submitting the defaults lands on `/s/<id>`. A rate of `0.001` shows the inline error. `npm run lint` passes.
- **Depends on:** T11.

### T13 S2 session room

- **Tier:** light
- **Files:** `src/web/screens/Room.tsx`, `src/web/components/CopyField.tsx`
- **Steps:**
  1. Client and freelancer views exactly as in UI copy.
  2. `CopyField`: a read-only input plus a "Copy link" button. After copying, the button says "Copied", announced with `aria-live="polite"`.
  3. Show the disabled-start reason next to the button.
  4. Start calls `command(...,'start')`. A 409 `peer_offline` shows the matching message.
  5. Follow docs/design/DESIGN.md; add no tokens (S2).
- **Acceptance:** Open the client link in one browser profile and the freelancer link in another. "{name} is here" appears within 2 s, Start becomes enabled, and pressing it switches both screens to S3.
- **Depends on:** T12.

### T14 S3 live session with the per-minute settled tally

- **Tier:** light
- **Files:** `src/web/screens/Live.tsx`, `src/web/components/Tally.tsx`
- **Steps:**
  1. Render every state and status line from UI copy, using only `snapshot` fields.
  2. `Tally` lists `snapshot.minutes` (settled only), newest last, with tabular figures. A new row uses DESIGN.md's signature motion for "settled minute", and respects `prefers-reduced-motion`.
  3. Pause, Resume and Stop, with the confirm dialog for Stop (a native `<dialog>`). The status line is in an `aria-live="polite"` region.
  4. The ended state stays on this screen, with the funding transaction explorer link.
  5. Follow docs/design/DESIGN.md; add no tokens (S3).
- **Acceptance:** In the two-browser demo, minute 1 appears in the ledger within 10 s of Start. Pause stops the timer on both screens. Stop from the freelancer side ends the session on both. The settled total equals the sum of the rows.
- **Depends on:** T13.

### T15 Architecture and limitations doc

- **Tier:** light
- **Files:** `docs/architecture.md`, `README.md`
- **Steps:**
  1. Copy the Decisions table and the architecture notes from this plan.
  2. Add a Mermaid diagram: browser → API/SSE → scheduler → adapter → client fnn → channel → freelancer fnn.
  3. Add the honest limitations:
     - The operator runs both demo nodes.
     - There is a single channel.
     - No refund for a partial minute.
     - Tokens are bearer links.
     - A crash between insert and send marks the minute `interrupted`.
     - Mocked: fiat, tax, KYC, disputes.
  4. README: add "What is real", generated from STATUS.md rows, and a link to the architecture doc.
- **Acceptance:** `npx @mermaid-js/mermaid-cli -i docs/architecture.md -o %TEMP%\arch.md` exits 0, or the reviewer confirms the diagram renders in the GitHub preview.
- **Depends on:** T9.

### T16 Pre-deploy review gate

- **Tier:** strong (reviewer)
- **Files:** none (review only)
- **Steps:** Review the branch diff against this plan. Check:
  - Only `fiber.ts` imports the SDK.
  - No `number` is used for money.
  - fnn RPC is bound to localhost in both profiles.
  - No token reaches logs.
  - Express listens on `HOST=127.0.0.1`.
  - Every STATUS.md Working row has a command and its output.
  - No secrets are tracked: `git ls-files | rg -i "(\.env$|sk$|key|seed)"` returns nothing.
- **Acceptance:** A written pass, or a list of blocking findings that become new tasks.
- **Depends on:** T14, T15.

### T17 Hosted deployment (VPS)

- **Tier:** standard
- **Files:** `deploy/Caddyfile`, `deploy/streamhire.service`, `README.md` (Deploy section)
- **Steps:**
  1. On the VPS, install Node 20+ and `@fiber-pay/cli@0.3.3`. Repeat T0 steps 2–9 with `FIBER_KEY_PASSWORD` set in the systemd environment. This means a new faucet claim and a new channel on the VPS.
  2. Also set both profiles' `fiber.listening_addr` to `/ip4/127.0.0.1/tcp/<p2p>`.
  3. Caddyfile: `{domain} { reverse_proxy 127.0.0.1:8787 { flush_interval -1 } }`. `flush_interval -1` keeps SSE streaming.
  4. The systemd unit runs `npm run start` from the repo directory. It sets `EnvironmentFile=/etc/streamhire.env` and `Restart=on-failure`.
  5. Firewall: allow 22, 80 and 443 only, at both the provider layer and `ufw`.
  6. Run `npm ci && npm run build`, then start the service.
- **Acceptance:**
  - `SMOKE_BASE_URL=https://{domain} npm run smoke` exits 0 from the laptop.
  - From the laptop, `curl.exe -m 5 http://{vps-ip}:8227` and `curl.exe -m 5 http://{vps-ip}:8327` both fail to connect.
  - Record both in STATUS.md, including a "Hosted UI" row.
- **Depends on:** T16.

### T18 Final verification

- **Tier:** light
- **Files:** `STATUS.md`
- **Steps:**
  1. Run `npm run typecheck`, `npm run lint`, `npm test` and `npm run smoke`, both locally and against the hosted URL.
  2. Run the ui-verify skill on S1, S2 and S3 at 390, 768 and 1280 px. Include keyboard-only flow, reduced motion, console errors and contrast. Fix any failures through new light tasks.
  3. Update STATUS.md with every command and its result. Nothing is marked Working without output.
- **Acceptance:** All four commands exit 0, ui-verify reports a pass, and STATUS.md is current. Commit.
- **Depends on:** T17.

## Risks and escalation triggers

The implementer should stop and ask in any of these cases:

- **Version mismatch.** `fiber-pay --version` is not 0.3.3, or `node info` reports an fnn version other than 0.9.1. Record what you find and ask before upgrading anything.
- **Node start fails.**
  - `node start` cannot download the Windows binary.
  - It asks for a key password interactively.
  - The daemon dies when the shell closes.
- **Channel does not open.** `channel open` fails or is still not `CHANNEL_READY` after 30 minutes. In that case:
  1. Capture `fiber-pay --profile client logs --source all --tail 120` and `job list --json`.
  2. If the error mentions the acceptor funding, revert the freelancer's `auto_accept_channel_ckb_funding_amount` to the default, fund the freelancer node from the faucet too, and record that change.
- **Keysend fails.** `send_payment` with `keysend: true` returns `Failed` or an RPC error on a ready direct channel. Do not switch to invoices or hold invoices on your own. Report the raw error and the node logs.
- **Balance check fails.** `localBefore − localAfter` does not equal `amount + fee` within 5 s. That means our settled definition may be wrong.
- **Possible double payment.** Any situation where a second `sendKeysend` could fire for the same minute while one is `Inflight`.
- **Native build fails.** `better-sqlite3` fails to install. Ask before switching storage.
- **DESIGN.md missing.** It does not exist when T10 starts. Do not invent visual choices; ask for the design-director output.
- **Hosting blocked.** There is no VPS or domain by T17. Ask, and do not expose a laptop node through a tunnel without approval.
- **Scope pressure.** Any change that would need a fourth screen before the first settled minute, or would show unsettled payments in the ticker.

## Open questions

1. **Does a newer @fiber-pay/cli bundle fnn v0.10.x?** It could not be checked: npm, web and shell were blocked in this session. Assumption: stay on CLI 0.3.3 with fnn v0.9.1. Our two nodes talk only to each other, so v0.10 adds nothing for the demo.
2. **Faucet amount and access.** Assumption: the user can claim at least 1200 testnet CKB to the client node's funding address on day 1. The channel takes 1000, and the rest covers on-chain fees.
3. **Can the freelancer accept the channel with zero funding?** Assumption: yes, with auto-accept funding set to 0. The fallback is in Risks.
4. **Does fnn v0.9.1 accept keysend by default?** Assumption: yes, with no receiver configuration needed. T2 proves or disproves it on day 1.
5. **Hosting.** Assumption: a small Linux VPS (Ubuntu) and a domain for Caddy TLS are available by about 13 Dec.
6. **Demo rate and cap.** Assumption: the defaults are 1.00 CKB per minute and a 30-minute cap, while the smoke tests use 0.01 CKB and 2 minutes. There is no fiat rate anywhere.
7. **Signature motion and the token file path.** Assumption: both come from `docs/design/DESIGN.md`. If DESIGN.md names a token path other than `src/web/styles/tokens.css`, use its path in T10 and T11.

I'm putting the plan together now.
