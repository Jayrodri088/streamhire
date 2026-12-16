# Integrating StreamHire into other apps

Draft v0. Written 14 Dec 2026 against master at 2b25741.

## The principle

Only the app where the work happens knows whether the professional is working. A standalone page cannot tell a silent expert who is thinking from one who walked away. StreamHire does not guess. It meters, pays, and enforces the rules. It takes the activity signal from the host app. That app can be a call, a chat, an editor, or a support tool.

Keep the product user-facing first. This is a way to put StreamHire inside the tools people already use. It is not a pivot into infrastructure. The hackathon excludes infrastructure projects.

## The idle rule

The rule lives in the session clock and in `POST /api/sessions/:id/activity`.

- Each minute is prepaid at its start.
- If the professional is reported idle, the clock stops at once. It keeps what is left of the prepaid minute. Idle time does not use paid time. The next minute is paid only after a full minute of active time.
- When activity returns, and both sides are present, the session resumes by itself. The client sees "Paused. {name} looks inactive. The clock resumes when they are back."
- With no signal at all, the old rule applies. The page being open is enough. Existing sessions do not change. The first signal switches the professional to signal mode.
- A professional counts as idle when they report idle, or when no active report has arrived for 90 seconds.
- The clock keeps running during that wait. At most about 90 seconds is consumed while the professional is away. An explicit idle report makes that close to zero. A host with reliable events should send idle at once.
- Only the professional's token can report activity. The client cannot forge it.

## Routes

| Call | Who | Purpose |
| --- | --- | --- |
| `POST /api/sessions` | Host backend or page | Create a session. Returns `sessionId`, `clientToken`, and `freelancerToken`. The page builds `/s/{id}#k={token}`. |
| `POST /api/sessions/:id/activity` with body `{"state":"active"}` or `{"state":"idle"}` | Professional's token | Report activity. Send every 15 to 30 seconds while active. |
| `POST /api/sessions/:id/start`, `pause`, `resume`, or `stop` | Either role | Existing controls. |
| `GET /api/sessions/:id` and `GET /api/sessions/:id/events` | Either role | Snapshot and live updates. The events route is server-sent events. |

Auth is the `X-Session-Token` header. The web app keeps the token in the URL fragment as `#k=`, not in the query. Activity is stored in memory. A restart returns sessions to the page rule, which is the safe default.

## Proposed next layer

Not built. Do not claim it.

1. API keys for host backends. `POST /v1/meters` would take a rate, a limit, the parties, an idle threshold, an `externalRef`, and an optional webhook URL.
2. Webhooks for `minute.paid`, `meter.paused` with a reason, `meter.resumed`, and `meter.ended`. Sign them with a secret.
3. An embeddable meter. An iframe at `/embed/s/:id` would report events to the host with `postMessage`. Use an origin allow-list and set `frame-ancestors`.
4. A small JS helper, `mountMeter(el, { id, token })` and `reportActivity(state)`.

## How a host app produces the signal

| Host | Events that exist | Suggested mapping |
| --- | --- | --- |
| Jitsi IFrame API | `videoConferenceJoined`, `participantJoined`, `participantLeft`, `audioMuteStatusChanged`, `dominantSpeakerChanged` | Active while the professional is in the room, unmuted, and has been the dominant speaker in the last 60 seconds. Idle on mute and quiet, or on leaving. |
| Chat or support tool | Message sent, typing, ticket reply | Active on a send or a typing event. Idle after N quiet minutes. |
| Editor or pair-programming tool | Edit or cursor events | Active on edits. Idle after N quiet minutes. |
| Plain web page | None that are reliable | Stay on the page rule. Use the pause button. |

Reference snippet for a Jitsi host page. This snippet is untested. Verify the event payloads against the Jitsi IFrame docs before use. Use your own Jitsi, or a hosted Jitsi, for anything beyond a trial.

```js
const id = "<session id>";
const token = new URLSearchParams(location.hash.slice(1)).get("k");
let lastSpoke = Date.now();
let muted = false;
const send = (state) =>
  fetch(`/api/sessions/${id}/activity`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Session-Token": token },
    body: JSON.stringify({ state }),
  });
api.addListener("dominantSpeakerChanged", (e) => {
  if (e.id === myParticipantId) lastSpoke = Date.now();
});
api.addListener("audioMuteStatusChanged", (e) => {
  muted = e.muted;
  if (muted) send("idle");
});
api.addListener("participantLeft", (e) => {
  if (e.id === myParticipantId) send("idle");
});
setInterval(() => {
  send(!muted && Date.now() - lastSpoke < 60_000 ? "active" : "idle");
}, 15_000);
```

## Security

Activity is a claim by the professional's side. The client always sees that the professional looks inactive, so a false "active" costs them at most the minute they can stop. Log signals for later review.

Keep tokens out of query strings and logs. The activity route is public and cheap. Rate limit it. The server does not rate limit that route yet.

Host backends must never expose API keys in browsers. Do not accept activity from the client's token. That call returns 403.

## What to claim in STATUS

- Idle gate in the state machine and the activity route: Working only after the live check below, with the log.
- Activity registry and scheduler wiring: Working after the same check.
- API keys, webhooks, the embed, and the Jitsi adapter: Planned. They are not built.

## Live check

Ten minutes, two browsers, running nodes.

1. Start a session and let minute 1 settle.
2. As the professional, send idle:

```
curl -X POST "$URL/api/sessions/$ID/activity" -H "X-Session-Token: $PRO_TOKEN" -H "Content-Type: application/json" -d "{\"state\":\"idle\"}"
```

3. Confirm the session shows Paused with the inactive copy, and that no new payment is sent. Wait 90 seconds. Still no payment.
4. Send active. Confirm the session resumes. The next payment appears only after the remaining part of the minute is used.
5. Try the same call with the client's token. Expect 403. Save the log in `docs/evidence/`.
