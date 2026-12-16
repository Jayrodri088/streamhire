import { afterEach, describe, expect, it, vi } from "vitest";
import { openDb } from "../src/server/db.ts";
import {
	ActivityRegistry,
	PresenceRegistry,
	type SseClient,
	SseHub,
} from "../src/server/events.ts";
import type { ChannelSummary } from "../src/server/fiber.ts";
import { buildSnapshot } from "../src/server/snapshot.ts";
import type { SessionSnapshot } from "../src/shared/types.ts";

const channel: ChannelSummary = {
	ready: true,
	channelId: "0xchannel",
	localShannons: 900n,
	remoteShannons: 0n,
	fundingTxHash: "0xfunding",
};

function fakeClient(): SseClient & { chunks: string[]; close: () => void } {
	const listeners: Array<() => void> = [];
	const chunks: string[] = [];
	return {
		chunks,
		writeHead: () => undefined,
		write: (chunk: string) => {
			chunks.push(chunk);
			return true;
		},
		on: (_event, listener) => {
			listeners.push(listener);
		},
		close: () => {
			for (const listener of listeners) {
				listener();
			}
		},
	};
}

describe("PresenceRegistry", () => {
	it("stays present for 30 seconds after the last connection closes", () => {
		const presence = new PresenceRegistry();
		presence.connect("s1", "client");
		expect(presence.isPresent("s1", "client", 1_000)).toBe(true);
		presence.disconnect("s1", "client", 1_000);
		expect(presence.isPresent("s1", "client", 30_999)).toBe(true);
		expect(presence.isPresent("s1", "client", 31_000)).toBe(false);
	});

	it("stays present while another connection for the same role is open", () => {
		const presence = new PresenceRegistry();
		presence.connect("s1", "freelancer");
		presence.connect("s1", "freelancer");
		presence.disconnect("s1", "freelancer", 5_000);
		expect(presence.isPresent("s1", "freelancer", 90_000)).toBe(true);
	});
});

describe("ActivityRegistry", () => {
	it("stays active for 90 seconds after an active report and goes idle on an idle report", () => {
		const activity = new ActivityRegistry();
		expect(activity.hasSignal("s1")).toBe(false);
		activity.report("s1", "active", 1_000);
		expect(activity.hasSignal("s1")).toBe(true);
		expect(activity.isIdle("s1", 90_999)).toBe(false);
		expect(activity.isIdle("s1", 91_000)).toBe(true);
		activity.report("s1", "idle", 2_000);
		expect(activity.isIdle("s1", 2_000)).toBe(true);
	});
});

describe("SseHub", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("sends each role its own snapshot and a ping comment", () => {
		vi.useFakeTimers();
		const presence = new PresenceRegistry();
		const hub = new SseHub(presence);
		const client = fakeClient();
		const freelancer = fakeClient();
		hub.subscribe("s1", "client", client);
		hub.subscribe("s1", "freelancer", freelancer);
		hub.publish("s1", (role) => ({ role }) as SessionSnapshot);
		expect(client.chunks.at(-1)).toContain('"role":"client"');
		expect(freelancer.chunks.at(-1)).toContain('"role":"freelancer"');
		vi.advanceTimersByTime(15_000);
		expect(client.chunks.at(-1)).toBe(": ping\n\n");
		client.close();
		expect(presence.isPresent("s1", "client", Date.now() + 31_000)).toBe(false);
		hub.stop();
	});
});

describe("buildSnapshot", () => {
	it("sums settled payments and maps the latest failure", () => {
		const db = openDb(":memory:");
		const created = db.createSession({
			clientName: "Ada",
			freelancerName: "Grace",
			rateShannons: 1_000_000n,
			capMinutes: 15,
		});
		const core = db.loadCore(created.id);
		if (!core) {
			throw new Error("missing session");
		}
		db.saveCore(created.id, {
			...core,
			state: "live",
			settledMinutes: 1,
			inFlight: { minute: 2, attempt: 1 },
		});
		const paid = db.insertAttempt({
			sessionId: created.id,
			minute: 1,
			attempt: 1,
			amountShannons: 1_000_000n,
		});
		db.markPending(paid, "0xpaid");
		db.markResult(paid, { state: "succeeded", feeShannons: 0n });
		const failed = db.insertAttempt({
			sessionId: created.id,
			minute: 2,
			attempt: 1,
			amountShannons: 1_000_000n,
		});
		db.markResult(failed, { state: "failed", errorCode: "node_unreachable" });
		const open = db.insertAttempt({
			sessionId: created.id,
			minute: 2,
			attempt: 2,
			amountShannons: 1_000_000n,
		});
		db.saveCore(created.id, {
			...core,
			state: "live",
			settledMinutes: 1,
			inFlight: { minute: 2, attempt: 2 },
		});
		const attempt = db.findPayment(open);
		if (!attempt) {
			throw new Error("missing attempt");
		}
		const nowMs = Date.parse(attempt.createdAt) + 12_000;
		const snapshot = buildSnapshot(
			db,
			created.id,
			"client",
			{ isPresent: (_id, role) => role === "client" },
			channel,
			"https://testnet.explorer.nervos.org/transaction/",
			nowMs,
		);
		expect(snapshot.capShannons).toBe("15000000");
		expect(snapshot.settledShannons).toBe("1000000");
		expect(snapshot.minutes).toEqual([
			expect.objectContaining({
				minute: 1,
				amountShannons: "1000000",
				paymentHash: "0xpaid",
			}),
		]);
		expect(snapshot.settling).toEqual({ minute: 2, sinceMs: 12_000 });
		expect(snapshot.lastError).toEqual({
			code: "node_unreachable",
			message:
				"Can't reach the payment service. Nothing was sent for this minute.",
		});
		expect(snapshot.presence).toEqual({ client: true, freelancer: false });
		expect(snapshot.funding.explorerUrl).toBe(
			"https://testnet.explorer.nervos.org/transaction/0xfunding",
		);
		db.close();
	});
});
