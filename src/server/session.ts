import type {
	EndReason,
	PauseReason,
	Role,
	SessionState,
} from "../shared/types.ts";

export interface SessionCore {
	state: SessionState;
	pauseReason: PauseReason | null;
	endReason: EndReason | null;
	activeMs: number;
	settledMinutes: number;
	capMinutes: number;
	failedAttempts: number;
	inFlight: { minute: number; attempt: number } | null;
}

export type PresenceMode = "page" | "app";

export type Presence = { client: boolean; freelancer: boolean };

export type Command = { type: "start" | "pause" | "resume" | "stop"; by: Role };

const MINUTE_MS = 60_000;
const MAX_TICK_MS = 5_000;

export function applyCommand(
	s: SessionCore,
	c: Command,
	p: Presence,
):
	| { ok: true; next: SessionCore }
	| { ok: false; code: "forbidden" | "invalid_state" | "peer_offline" } {
	if (c.type === "start") {
		if (c.by !== "client") {
			return { ok: false, code: "forbidden" };
		}
		if (s.state !== "waiting") {
			return { ok: false, code: "invalid_state" };
		}
		if (!p.client || !p.freelancer) {
			return { ok: false, code: "peer_offline" };
		}
		return { ok: true, next: next(s, { state: "live", activeMs: 0 }) };
	}

	if (c.type === "pause") {
		if (s.state !== "live") {
			return { ok: false, code: "invalid_state" };
		}
		return { ok: true, next: next(s, { state: "paused", pauseReason: c.by }) };
	}

	if (c.type === "resume") {
		if (s.state !== "paused") {
			return { ok: false, code: "invalid_state" };
		}
		if (!p.client || !p.freelancer) {
			return { ok: false, code: "peer_offline" };
		}
		return {
			ok: true,
			next: next(s, {
				state: "live",
				pauseReason: null,
				failedAttempts:
					s.pauseReason === "payment_failed" ? 0 : s.failedAttempts,
			}),
		};
	}

	if (s.state === "ended") {
		return { ok: false, code: "invalid_state" };
	}
	return {
		ok: true,
		next: next(s, {
			state: "ended",
			endReason: c.by === "client" ? "client_stopped" : "freelancer_stopped",
		}),
	};
}

export function tick(
	s: SessionCore,
	elapsedMs: number,
	p: Presence,
): { next: SessionCore; pay: { minute: number; attempt: number } | null } {
	if (s.state !== "live") {
		return { next: s, pay: null };
	}
	const elapsed = Math.min(MAX_TICK_MS, Math.max(0, elapsedMs));
	const boundary = s.settledMinutes * MINUTE_MS;
	if (s.inFlight) {
		return { next: next(s, { activeMs: boundary }), pay: null };
	}
	if (s.activeMs + elapsed < boundary) {
		return { next: next(s, { activeMs: s.activeMs + elapsed }), pay: null };
	}
	if (s.settledMinutes >= s.capMinutes) {
		return {
			next: next(s, {
				activeMs: boundary,
				state: "ended",
				endReason: "cap_reached",
			}),
			pay: null,
		};
	}
	if (!p.client) {
		return {
			next: next(s, {
				activeMs: boundary,
				state: "paused",
				pauseReason: "client_offline",
			}),
			pay: null,
		};
	}
	if (!p.freelancer) {
		return {
			next: next(s, {
				activeMs: boundary,
				state: "paused",
				pauseReason: "freelancer_offline",
			}),
			pay: null,
		};
	}
	const pay = { minute: s.settledMinutes + 1, attempt: s.failedAttempts + 1 };
	return { next: next(s, { activeMs: boundary, inFlight: pay }), pay };
}

export function onPaymentResult(
	s: SessionCore,
	r: { minute: number; attempt: number; outcome: "succeeded" | "failed" },
): SessionCore {
	if (
		!s.inFlight ||
		s.inFlight.minute !== r.minute ||
		s.inFlight.attempt !== r.attempt
	) {
		return s;
	}
	if (r.outcome === "succeeded") {
		return next(s, {
			inFlight: null,
			settledMinutes: s.settledMinutes + 1,
			failedAttempts: 0,
		});
	}
	const failedAttempts = s.failedAttempts + 1;
	if (failedAttempts >= 2 && s.state === "live") {
		return next(s, {
			inFlight: null,
			failedAttempts,
			state: "paused",
			pauseReason: "payment_failed",
		});
	}
	return next(s, { inFlight: null, failedAttempts });
}

function next(s: SessionCore, patch: Partial<SessionCore>): SessionCore {
	return { ...s, ...patch };
}
