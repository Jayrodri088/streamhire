# DESIGN.md: StreamHire

Status: draft Owner: StreamHire Last updated: 2026-12-07

## 0. Direction adopted 2026-12-07

Prototype B (warm consumer app) is the direction. Where this section disagrees with sections 2 to 8, this section wins.

- **Language:** a warm consumer app. Schibsted Grotesk for every word on screen, including headlines, the big amount, and the wordmark. The mark is two drawn bars, not a letter. See `docs/design/BRAND.md`.
- **Colour:** cream page `#FBF5EC`, white cards `#FFFFFF`, sand `#F3E7D6`, ink `#241A14`, muted `#6A5A4C`. Tomato `#C8402A` (hover `#A9331F`) is the primary button, the line under the amount, and the live dot. Teal `#1D6B5F` on `#DFF0EA` is only for a paid tick. The demo banner is `#FFE3A3`.
- **Shape:** cards 20px, fields 12px, buttons fully rounded. One soft shadow on cards: `0 14px 34px -16px rgba(84, 48, 20, 0.3)`.
- **Copy:** plain words for someone who has never heard of CKB. Do not show testnet, KYC, fiat, mocked, settled, cap, channel, node, keysend, shannon, or Lightning. Do not call the product a demo, and do not list features that are not built. Say "price per minute", "minute limit", "paid", and "your expert".
- **First screen:** the headline, the setup form, and a sample live-call card. The sample is labeled as sample data.
- **Buttons:** one tomato primary button per view. It looks ready on arrival. Empty fields are checked when the person submits or leaves a field, not by greying the button out.

Everything below is binding except where section 0 disagrees. Implementers may not add values that are not in this file.

## 1. Brief

- **Audience:** A client paying an expert for a short live call or office-hours slot, and the freelancer on that call. Neither is a crypto user. Both are mid-call, often with a video window open beside StreamHire, on a desktop browser or a phone held in one hand.
- **Feeling:** Calm certainty while money moves. Nothing flashes, nothing guesses. The number only changes when money has actually arrived.
- **Job it makes effortless:** Start a session, watch the settled amount go up once a minute, and stop it with one action.
- **Must never resemble:** Upwork (profile cards, star ratings, green marketplace chrome). A purple-gradient web3 landing page. A trading terminal (dark, dense, red/green tickers, charts). Clasp (useclasp.xyz), whose layout and stream visuals must not be copied. A generic SaaS card grid. The previous CKB hackathon builds in this workspace (near-black backgrounds, radial glow gradients, lime/green signal colour, glass panels).
- **Surfaces and devices:** A short marketing first screen that also holds the setup form. A small web app with a session room and a live session screen. Phone (375 px) and desktop (1280 px) are equally important. Tablet (768 px) must work. Testnet only.

## 2. Concept and language

- **Concept (one sentence):** A receipt that writes itself in ink, one line for every minute that has actually been paid.
- **The single idea the whole design serves:** Only paid minutes get ink. Anything not yet settled is muted text or a caption. It is never a number in the tally and never a line on the receipt.
- **Design language (one):** Editorial.
- **Why it fits:** Editorial design is the language of printed records people already trust: receipts, timesheets, invoices, the financial page. A large serif numeral on warm paper, hairline rules and generous whitespace say "this is settled and on the record". That is the calm certainty the product promises. Editorial design also leaves room for exactly one moving thing, the tally, so the signature moment carries the screen without competing effects. Two people on a call need a page they can read at a glance, not a data console.
- **Rejected, and why:**
  - _Technical instrument:_ Dense data, mono type and a single signal colour lead straight to the trading terminal this product must never resemble. The previous CKB builds in this workspace already used that dark instrument look with green signals. Two people on a call do not need density.
  - _Cinematic dark:_ Light as material, high contrast and grain would turn a quiet receipt into a show. It would also look like the dark, glowing wallets from earlier hackathon projects. Calls happen in daylight offices, and a dark spectacle undermines "calm".

## 3. Tokens

All tokens live in one file (`tokens.css` or the Tailwind theme generated from it). Components use only these variables.

### Colour (OKLCH)

Dominant: warm paper and ink, both on a warm hue (65–85). Sharp accent: cobalt "signature ink", used only for the settle rule, the live dot, focus rings and inline links. Primary buttons are filled with ink, not accent. Contrast ratios are estimated from OKLCH lightness. Verify every pair with an OKLCH-aware checker during `ui-verify`.

| Token          | Value                        | Use                                                                              | Contrast check                                               |
| -------------- | ---------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| --bg           | oklch(0.965 0.010 85)        | Page background (warm paper)                                                     | Base                                                         |
| --surface      | oklch(0.990 0.005 85)        | Setup sheet, receipt panel, inputs, sticky action bar, mobile sheet              | Base                                                         |
| --surface-sunk | oklch(0.935 0.012 85)        | Disabled button fill, receipt header strip, secondary button hover               | Base                                                         |
| --text         | oklch(0.210 0.015 65)        | Body text, headings, tally digits, primary button fill                           | 16.0:1 on --bg, 17.2:1 on --surface ✓                        |
| --text-muted   | oklch(0.470 0.016 65)        | Secondary text, labels, captions, "CKB" unit                                     | 6.2:1 on --bg, 6.6:1 on --surface, 5.6:1 on --surface-sunk ✓ |
| --text-faint   | oklch(0.620 0.012 70)        | Disabled labels only (exempt). Never used for information.                       | 3.3:1 on --bg (disabled only)                                |
| --rule         | oklch(0.870 0.012 80)        | Hairlines between rows and sections (decorative)                                 | Decorative, exempt                                           |
| --rule-strong  | oklch(0.600 0.014 70)        | Input borders, segmented boundaries (UI component boundary)                      | 3.6:1 on --bg, 3.8:1 on --surface ✓ (≥3:1)                   |
| --action       | var(--text)                  | Primary button fill                                                              | Label on fill 17.2:1 ✓                                       |
| --action-hover | oklch(0.320 0.016 65)        | Primary button hover fill                                                        | Label on fill ≈12:1 ✓                                        |
| --on-action    | var(--surface)               | Primary button label                                                             | See above                                                    |
| --accent       | oklch(0.480 0.160 258)       | Settle rule, live dot, focus ring, inline links. Never a button fill.            | 5.9:1 on --bg, 6.3:1 on --surface ✓                          |
| --accent-tint  | oklch(0.930 0.035 258)       | `::selection` background only                                                    | --text on it ≈14:1 ✓                                         |
| --success      | oklch(0.500 0.110 152)       | "Settled" pill, "Call ended" success mark                                        | 5.4:1 on --bg, 5.2:1 on --success-tint ✓                     |
| --success-tint | oklch(0.950 0.030 152)       | Success pill background                                                          | Base                                                         |
| --warning      | oklch(0.500 0.110 70)        | Testnet tag border and text, "Needs funding" pill, banner bottom rule            | 5.4:1 on --bg, 4.9:1 on --warning-tint ✓                     |
| --warning-tint | oklch(0.930 0.060 85)        | Testnet banner background, warning pill background                               | --text on it ≈15:1 ✓                                         |
| --error        | oklch(0.510 0.170 27)        | Failed pill, field error border and message, error panel headline mark           | 5.2:1 on --bg, 5.0:1 on --error-tint ✓                       |
| --error-tint   | oklch(0.950 0.025 27)        | Error panel background, failed pill background                                   | Base                                                         |
| --info         | oklch(0.480 0.050 220)       | "Connecting" and "Sending" pills, neutral notices (approaching cap, reconnected) | 5.9:1 on --bg, 5.6:1 on --info-tint ✓                        |
| --info-tint    | oklch(0.950 0.015 220)       | Info pill and notice background                                                  | Base                                                         |
| --scrim        | oklch(0.210 0.015 65 / 0.32) | Backdrop behind the mobile receipt sheet                                         | Decorative                                                   |

- **Selection:** `::selection { background: var(--accent-tint); color: var(--text); }`
- **Meta:** `theme-color` uses the sRGB conversion of --bg, `#F6F3EC` (converted 2026-12-07 in `scripts/build_brand.py`).

**Dark mode:** Not in scope for v1. StreamHire ships one light paper look on purpose, partly to stay clear of the earlier dark CKB projects. Set `color-scheme: light`. Never auto-invert. If dark mode is added later, design it as its own token set and record it in the change log.

### Type

- **Families (licence confirmed: yes, SIL Open Font License 1.1 via Google Fonts, self-hosted):**
  - **Display: Source Serif 4** (variable, `opsz` 8–60, `wght` 200–900). Used for the tally, all amounts in the tally and session terms, and h1/h2. Roman only, no italic files.
  - **Text: Schibsted Grotesk** (variable, `wght` 400–700). Used for UI text, labels, buttons, inputs, receipt rows, captions and the banner.
  - **Mono: Red Hat Mono** (400 and 500). Used only for payment IDs and the invite link in `CopyField`. Never used for amounts.
- **Stacks:**
  - `--font-display: "Source Serif 4", "Iowan Old Style", Georgia, serif;`
  - `--font-text: "Schibsted Grotesk", "Helvetica Neue", Arial, sans-serif;`
  - `--font-mono: "Red Hat Mono", ui-monospace, "Cascadia Mono", Consolas, monospace;`
- **Loading:** Self-hosted WOFF2 files with a Latin subset (digits, punctuation and `·…–` included) and `font-display: swap`. Preload Source Serif 4 and Schibsted Grotesk only.
- **Scale (fluid clamp, 375 px to 1280 px):**

| Token        | Value                                       | Approx px (375 → 1280) | Use                                                        |
| ------------ | ------------------------------------------- | ---------------------- | ---------------------------------------------------------- |
| --step--1    | clamp(0.8125rem, 0.79rem + 0.1vw, 0.875rem) | 13 → 14                | Helper text, captions, pills, receipt second line, banner  |
| --step-0     | clamp(1rem, 0.96rem + 0.18vw, 1.0625rem)    | 16 → 17                | Body text, buttons, inputs, receipt first line             |
| --step-1     | clamp(1.1875rem, 1.12rem + 0.3vw, 1.375rem) | 19 → 22                | Input values, session clock, wordmark, state detail on S2  |
| --step-2     | clamp(1.5rem, 1.36rem + 0.6vw, 1.875rem)    | 24 → 30                | Sheet headings, step numerals, "Call ended" summary amount |
| --step-3     | clamp(2rem, 1.7rem + 1.3vw, 2.75rem)        | 32 → 44                | State headlines (session room, ended, expired)             |
| --step-4     | clamp(2.5rem, 1.9rem + 2.8vw, 4.25rem)      | 40 → 68                | Landing h1 only                                            |
| --step-tally | clamp(4.5rem, 3rem + 9vw, 10rem)            | 82 → 160               | The live tally only                                        |

- **Roles:**
  - **Tally:** Source Serif 4 400, `--step-tally`, line-height 0.9, tracking -0.035em, `font-variant-numeric: tabular-nums lining-nums`, colour --text. The unit "CKB" sits after the number in Schibsted Grotesk 500 at 0.22em of the tally size, colour --text-muted, `margin-inline-start: 0.25em`, aligned to the baseline.
  - **h1 (landing):** Source Serif 4 400, `--step-4`, line-height 1.05, tracking -0.025em, `max-width: 16ch`, `text-wrap: balance`.
  - **h2 and state headlines:** Source Serif 4 500, `--step-3`, line-height 1.1, tracking -0.015em, `text-wrap: balance`.
  - **Sheet headings:** Source Serif 4 500, `--step-2`, line-height 1.15.
  - **Kicker label** (for example "PAID SO FAR"): Schibsted Grotesk 600, `--step--1`, uppercase, tracking 0.08em, colour --text-muted. Use at most one per screen region.
  - **Body:** Schibsted Grotesk 400, `--step-0`, line-height 1.55, tracking 0, `text-wrap: pretty`, measure `66ch`.
  - **Buttons:** Schibsted Grotesk 600, `--step-0`, tracking 0.005em.
  - **Small text:** Schibsted Grotesk 400/500, `--step--1`, line-height 1.4.
- **Features:** Every amount, clock and minute count uses `font-variant-numeric: tabular-nums lining-nums`. Keep `font-kerning: normal` and `font-optical-sizing: auto` (Source Serif 4 switches to its display cut at large sizes). Put a non-breaking space between an amount and "CKB".
- **Amount format:** Use `Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })` followed by " CKB". The rate input accepts at most 2 decimals and at least 0.01 CKB, so every amount in the product shows exactly 2 decimals. Never show shannons. Never show fiat.

### Space, shape, elevation

- **Base unit and scale (4 px base):** `--space-1: 4px`, `--space-2: 8px`, `--space-3: 12px`, `--space-4: 16px`, `--space-5: 24px`, `--space-6: 32px`, `--space-7: 48px`, `--space-8: 64px`, `--space-9: 96px`, `--space-10: 144px` (the deliberate large step, used only above the tally on desktop and above the landing h1).
- **Sizes:** `--control-h: 48px` (all buttons and inputs, never below 44 px), `--pill-h: 28px`, `--banner-h: 36px` (desktop minimum; wraps on mobile), `--masthead-h: 64px`, `--row-h: 56px` (receipt rows), `--content-max: 1200px`, `--measure: 66ch`.
- **Radius rules:** `--radius-0: 0` for panels, sheets, the receipt and rules. `--radius-1: 2px` for buttons, inputs, the testnet tag and the mobile sheet's top corners. `--radius-pill: 999px` only for status pills and the 8 px live dot. No other radii exist.
- **Borders:**
  - `--border-hair: 1px solid var(--rule)` separates receipt rows, the how-it-works list and section breaks.
  - `--border-control: 1px solid var(--rule-strong)` outlines inputs.
  - `--border-strong: 1px solid var(--text)` outlines secondary buttons and draws the masthead's bottom rule on the live screen.
  - `--settle-rule: 2px` is the thickness of the cobalt settle rule (signature only).
- **Elevation (three levels, no other shadows):**
  - Level 0: page on --bg.
  - Level 1: --surface with `--border-hair` and no shadow. Used for the receipt panel, session terms block and sticky action bar.
  - Level 2: --surface with `--shadow-sheet`. Used only for the landing setup sheet and the mobile receipt sheet. `--shadow-sheet: 0 1px 0 oklch(0.210 0.015 65 / 0.05), 0 2px 6px -2px oklch(0.300 0.030 65 / 0.10), 0 18px 40px -16px oklch(0.300 0.030 65 / 0.22);`
- **Z-index:** `--z-sticky: 20` (mobile action bar, desktop receipt), `--z-banner: 30` (testnet banner), `--z-scrim: 39`, `--z-sheet: 40`.
- **Focus:** `outline: 2px solid var(--accent); outline-offset: 2px;` on every interactive element when `:focus-visible`. On primary (ink) buttons use `outline-offset: 3px`. Never remove outlines.

### Motion

Motion exists to confirm a payment or a state change. There are no decorative entrances, no scroll animations and no spinners. Only transform and opacity animate. Hover colour changes are instant (0 ms).

| Name     | Easing                                         | Duration                | Use                                                                                                                                                                    |
| -------- | ---------------------------------------------- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| feedback | `--ease-press: cubic-bezier(0.25, 1, 0.5, 1)`  | `--dur-feedback: 140ms` | Button press `scale(0.98)` and release. "Copied" label crossfade. Reduced-motion fades.                                                                                |
| state    | `--ease-swap: cubic-bezier(0.65, 0, 0.35, 1)`  | `--dur-state: 280ms`    | Caption crossfades, state panel swaps (opacity), button label swaps, mobile sheet open and close (translateY 100% to 0), new receipt row fade-in, settle rule fade-out |
| entrance | `--ease-settle: cubic-bezier(0.16, 1, 0.3, 1)` | `--dur-settle: 560ms`   | Reserved for the signature tally resolve and its settle rule draw (280 ms). There is no page entrance animation anywhere.                                              |

Supporting constants: `--stagger-digit: 40ms` (capped at 3 steps, 120 ms total) and `--hold-settled: 800ms`.

**Reduced motion behaviour (`prefers-reduced-motion: reduce`):**

- Nothing translates or scales.
- Button press: no scale.
- State swaps: instant.
- Mobile sheet: opacity 0→1 over `--dur-feedback`, no slide.
- Tally: changed digits crossfade by opacity over `--dur-feedback`. The settle rule appears at full width with opacity 0→1 over `--dur-feedback`, holds `--hold-settled`, then fades over `--dur-state`.
- Captions and receipt rows: swap instantly.

## 4. Composition

- **Grid and breakpoints:**
  - Mobile, 0–599 px: 4 columns, 16 px gutter, 20 px side margins.
  - Tablet, 600–1023 px: 8 columns, 24 px gutter, 32 px margins.
  - Desktop, 1024 px and up: 12 columns, 24 px gutter, content max 1200 px, side margins `max(40px, (100vw - 1200px) / 2)`.
  - Verify at 375, 768 and 1280 px.
- **Screen count (first view to first settled minute):**
  - Client: (1) landing with setup, (2) session room (fund, invite, start), (3) live session. The first settled minute happens on screen 3.
  - Freelancer: (1) join from the invite link, (2) live session.
  - The "Call ended" summary comes after the first payment and does not count.
- **Persistent chrome on every screen:**
  - **Testnet banner:** Sticky top, full width, --warning-tint background with a 1px --warning bottom rule. Text in `--step--1`, weight 500, --text, left-aligned.
    - Desktop copy: "Testnet. Every payment here uses test CKB, which has no cash value." followed by the link "What's real" (accent link, jumps to the honesty note).
    - Mobile copy: "Testnet: test CKB only, no cash value."
    - It cannot be dismissed.
  - **Masthead (`--masthead-h`):** Wordmark "StreamHire" in Source Serif 4 600 at `--step-1`, followed by a "TESTNET" tag. On the live screen, the right side shows the session pill and the clock.
- **S1 Landing and setup (client):**
  - **Desktop:** The h1 spans columns 1–7, starting `--space-10` below the masthead. The setup sheet (level 2) spans columns 8–12, with its top aligned to the h1's cap height.
    - Under the h1: one subhead paragraph (`--step-1`, --text-muted, max 44ch), then the how-it-works list.
    - How-it-works is a numbered list of three rows separated by `--border-hair`, not cards. Each row has a Source Serif 4 numeral at `--step-2` in --text-muted, then one line of `--step-0` text.
    - Below the fold: a short honesty note ("What's real / What's mocked"), then the footer.
  - **Tablet and mobile:** One column in this order: h1, subhead, setup sheet, how-it-works, honesty note.
  - **Hierarchy:** (1) h1, (2) the setup sheet and its primary button, (3) how-it-works and the honesty note.
- **S2 Session room (client):**
  - **Desktop:** The state block (kicker, `--step-3` headline, one-sentence detail, primary action) spans columns 1–7. The session terms block (level 1) spans columns 9–12, with ruled rows: Rate, Cap, "Most at risk on a dropped call", Invite link (`CopyField`), and Expert (presence).
  - **Mobile:** State block first, terms block below.
  - **Hierarchy:** (1) state headline, (2) the one primary action, (3) terms and presence.
- **S1' Join (freelancer):** Same layout as S2. The state block says who is paying and how. The terms block shows the rate, cap and "You're paid at the end of each minute."
- **S3 Live session:**
  - **Desktop:** The tally block spans columns 1–8, starting `--space-10` below the masthead. It is set left on the grid, never centred. In order:
    1. Kicker: "PAID SO FAR" for the client, "EARNED SO FAR" for the freelancer.
    2. The tally.
    3. The state caption (`--step-1`, --text-muted), `--space-4` below the tally.
    4. A terms sentence (`--step-0`, --text-muted), for example "26 of 30 minutes · 0.50 CKB per minute · cap 15.00 CKB".
    5. The action row, `--space-7` below: Stop session (primary) and Pause (secondary).
    6. A reassurance line under the buttons (`--step--1`, --text-muted): "You've paid 13.00 CKB. Nothing more is sent after you stop." The freelancer version reads "You've been paid 13.00 CKB."
    - The receipt panel (level 1) spans columns 9–12. It has a `--border-hair` left edge, is sticky under the masthead, and scrolls internally with `max-height: calc(100dvh - var(--banner-h) - var(--masthead-h) - var(--space-7))`.
  - **Tablet and mobile (below 1024 px):** The tally block is stacked and full width. Below the terms sentence sits the `LastSettledLine` with a "View receipt (26)" tertiary button that opens the `ReceiptSheet`. The action row becomes a sticky bottom action bar.
  - **Hierarchy:** (1) the tally, (2) Stop session, (3) caption, receipt and clock.
- **Ended summary:** The S2 layout with a "Call ended" headline, the summary amount at `--step-2` serif, the full receipt in the right column (below on mobile), and mocked items with a `MockedTag`.
- **Page pacing:**
  - Airy: the landing hero and the space around the tally. The tally has at least `--space-9` of empty space above and to its right on desktop.
  - Dense: the receipt (56 px rows, `--step--1` second lines) and the terms block.
  - Medium: the session room.
  - Never put two airy regions side by side, and never put two dense ones side by side.
- **Focal point of the first screen:** The h1, "Paid calls, settled every minute.", with the real setup sheet beside it. The sheet is the product, not a picture of it.
- **Where asymmetry or scale contrast is used:**
  - 7/5 split on the landing, 8/4 split on the live screen, left-anchored blocks with the open space on the right.
  - The extreme scale jump between the tally (up to 160 px) and everything else (22 px or less) is the one dramatic contrast in the product.
  - Nothing is centred except text inside buttons and pills.

## 5. Signature moment

- **What it is:** The settled tally resolving. When a minute's keysend is reported as settled by the backend, only the digits that changed roll upward into their new value. A thin cobalt rule then draws under the number like a countersignature and fades. Nothing else in the product performs.
- **Where it appears:** Only on S3, the live session screen, for both client and freelancer. It never appears on the landing, in marketing, or in the social card (which uses a still image).
- **Trigger rules:**
  - Fires only when the backend reports the minute's payment status as succeeded (settled). It never fires on send, on a timer, or optimistically.
  - **On load, reload or resume:** Render the current settled value statically. Never count up from 0.
  - **Hidden tab** (`document.visibilityState === "hidden"`): Update the value without animation.
  - **Several minutes settling close together** (catch-up after a reconnect): Let the current resolve finish, then run one resolve straight to the latest value. Never queue several.
  - **Failed or in-flight minute:** The tally does not move at all. Only the caption changes.
- **Choreography (t = moment the settled event arrives):**

| t               | Element                                                                                              | Motion                                                                                                                                                                                                                                                               |
| --------------- | ---------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 ms            | Rightmost changed digit                                                                              | The outgoing glyph moves `translateY(0 → -100%)` with opacity 1→0, while the incoming glyph moves `translateY(100% → 0)` with opacity 0→1. Both take `--dur-settle` (560 ms) with `--ease-settle`.                                                                   |
| +40 ms per step | Each further changed digit to the left                                                               | Same motion, delayed by `--stagger-digit`, capped at 3 steps (120 ms). The roll runs right to left, like a carry.                                                                                                                                                    |
| always          | Unchanged digits, separators, decimal point, "CKB"                                                   | Never move.                                                                                                                                                                                                                                                          |
| 0 ms            | New leading digit (for example 9.50 → 10.00)                                                         | Opacity 0→1 only over 560 ms. Tabular figures keep the other cells the same width, and the number grows to the right because the block is left-aligned.                                                                                                              |
| 120 ms          | Settle rule: 2 px, --accent, full width of the digits (not the unit), `--space-2` below the baseline | `scaleX(0 → 1)`, `transform-origin: left`, 280 ms, `--ease-settle`                                                                                                                                                                                                   |
| 200 ms          | Caption                                                                                              | Crossfades from "Sending minute 27…" to "Minute 27 settled · 0.50 CKB", 280 ms, `--ease-swap`                                                                                                                                                                        |
| 200 ms          | Receipt row (desktop) or `LastSettledLine` (mobile)                                                  | The new row is appended at the bottom (the receipt grows downward like a printed receipt) with opacity 0→1 over 280 ms. Existing rows do not move. The receipt auto-scrolls to the bottom only if the user was already at the bottom. On mobile the line crossfades. |
| 1200 ms         | Settle rule                                                                                          | After `--hold-settled`, opacity 1→0 over 280 ms, `--ease-swap`                                                                                                                                                                                                       |
| 1480 ms         | —                                                                                                    | Complete. The caption stays until the next minute starts sending.                                                                                                                                                                                                    |

- The digits stay --text the whole time. There is no colour change, no scale, no overshoot, no blur, no glow and no sound.
- **Reduced motion:** Changed digits crossfade by opacity only over `--dur-feedback` (140 ms) with no translate. The settle rule appears at full width with opacity 0→1 over 140 ms, holds 800 ms, and fades over 280 ms. The caption and receipt row swap instantly.
- **Screen readers:** The visual digits are `aria-hidden="true"`. A visually hidden `aria-live="polite"` region announces once per minute: "Minute 27 settled. 13.50 CKB paid so far." The freelancer version says "earned so far." The tally block has an accessible name that holds the full current value.
- **How it is built (tools) and its performance budget:**
  - Plain CSS and the Web Animations API (`element.animate`) on per-character spans. No GSAP, no Motion library, no canvas.
  - Each character sits in an inline-block cell with `overflow: clip` and a height of `1lh` at line-height 0.9. While a digit changes, its cell briefly holds both the outgoing and incoming glyphs.
  - Diff the old and new formatted strings right-aligned to find which positions changed.
  - At most 12 animated nodes per resolve. Set `will-change: transform, opacity` at start and remove it when finished.
  - No layout reads during the animation and no task longer than 16 ms.
  - Tally JavaScript stays under 2 KB gzipped.
  - Hold 60 fps on a mid-range Android profile with 4× CPU throttle.

## 6. Components

Every interactive component has hover, focus-visible, active, disabled, loading and error styles as listed. Hover changes colour instantly. Press uses `scale(0.98)` over `--dur-feedback`. Focus always uses the accent outline from §3.

- **TestnetBanner:** Default as in §4. The "What's real" link uses inline link states. It has no other states and is never hidden.
- **Masthead:** Wordmark plus TestnetTag. On S3 the right side shows `SessionPill` and `SessionClock`. The live-screen masthead has a `--border-strong` bottom rule. Elsewhere it has no rule.
- **TestnetTag:** "TESTNET" in Schibsted Grotesk 600, `--step--1`, uppercase, tracking 0.08em, colour --warning. It has a 1px **dashed** --warning border, `--radius-1`, 22 px height and 8 px horizontal padding. Not interactive.
- **Button: primary** (one per view)
  - Default: --action fill, --on-action label, `--control-h`, 0 24 px padding, `--radius-1`, no border. Full width on mobile.
  - Hover: --action-hover. Focus: accent outline at 3 px offset. Active: `scale(0.98)`.
  - Disabled: --surface-sunk fill, --text-faint label, `--border-hair`, `cursor: not-allowed`. Always shows a reason line directly below in `--step--1` --text-muted, linked with `aria-describedby`.
  - Loading: the label becomes the "-ing" form of the same verb plus an ellipsis and elapsed seconds once over 3 s (for example "Funding session… 18 s"). Width stays fixed, `aria-busy="true"`, no spinner.
  - Error: the button stays enabled. The error shows in the `StatePanel` above it, never inside the button.
- **Button: secondary**
  - Default: transparent background, `--border-strong`, --text label, same size as primary.
  - Hover: --surface-sunk fill. Focus, active, disabled and loading behave as for primary (disabled has a --rule border and --text-faint label).
- **Button: tertiary (text link)**
  - Default: --text label with a 1px underline at `text-underline-offset: 3px` in --rule-strong. Minimum hit area 44 px tall.
  - Hover: underline turns --text. Focus: accent outline. Disabled: --text-faint with no underline.
- **Stop session button:** The primary button with a 10 px filled --on-action square glyph before the label "Stop session". There is no confirmation dialog because stopping is safe: only settled minutes were ever paid. Loading reads "Stopping session…". Result: the ended summary.
- **AmountInput** (rate and cap)
  - Default: a label above in `--step--1` 600 --text. A 48 px field with --surface fill, `--border-control` and `--radius-1`. The value is in Schibsted Grotesk `--step-1` with tabular numerals. The suffix ("CKB / min" or "CKB") sits inside on the right in `--step--1` --text-muted. Helper text below in `--step--1` --text-muted. No placeholders.
  - Hover: border --text-muted. Focus: border --text plus the accent outline.
  - Error: border --error plus `box-shadow: inset 0 0 0 1px var(--error)`, a 16 px alert icon and the message in `--step--1` --error, `aria-invalid="true"`, linked with `aria-describedby`. Validation runs on blur and on submit, not on every keystroke.
  - Disabled: --surface-sunk fill, --text-faint value.
  - Loading: not applicable.
  - Paste: accepts "0,5" and "0.5". Strips spaces and "CKB". Rejects more than 2 decimals with a message.
  - Messages:
    - "Enter a rate of at least 0.01 CKB per minute."
    - "Use up to 2 decimal places."
    - "The cap must cover at least one minute (0.50 CKB)."
    - Cap helper: "Covers up to 30 minutes." If there is a remainder: "Covers 30 full minutes. The last 0.20 CKB won't be used."
- **SessionSummary** (inside the setup sheet, directly above the primary button)
  - Three ruled rows with the label on the left (--text-muted) and the value on the right (Source Serif 4, tabular): "Rate 0.50 CKB per minute", "Cap 15.00 CKB", "Most at risk on a dropped call 0.50 CKB (one minute)".
  - A fee row appears only if the node reports a real fee. It is never estimated.
  - Not interactive.
- **SetupSheet:** Level 2 container with 32 px padding (24 px on mobile). Contains the heading "Set up a paid call", the rate field (prefilled 0.50), the cap field (prefilled 15.00), SessionSummary, the primary button "Fund session · 15.00 CKB" and a note in `--step--1` --text-muted: "Unused funds stay yours when the session ends." Include that note only if the build actually returns unused funds; otherwise delete it.
- **SessionPill / PaymentStatusPill**
  - Shape: `--pill-h`, 0 10 px padding, `--radius-pill`, 1px border, an 8 px dot, and a label in `--step--1` 600.
  - Variants:
    - Not started: --text-muted text, --rule border, transparent fill, hollow dot.
    - Connecting: --info text and border, --info-tint fill.
    - Needs funding / Waiting: --warning, --warning-tint.
    - Ready: --text text, --text border, solid --text dot.
    - Sending: --info, hollow dot.
    - Settled: --success, --success-tint.
    - Didn't go through: --error, --error-tint.
    - Expired: --text-muted with a **dashed** --rule-strong border.
    - Live: --text text, --rule-strong border, solid --accent dot.
    - Paused: --text-muted text with a two-bar glyph instead of a dot.
  - The dot never pulses. Not interactive.
- **TallyDisplay:** Kicker, digits and unit as specified in §3 and §5.
  - Default: settled value. Empty: "0.00 CKB" in --text with the caption "Your first minute settles at 1:00."
  - Sending, failed and paused change only the caption, never the digits.
  - Not interactive and not focusable. It has an accessible name.
- **SessionClock:** Elapsed call time "mm:ss" (or "h:mm:ss" from one hour) in Schibsted Grotesk 500, `--step-1`, tabular, --text-muted, with `aria-hidden="true"`. It updates every second by text change only. It freezes while paused.
- **StateCaption:** One line under the tally in `--step-1` --text-muted, crossfaded over `--dur-state`. Error text in --error. All copy is in §7.
- **ReceiptPanel (desktop, 1024 px and up)**
  - Header strip: --surface-sunk, "Receipt" in Schibsted Grotesk 600 `--step-0` and "· 27 minutes" in --text-muted.
  - Rows (`ReceiptRow`): `--row-h`, `--border-hair` between rows, 16 px horizontal padding, oldest at top and newest at bottom. Line 1: "Minute 27" on the left (`--step-0` --text) and "0.50 CKB" on the right (Source Serif 4 tabular `--step-0`). Line 2 (`--step--1` --text-muted): "Settled 14:32:05 · " followed by the payment ID in Red Hat Mono 400 truncated to "a3f9…7c21".
  - A copy icon button (16 px icon, 44 px hit area) appears on row hover and focus-within. It says "Copied" for 2 s after a click.
  - Empty state: "No minutes settled yet. The first one lands at 1:00."
  - Contains only settled minutes. It never shows a pending row.
- **LastSettledLine (below 1024 px):** "Last settled: minute 27 · 0.50 CKB · 14:32:05" in `--step--1` --text, followed by the tertiary button "View receipt (27)". Empty: "No minutes settled yet."
- **ReceiptSheet (below 1024 px):** A level 2 bottom sheet, max height 80 dvh, `--radius-1` top corners, over --scrim. Header "Receipt · 27 minutes" with the tertiary button "Close". Rows are the same as `ReceiptRow`.
  - Opens with translateY 100%→0 over `--dur-state` `--ease-swap` and closes the same way in reverse.
  - Traps focus. Escape and a scrim tap both close it. Focus returns to the trigger.
- **StickyActionBar (S3, below 1024 px):** --surface with a top `--border-hair`. Padding `--space-3` `--space-5` plus `env(safe-area-inset-bottom)`. Contents: the reassurance line on top, then a row with Pause or Resume (secondary, 112 px wide) and Stop session (primary, fills the rest). `--z-sticky`.
- **CopyField:**
  - The value is in Red Hat Mono 400 `--step--1`, truncated in the middle, on a --surface field with `--border-control`. The button is secondary: "Copy invite link". It becomes primary when it is the view's one action (waiting for the expert).
  - After copying, the label crossfades to a check icon and "Copied" for 2 s (`--dur-feedback`), and `aria-live` announces "Invite link copied".
  - Error (clipboard blocked): "Couldn't copy. Select the link and copy it." The field text becomes selected.
- **PresenceIndicator:** A text row in the terms block.
  - Present: "Your expert is here." with a solid --success dot.
  - Absent: "Waiting for your expert to open the link." with a hollow --text-muted dot.
  - Dropped: "Your expert's connection dropped." with a --warning dot.
  - The freelancer view mirrors these about the client.
- **StatePanel / ErrorPanel:** Used for needs setup, failed and expired.
  - Layout: left-aligned block with a 2 px left border in the semantic colour and the matching -tint background, `--space-5` padding. Headline in Schibsted Grotesk 600 `--step-1`, one sentence of detail in `--step-0`, then one action button.
  - Optional "Reference: ab12cd" in Red Hat Mono `--step--1` --text-muted for logged errors.
  - The panel never shows raw RPC text.
- **MockedTag:** "Mocked" in `--step--1` 600 --text-muted, with a 1px dashed --rule-strong border and `--radius-1`. It sits next to "Cash out to a bank", "Tax documents", "Identity check" and "Open a dispute" on the ended summary. Those rows show disabled tertiary buttons with the reason "Not part of this testnet demo."
- **HonestyNote:** Two short ruled lists on the landing.
  - "What's real": testnet funding, per-minute payments, pause, stop, cap, live receipt.
  - "Mocked and labeled": cash-out, tax, identity checks, disputes.
- **Footer:** One line in `--step--1` --text-muted: "Runs on Fiber Network, CKB testnet. No real money moves."

### The eight payment states (copy and actions)

Each state has a headline, one sentence of detail and one next action. Bracketed values come from the backend; do not hard-code them. The 15-minute invite lifetime and 2-minute reconnect window below are placeholder values: use the backend's real numbers.

| State       | Where                                                         | Pill                    | Headline                                                               | Detail                                                                                                                                                                                                                                                                              | One action                                                                                                       |
| ----------- | ------------------------------------------------------------- | ----------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| idle        | S1 setup sheet, form empty or invalid                         | Not started             | Set up a paid call                                                     | Choose a rate per minute and the most you'll spend.                                                                                                                                                                                                                                 | Disabled primary "Fund session", with the reason "Enter a rate to see the total."                                |
| connecting  | S2 while funding / S1' while joining                          | Connecting              | Funding your session / Joining the call                                | Setting aside [15.00] CKB on testnet so each minute can be paid straight away. This usually takes under a minute. / Connecting you to the payment service.                                                                                                                          | Primary in loading state: "Funding session… [18] s" / "Joining call…"                                            |
| needs setup | S2: not enough test CKB, or the expert has not joined         | Needs funding / Waiting | Not enough test CKB for this session / Waiting for your expert to join | The session needs [15.00] CKB and [4.00] CKB is available. Lower the cap or add test CKB. / Send them the invite link. Payments can only start while they have this page open.                                                                                                      | "Get test CKB" (faucet, opens in a new tab) / "Copy invite link"                                                 |
| ready       | S2 when funded and the expert is present / S1' before joining | Ready                   | Ready when you are / You're invited to a paid call                     | Your expert is here. You'll pay [0.50] CKB at the end of each minute, up to [15.00] CKB. / You're paid [0.50] CKB at the end of each minute, up to [15.00] CKB. If the call drops, you lose at most one minute.                                                                     | "Start paid call · [0.50] CKB/min" / "Join call · [0.50] CKB per minute"                                         |
| sending     | S3 caption at each minute boundary                            | Live                    | Sending minute [27]…                                                   | After 10 s: "Still sending minute [27]. You've paid for [26] minutes; nothing extra is at risk." While the node reports the payment as in flight, show "Checking minute [27]. Don't pay again yet." Never show failed and never offer retry until the node reports a final failure. | Stop session (stays primary)                                                                                     |
| succeeded   | S3 caption plus signature / Ended summary                     | Settled                 | Minute [27] settled · [0.50] CKB / Call ended                          | Ended: "You paid [13.50] CKB for [27] minutes. Nothing more will be sent." (Freelancer: "You were paid [13.50] CKB for [27] minutes.")                                                                                                                                              | Stop session / "Set up another call" (client), "Copy receipt" (freelancer)                                       |
| failed      | S3 `StatePanel` under the tally; the call pauses              | Didn't go through       | Minute [27] didn't go through                                          | Mapped reason (see below) plus "The call is paused. You've paid for [26] minutes." (Freelancer: "The client's payment for minute [27] didn't arrive. The call is paused; you keep the [13.00] CKB already paid.")                                                                   | "Retry minute [27]" (client) / "Leave call" (freelancer)                                                         |
| expired     | S1' invite / S2 invite / S3 timeout                           | Expired                 | This invite has expired / Session ended                                | Invites last [15] minutes. Ask the client for a new link. / Your expert was away for more than [2] minutes, so the session closed. You paid [13.00] CKB for [26] minutes.                                                                                                           | None for the freelancer (the detail says what to do) / "Create new invite link" (client) / "Set up another call" |

Error mapping (log the raw error with a reference ID; show only the mapped message):

- **Not enough session balance:** "Your session balance ran out before minute [27]." Action: "Stop session".
- **Expert offline or unreachable:** "Your expert's connection dropped, so minute [27] wasn't sent. Nothing is lost. Payments resume when they're back." The primary action stays Stop session.
- **Payment service unreachable:** "Can't reach the payment service. Your money is safe; nothing was sent for minute [27]." Action: "Retry minute [27]".
- **Node reports a final failure without a known cause:** "Minute [27] didn't go through. Nothing extra was sent." Action: "Retry minute [27]".
- **Wrong network:** "This app runs on CKB testnet only. Switch the payment node to testnet."
- **Cap reached** (this is a success, not an error): "Cap reached. You paid [15.00] CKB for [30] minutes, and the call has ended."
- **Five minutes before the cap** (info caption): "5 minutes left before the cap."
- **Paused** (session state): pill "Paused", caption "Paused at [26] minutes. Nothing is sent while paused." The primary action becomes "Resume paid call" and Stop session becomes secondary.

## 7. Imagery, icons, voice

- **Imagery direction:**
  - No photography, no illustration, no 3D, no blockchain art, no gradient blobs. The product UI is the only image.
  - The landing shows the real setup sheet.
  - The social card (1200×630) is a still: --bg paper, kicker "PAID SO FAR", a Source Serif 4 tally reading "12.50 CKB", the line "Paid calls, settled every minute." and the TestnetTag.
  - Favicon and apple-touch icon: a Source Serif 4 600 "S" in --text on --bg, with a 2 px --accent rule under it, drawn as SVG.
- **Icon set and stroke:** Lucide (ISC licence), 1.5 px stroke, 16 px inline and 18 px in buttons, `currentColor`, optically centred with the text.
  - Allowed: `copy`, `check`, `pause`, `play`, `alert-triangle`, `x`, `external-link`, `chevron-right`.
  - The stop glyph is the 10 px filled square from §6, not an icon. No other icons and no emoji.
- **Microcopy rules (buttons, errors, empty states):**
  - Buttons name the outcome and the amount where there is one. Keep one verb per action across the flow (button, progress, result):
    - Fund session · 15.00 CKB → Funding session… → Session funded.
    - Start paid call · 0.50 CKB/min → Starting call… → Live.
    - Stop session → Stopping session… → Call ended.
    - Retry minute 27 → Sending minute 27… → Minute 27 settled.
    - Others: Copy invite link → Copied. Pause → Paused. Resume paid call. Join call · 0.50 CKB per minute. Leave call. Get test CKB. View receipt. Set up another call. Create new invite link. Copy receipt.
    - Never: Submit, Continue, Get started, OK, Confirm, Next.
  - Sentence case everywhere. Numerals for every number ("minute 27", "2 minutes"). Amounts always have 2 decimals and a non-breaking space before "CKB". Clock "26:14", times of day "14:32:05".
  - Use "paid", "earned" and "settled". Explain "settled" once on the landing: "Settled means the payment has arrived and can't be pulled back." Say "test CKB" when talking about money on testnet.
  - Words that never appear in the UI: keysend, channel, shannon, RPC, node (except in the wrong-network message), Lightning, web3, crypto wallet, trustless, seamless, instant, revolutionary, oops, sorry. No exclamation marks.
  - Errors say what happened, what was and wasn't paid, and the one next step, in that order. They never blame the user and never show raw errors.
  - Empty states say when something will appear: "No minutes settled yet. The first one lands at 1:00."
  - Landing copy:
    - h1: "Paid calls, settled every minute."
    - Subhead: "Set a rate and a cap. Each minute is paid before it starts, so if the call drops, nobody is out more than one minute."
    - Steps: "1 Set a per-minute rate and a cap." "2 Send the invite link to the expert you're calling." "3 Start the call. Each minute settles on its own; stop whenever you like."

## 8. Never

- Never show a number in the tally or a line in the receipt for a minute that has not settled. No optimistic updates, no per-second money ticking, no projected totals inside the tally.
- Never show shannons, fiat prices or converted values.
- Never offer retry while a payment is still in flight.
- Never show raw RPC or node error text.
- Never hide or soften the testnet banner.
- Never use dark backgrounds, radial glow gradients, lime or green signal colours, glass panels or frosted blur. That is the look of the earlier CKB hackathon builds in this workspace.
- Never use Inter, DM Sans, Syne, Manrope, Fira Sans or Fira Code, DM Mono or IBM Plex Mono (all used in previous projects). Use no fonts beyond the three named here.
- Never use purple, violet or purple-to-blue gradients, or gradients of any kind on surfaces or text.
- No trading-terminal grammar: no charts, sparklines, candles, red/green up-down deltas, "+" prefixes on amounts, or dense monospace data walls.
- No Upwork grammar: no profile cards, avatars, star ratings, hourly-rate badges or marketplace listings.
- Never copy Clasp's layout, hero composition or stream visual.
- No identical icon-heading-paragraph card grids. How-it-works is a ruled list.
- No confetti, coin animations, sound, celebratory scale-ups, glows or shimmer.
- No spinners, no pulsing dots, no skeleton shimmer, no page entrance or scroll-reveal animation, no hover lift.
- No second animated spectacle anywhere. The tally resolve is the only signature.
- No radii other than 0, 2 px and pills. No default single drop shadow. Only `--shadow-sheet` exists.
- Never centre page layouts. Never use accent-coloured buttons. Never use more than one primary button per view.
- Never use a confirmation dialog for Stop session or Pause.
- Never use colour alone to carry a state. Every pill and panel has a text label.

## 9. Change log

| Date       | Change                                                                                                                                                                                                                                                                                                                                            | Reason                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 2026-12-04 | Initial draft: editorial language, paper-and-ink tokens with cobalt signature accent, Source Serif 4 / Schibsted Grotesk / Red Hat Mono, eight payment states, tally-resolve signature moment                                                                                                                                                     | Set the visual direction before any UI code for the Fiber Product Hackathon build |
| 2026-12-04 | Timing sentences that say a minute is paid as it ends are superseded by the build plan. The keysend is sent at the start of the minute, and that minute of the call does not run until the payment has settled. Tokens, layout, and the ban on a Stop confirmation dialog are unchanged. Rewrite those sentences before the live screen is built. | The state machine prepays, so the screen must not promise end-of-minute billing   |
| 2026-12-07 | Prototype B adopted in section 0. Warm consumer app, tomato primary button, rounded cards, Schibsted Grotesk for all UI type, plain copy. The editorial paper-and-serif rules in sections 2 to 8 lose where they conflict. | The built screens read as a developer demo. A side-by-side prototype was chosen. |
| 2026-12-07 | The mark is two bars, not an S. See `BRAND.md`. | An S does not say what the product does. |
| 2026-12-08 | Section 0 no longer asks the product to call itself a demo or to list unbuilt features. | The hackathon asks the submission to say what is real. It does not ask the product screens to. |
