# StreamHire brief

Locked on 2026-12-04 for the Fiber Product Hackathon (4–18 Dec 2026). Submission through CKBoost. New project. Testnet only.

## One sentence

Remote clients and freelancers on short paid calls struggle to trust each other because someone always pays or works first. StreamHire sends one Fiber keysend per minute from a pre-funded session, so neither side is exposed for more than one minute.

## Audience

A client hiring an expert for a live call or office hours, and the freelancer on that call. Not shift workers, not marketplaces of thousands, not agent-to-agent APIs.

## What the demo must show

One session. The client sets a rate and a cap. The timer runs. A real testnet keysend settles each minute. Either side can stop. The ticker shows only payments that have settled. Three screens or fewer from the first view to that payment.

## Real versus mocked

Real: channel funding, per-minute keysend, pause and stop, cap, live ticker.
Mocked, and labeled in the UI: fiat cash-out, tax, KYC, dispute handling.

## Fiber facts that constrain the build

- Use keysend. Do not use a hold invoice for the per-minute amount. A hold invoice settles or returns the whole invoice.
- One payment per minute, not per second.
- The worker must be online to receive. The open session screen is that presence.
- 125 in-flight payments is the default channel cap and cannot be changed after open. Settled keysends do not sit in flight, so a normal session stays under it.
- No shared public Fiber LSP. The project runs its own node.
- Money is integer shannons inside. Format CKB only at the UI. No invented fiat rate.
- Node RPC stays private. Testnet keys only. Never commit secrets.

## Hackathon evidence still required

Named audience and a sourced market note, how the first hundred users are reached, why a channel beats cards for this, architecture, honest limitations, hosted UI, and a video of the Fiber flow.
