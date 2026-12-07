import { describe, expect, it } from "vitest";
import { openDb } from "../src/server/db.ts";

function session(
	db: ReturnType<typeof openDb>,
	rateShannons: bigint,
	capMinutes: number,
) {
	return db.createSession({
		clientName: "Ada",
		freelancerName: "Grace",
		rateShannons,
		capMinutes,
	});
}

describe("sessions", () => {
	it("finds a session by the client or freelancer token and rejects a wrong token", () => {
		const db = openDb(":memory:");
		const created = session(db, 100_000_000n, 10);
		expect(db.findSessionByToken(created.id, created.clientToken)?.role).toBe(
			"client",
		);
		expect(
			db.findSessionByToken(created.id, created.freelancerToken)?.role,
		).toBe("freelancer");
		expect(db.findSessionByToken(created.id, "not-the-token")).toBeNull();
		expect(db.findSessionByToken("missing", created.clientToken)).toBeNull();
		db.close();
	});

	it("reserves the unpaid minutes of sessions that have not ended", () => {
		const db = openDb(":memory:");
		const open = session(db, 100_000_000n, 10);
		const partial = session(db, 50_000_000n, 4);
		const done = session(db, 100_000_000n, 5);
		const partialCore = db.loadCore(partial.id);
		const doneCore = db.loadCore(done.id);
		if (!partialCore || !doneCore) {
			throw new Error("missing session");
		}
		db.saveCore(partial.id, {
			...partialCore,
			state: "live",
			settledMinutes: 1,
		});
		db.saveCore(done.id, {
			...doneCore,
			state: "ended",
			endReason: "client_stopped",
		});
		expect(db.reservedShannons()).toBe(100_000_000n * 10n + 50_000_000n * 3n);
		expect(db.loadCore(open.id)?.state).toBe("waiting");
		db.close();
	});
});

describe("payments", () => {
	it("rejects a second open attempt for the same minute", () => {
		const db = openDb(":memory:");
		const created = session(db, 100_000_000n, 10);
		db.insertAttempt({
			sessionId: created.id,
			minute: 1,
			attempt: 1,
			amountShannons: 100_000_000n,
		});
		expect(() =>
			db.insertAttempt({
				sessionId: created.id,
				minute: 1,
				attempt: 2,
				amountShannons: 100_000_000n,
			}),
		).toThrow(/already open/);
		db.close();
	});

	it("allows a retry after the first attempt has failed", () => {
		const db = openDb(":memory:");
		const created = session(db, 100_000_000n, 10);
		const first = db.insertAttempt({
			sessionId: created.id,
			minute: 1,
			attempt: 1,
			amountShannons: 100_000_000n,
		});
		db.markResult(first, {
			state: "failed",
			errorCode: "timeout",
			errorMessage: "timed out",
		});
		const second = db.insertAttempt({
			sessionId: created.id,
			minute: 1,
			attempt: 2,
			amountShannons: 100_000_000n,
		});
		expect(second).not.toBe(first);
		expect(db.listPending()).toEqual([]);
		db.close();
	});
});
