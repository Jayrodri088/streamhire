import type { Role, SessionSnapshot } from "../shared/types.ts";
import type { StreamHireDb } from "./db.ts";
import type { ChannelSummary } from "./fiber.ts";

const ERROR_MESSAGES: Record<string, string> = {
	insufficient_balance:
		"There isn't enough test CKB for a session this long. Lower the price or the minute limit.",
	node_unreachable:
		"Can't reach the payment service. Nothing was sent for this minute.",
	no_route:
		"Your expert isn't reachable right now, so this minute wasn't sent.",
	peer_offline:
		"Your expert isn't reachable right now, so this minute wasn't sent.",
	timeout:
		"That payment didn't go through. Nothing extra was sent. You can resume to try again.",
	unknown:
		"That payment didn't go through. Nothing extra was sent. You can resume to try again.",
};

export function buildSnapshot(
	db: StreamHireDb,
	id: string,
	role: Role,
	presence: { isPresent(id: string, role: Role, nowMs: number): boolean },
	channel: ChannelSummary,
	explorerTxUrl: string,
	nowMs: number,
): SessionSnapshot {
	const session = db.getSession(id);
	if (!session) {
		throw new Error(`Session ${id} was not found`);
	}
	const succeeded = db.listSucceeded(id);
	const settled = succeeded.reduce((sum, row) => sum + row.amountShannons, 0n);
	const inFlight = session.core.inFlight;
	const attempt = inFlight
		? db.findAttempt(id, inFlight.minute, inFlight.attempt)
		: null;
	const failed = db.latestFailed(id);
	return {
		id,
		role,
		clientName: session.clientName,
		freelancerName: session.freelancerName,
		rateShannons: session.rateShannons.toString(),
		capMinutes: session.core.capMinutes,
		capShannons: (
			session.rateShannons * BigInt(session.core.capMinutes)
		).toString(),
		state: session.core.state,
		pauseReason: session.core.pauseReason,
		endReason: session.core.endReason,
		activeMs: session.core.activeMs,
		settledMinutes: session.core.settledMinutes,
		settledShannons: settled.toString(),
		settling:
			inFlight && attempt
				? {
						minute: inFlight.minute,
						sinceMs: Math.max(0, nowMs - Date.parse(attempt.createdAt)),
					}
				: null,
		presence: {
			client: presence.isPresent(id, "client", nowMs),
			freelancer: presence.isPresent(id, "freelancer", nowMs),
		},
		minutes: succeeded.map((row) => ({
			minute: row.minute,
			amountShannons: row.amountShannons.toString(),
			feeShannons: (row.feeShannons ?? 0n).toString(),
			paymentHash: row.paymentHash ?? "",
			settledAt: row.settledAt ?? "",
		})),
		lastError: failed ? errorCopy(failed.errorCode) : null,
		funding: {
			fundingTxHash: channel.fundingTxHash,
			explorerUrl: channel.fundingTxHash
				? `${explorerTxUrl}${channel.fundingTxHash}`
				: null,
		},
	};
}

function errorCopy(code: string | null): { code: string; message: string } {
	const known = code && code in ERROR_MESSAGES ? code : "unknown";
	return {
		code: known,
		message: ERROR_MESSAGES[known] ?? ERROR_MESSAGES.unknown,
	};
}
