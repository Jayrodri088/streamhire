# StreamHire

A client and a freelancer run a short paid call. The client prepays a session. StreamHire sends one Fiber testnet keysend per minute. Either side can stop. The screen shows only settled payments.

## Commands

- Install: `npm install`
- Dev: `npm run dev`
- Test: `npm test`
- Lint: `npm run lint`
- Typecheck: `npm run typecheck`
- Smoke test of the Fiber payment: not written yet. It must create a session, pay one minute, and assert the settled state.

## Sources of truth

- CKB: https://docs.nervos.org/llms.txt
- Fiber: https://www.fiber.world/docs and its API reference. Do not guess RPC shapes.
- Product decisions: `docs/brief.md`
- Visual decisions: `docs/design/DESIGN.md` once it exists. Do not invent tokens.
- Build order: `docs/plans/`

## Skills to use

- fiber-hackathon-brief before scope changes.
- fiber-app-architecture before Fiber or backend code.
- payment-ux-and-cta for screens, states, and button labels.
- design-direction: follow DESIGN.md.
- ui-verify before calling any UI task done.
- plan-then-build: strong model plans, lighter model implements one task at a time.
- technical-writing and unslop before a document, a report, generated text, a commit message, or an explanation.
- deslop on code that reads like generated filler. verify-this before a claim that something works. check-compiler-errors after a type change. control-ui when a screen changes.
- tdd before a behavior change. diagnosing-bugs when a command fails. code-review before calling a branch done. domain-modeling when a product term is still fuzzy.
- fiber-pay for node, channel, and payment commands. Fiber target for this project is fnn v0.9.1 (bundled default of @fiber-pay/cli 0.3.3), pinned; do not upgrade mid-hackathon. Confirm the installed binary before coding.

## Rules

- Testnet only. Never commit keys, seeds, or .env files. Never expose node RPC publicly.
- Money is integer shannons internally. Format at the UI edge only.
- Keep STATUS.md current: Working, Partial, or Mocked. Never mark Working without a command and its output.
- No claim of "works" without a command that was run.
- Keep changes small. Commit a working state after each accepted task.
