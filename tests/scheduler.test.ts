import { describe, expect, it } from "vitest";
import { openDb, type StreamHireDb } from "../src/server/db.ts";
import { ActivityRegistry } from "../src/server/events.ts";
import type { FiberAdapter, FiberPaymentStatus } from "../src/server/fiber.ts";
import { Scheduler } from "../src/server/scheduler.ts";

const present = { isPresent: () => true };

function liveSession(
	db: StreamHireDb,
	capMinutes: number,
	rateShannons = 1_000_000n,
) {
	const created = db.createSession({
		clientName: "Ada",
		freelancerName: "Grace",
		rateShannons,
		capMinutes,
	});
	const core = db.loadCore(created.id);
	if (!core) {
		throw new Error("missing session");
	}
	db.saveCore(created.id, { ...core, state: "live" });
	return created.id;
}

function adapter(
	send: FiberAdapter["sendKeysend"],
	get: FiberAdapter["getPayment"],
): FiberAdapter {
	return {
		nodeInfo: async () => {
			throw new Error("unused");
		},
		channelTo: async () => {
			throw new Error("unused");
		},
		sendKeysend: send,
		getPayment: get,
	};
}

describe("Scheduler", () => {
	it("settles minute 1 when the payment succeeds immediately", async () => {
		const db = openDb(":memory:");
		const id = liveSession(db, 30);
		let sends = 0;
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					sends += 1;
					return { paymentHash: "0xabc", status: "Success", feeShannons: 0n };
				},
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
		});
		await scheduler.tickOnce();
		expect(sends).toBe(1);
		expect(db.loadCore(id)?.settledMinutes).toBe(1);
		expect(db.listSucceeded(id)).toHaveLength(1);
		db.close();
	});

	it("sends an in-flight minute only once across 10 ticks", async () => {
		const db = openDb(":memory:");
		liveSession(db, 30);
		let sends = 0;
		const status = (): FiberPaymentStatus => "Inflight";
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					sends += 1;
					return {
						paymentHash: "0xinflight",
						status: status(),
						feeShannons: 0n,
					};
				},
				async () => ({ status: "Inflight", feeShannons: 0n }),
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
		});
		for (let i = 0; i < 10; i += 1) {
			await scheduler.tickOnce();
		}
		expect(sends).toBe(1);
		expect(db.listPending()).toHaveLength(1);
		db.close();
	});

	it("freezes the prepaid minute when the professional is idle and resumes the remainder", async () => {
		const db = openDb(":memory:");
		const created = db.createSession({
			clientName: "Ada",
			freelancerName: "Grace",
			rateShannons: 1_000_000n,
			capMinutes: 30,
		});
		const core = db.loadCore(created.id);
		if (!core) {
			throw new Error("missing session");
		}
		db.saveCore(created.id, {
			...core,
			state: "live",
			settledMinutes: 1,
			activeMs: 20_000,
		});
		const activity = new ActivityRegistry();
		activity.report(created.id, "idle", 0);
		let now = 1_000;
		let sends = 0;
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					sends += 1;
					return { paymentHash: "0xabc", status: "Success", feeShannons: 0n };
				},
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: { isPresent: () => true },
			activity,
			now: () => now,
			onChange: () => undefined,
		});
		await scheduler.tickOnce();
		now = 50_000;
		await scheduler.tickOnce();
		expect(sends).toBe(0);
		expect(db.loadCore(created.id)?.state).toBe("paused");
		expect(db.loadCore(created.id)?.pauseReason).toBe("freelancer_idle");
		expect(db.loadCore(created.id)?.activeMs).toBe(20_000);
		activity.report(created.id, "active", now);
		now = 51_000;
		await scheduler.tickOnce();
		expect(sends).toBe(0);
		expect(db.loadCore(created.id)?.state).toBe("live");
		expect(db.loadCore(created.id)?.activeMs).toBe(21_000);
		for (let step = 0; step < 8; step += 1) {
			now += 5_000;
			activity.report(created.id, "active", now);
			await scheduler.tickOnce();
		}
		expect(sends).toBe(1);
		expect(db.loadCore(created.id)?.settledMinutes).toBe(2);
		db.close();
	});

	it("pauses after two failed attempts", async () => {
		const db = openDb(":memory:");
		const id = liveSession(db, 30);
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => ({
					paymentHash: "0xfail",
					status: "Failed",
					feeShannons: 0n,
					error: "no route",
				}),
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
		});
		await scheduler.tickOnce();
		await scheduler.tickOnce();
		const core = db.loadCore(id);
		expect(core?.state).toBe("paused");
		expect(core?.pauseReason).toBe("payment_failed");
		db.close();
	});

	it("records node_unreachable when the send throws", async () => {
		const db = openDb(":memory:");
		const id = liveSession(db, 30);
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					throw new Error("fetch failed");
				},
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
		});
		await scheduler.tickOnce();
		const payment = db.findPayment(1);
		expect(payment?.state).toBe("failed");
		expect(payment?.errorCode).toBe("node_unreachable");
		expect(db.loadCore(id)?.failedAttempts).toBe(1);
		db.close();
	});

	it("sends two payments for a cap of 2 and then ends", async () => {
		const db = openDb(":memory:");
		const id = liveSession(db, 2);
		let now = Date.parse("2026-12-05T12:00:00.000Z");
		let sends = 0;
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					sends += 1;
					return {
						paymentHash: `0x${sends}`,
						status: "Success",
						feeShannons: 0n,
					};
				},
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
			now: () => now,
		});
		await scheduler.tickOnce();
		for (let i = 0; i < 24; i += 1) {
			now += 5_000;
			await scheduler.tickOnce();
		}
		expect(sends).toBe(2);
		expect(db.loadCore(id)?.state).toBe("ended");
		expect(db.loadCore(id)?.endReason).toBe("cap_reached");
		expect(db.listSucceeded(id)).toHaveLength(2);
		db.close();
	});

	it("fails a stale created attempt as interrupted", async () => {
		const db = openDb(":memory:");
		const id = liveSession(db, 30);
		const core = db.loadCore(id);
		if (!core) {
			throw new Error("missing session");
		}
		db.saveCore(id, { ...core, inFlight: { minute: 1, attempt: 1 } });
		const paymentId = db.insertAttempt({
			sessionId: id,
			minute: 1,
			attempt: 1,
			amountShannons: 1_000_000n,
		});
		const scheduler = new Scheduler({
			db,
			payer: adapter(
				async () => {
					throw new Error("should not send");
				},
				async () => {
					throw new Error("unused");
				},
			),
			payeePubkey: "0350",
			maxFeeShannons: 1_000_000n,
			presence: present,
			onChange: () => undefined,
			now: () => Date.now() + 60_000,
		});
		await scheduler.tickOnce();
		expect(db.findPayment(paymentId)?.state).toBe("failed");
		expect(db.findPayment(paymentId)?.errorCode).toBe("interrupted");
		expect(db.loadCore(id)?.inFlight).toBeNull();
		expect(db.loadCore(id)?.failedAttempts).toBe(1);
		db.close();
	});
});
