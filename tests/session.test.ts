import { describe, expect, it } from "vitest";
import {
	applyCommand,
	onPaymentResult,
	type SessionCore,
	tick,
} from "../src/server/session.ts";

const both = { client: true, freelancer: true };

function waiting(capMinutes = 30): SessionCore {
	return {
		state: "waiting",
		pauseReason: null,
		endReason: null,
		activeMs: 0,
		settledMinutes: 0,
		capMinutes,
		failedAttempts: 0,
		inFlight: null,
	};
}

function started(capMinutes = 30): SessionCore {
	const result = applyCommand(
		waiting(capMinutes),
		{ type: "start", by: "client" },
		both,
	);
	if (!result.ok) {
		throw new Error(result.code);
	}
	return result.next;
}

function advance(s: SessionCore, ms: number, presence = both): SessionCore {
	let current = s;
	let left = ms;
	while (left > 0) {
		const step = Math.min(1000, left);
		const ticked = tick(current, step, presence);
		expect(ticked.pay).toBeNull();
		current = ticked.next;
		left -= step;
	}
	return current;
}

describe("applyCommand", () => {
	it("lets the client start only from waiting when both are present", () => {
		const result = applyCommand(
			waiting(),
			{ type: "start", by: "client" },
			both,
		);
		expect(result.ok).toBe(true);
		if (!result.ok) {
			return;
		}
		expect(result.next.state).toBe("live");
		expect(result.next.activeMs).toBe(0);
		expect(
			applyCommand(result.next, { type: "start", by: "client" }, both),
		).toEqual({
			ok: false,
			code: "invalid_state",
		});
		expect(
			applyCommand(
				waiting(),
				{ type: "start", by: "client" },
				{ client: true, freelancer: false },
			),
		).toEqual({ ok: false, code: "peer_offline" });
	});

	it("forbids the freelancer from starting", () => {
		expect(
			applyCommand(waiting(), { type: "start", by: "freelancer" }, both),
		).toEqual({
			ok: false,
			code: "forbidden",
		});
	});

	it("stops a live session with the role's reason and rejects a second stop", () => {
		const clientStop = applyCommand(
			started(),
			{ type: "stop", by: "client" },
			both,
		);
		expect(clientStop.ok).toBe(true);
		if (!clientStop.ok) {
			return;
		}
		expect(clientStop.next.state).toBe("ended");
		expect(clientStop.next.endReason).toBe("client_stopped");
		expect(
			applyCommand(clientStop.next, { type: "stop", by: "client" }, both),
		).toEqual({
			ok: false,
			code: "invalid_state",
		});

		const freelancerStop = applyCommand(
			started(),
			{ type: "stop", by: "freelancer" },
			both,
		);
		expect(freelancerStop.ok).toBe(true);
		if (freelancerStop.ok) {
			expect(freelancerStop.next.endReason).toBe("freelancer_stopped");
		}
	});
});

describe("tick", () => {
	it("pays minute 1 on the first tick after start", () => {
		const ticked = tick(started(), 1000, both);
		expect(ticked.pay).toEqual({ minute: 1, attempt: 1 });
		expect(ticked.next.activeMs).toBe(0);
	});

	it("holds activeMs at the boundary while a payment is in flight", () => {
		const first = tick(started(), 1000, both);
		const held = tick(first.next, 5000, both);
		expect(held.pay).toBeNull();
		expect(held.next.activeMs).toBe(0);
		expect(held.next.inFlight).toEqual({ minute: 1, attempt: 1 });
	});

	it("pays minute 2 only after 60 seconds of settled time", () => {
		const first = tick(started(), 1000, both);
		const paid = onPaymentResult(first.next, {
			minute: 1,
			attempt: 1,
			outcome: "succeeded",
		});
		const almost = advance(paid, 59_000);
		expect(almost.activeMs).toBe(59_000);
		const next = tick(almost, 1000, both);
		expect(next.pay).toEqual({ minute: 2, attempt: 1 });
	});

	it("pauses when the client is absent at a minute boundary", () => {
		const ticked = tick(started(), 1000, { client: false, freelancer: true });
		expect(ticked.pay).toBeNull();
		expect(ticked.next.state).toBe("paused");
		expect(ticked.next.pauseReason).toBe("client_offline");
	});

	it("pauses when the freelancer is absent at a minute boundary", () => {
		const ticked = tick(started(), 1000, { client: true, freelancer: false });
		expect(ticked.pay).toBeNull();
		expect(ticked.next.state).toBe("paused");
		expect(ticked.next.pauseReason).toBe("freelancer_offline");
	});

	it("ends at the cap without another payment", () => {
		const first = tick(started(1), 1000, both);
		const paid = onPaymentResult(first.next, {
			minute: 1,
			attempt: 1,
			outcome: "succeeded",
		});
		const almost = advance(paid, 59_000);
		const capped = tick(almost, 1000, both);
		expect(capped.pay).toBeNull();
		expect(capped.next.state).toBe("ended");
		expect(capped.next.endReason).toBe("cap_reached");
	});

	it("clamps a 60 second elapsed value to 5 seconds", () => {
		const first = tick(started(), 1000, both);
		const paid = onPaymentResult(first.next, {
			minute: 1,
			attempt: 1,
			outcome: "succeeded",
		});
		const jumped = tick(paid, 60_000, both);
		expect(jumped.pay).toBeNull();
		expect(jumped.next.activeMs).toBe(5_000);
	});
});

describe("onPaymentResult", () => {
	it("pauses after two failures and resume clears the failure count", () => {
		const first = tick(started(), 1000, both);
		const once = onPaymentResult(first.next, {
			minute: 1,
			attempt: 1,
			outcome: "failed",
		});
		expect(once.state).toBe("live");
		expect(once.failedAttempts).toBe(1);
		const retry = tick(once, 1000, both);
		expect(retry.pay).toEqual({ minute: 1, attempt: 2 });
		const twice = onPaymentResult(retry.next, {
			minute: 1,
			attempt: 2,
			outcome: "failed",
		});
		expect(twice.state).toBe("paused");
		expect(twice.pauseReason).toBe("payment_failed");
		const resumed = applyCommand(
			twice,
			{ type: "resume", by: "freelancer" },
			both,
		);
		expect(resumed.ok).toBe(true);
		if (resumed.ok) {
			expect(resumed.next.state).toBe("live");
			expect(resumed.next.pauseReason).toBeNull();
			expect(resumed.next.failedAttempts).toBe(0);
		}
	});

	it("counts a late success after stop", () => {
		const first = tick(started(), 1000, both);
		const stopped = applyCommand(
			first.next,
			{ type: "stop", by: "client" },
			both,
		);
		expect(stopped.ok).toBe(true);
		if (!stopped.ok) {
			return;
		}
		const late = onPaymentResult(stopped.next, {
			minute: 1,
			attempt: 1,
			outcome: "succeeded",
		});
		expect(late.state).toBe("ended");
		expect(late.settledMinutes).toBe(1);
		expect(late.inFlight).toBeNull();
	});
});
