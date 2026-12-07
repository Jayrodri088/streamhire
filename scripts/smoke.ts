import type { SessionSnapshot } from "../src/shared/types.ts";

const base = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:8787";

const created = await request("/api/sessions", {
	method: "POST",
	body: {
		clientName: "Ana",
		freelancerName: "Ben",
		rateCkb: "0.01",
		capMinutes: 2,
	},
});
if (created.status !== 201) {
	fail("create_failed", created.status);
}
const session = created.body as {
	sessionId: string;
	clientToken: string;
	freelancerToken: string;
};

const readers = await Promise.all([
	openEvents(session.sessionId, session.clientToken),
	openEvents(session.sessionId, session.freelancerToken),
]);

try {
	await delay(2_000);
	const started = await request(`/api/sessions/${session.sessionId}/start`, {
		method: "POST",
		token: session.clientToken,
	});
	if (started.status !== 200) {
		fail("start_failed", started.status, started.body);
	}

	const settled = await waitForSettlement(
		session.sessionId,
		session.clientToken,
	);
	const stopped = await request(`/api/sessions/${session.sessionId}/stop`, {
		method: "POST",
		token: session.freelancerToken,
	});
	const ended = stopped.body as SessionSnapshot;
	if (
		stopped.status !== 200 ||
		ended.state !== "ended" ||
		ended.endReason !== "freelancer_stopped" ||
		!settled.minutes[0]?.paymentHash.startsWith("0x")
	) {
		fail("stop_failed", stopped.status, {
			state: ended.state,
			endReason: ended.endReason,
		});
	}

	console.log(
		JSON.stringify({
			ok: true,
			sessionId: session.sessionId,
			settledMinutes: settled.settledMinutes,
			paymentHash: settled.minutes[0]?.paymentHash,
			state: ended.state,
			endReason: ended.endReason,
		}),
	);
} finally {
	await Promise.all(readers.map((close) => close()));
}

async function waitForSettlement(
	sessionId: string,
	token: string,
): Promise<SessionSnapshot> {
	const deadline = Date.now() + 60_000;
	let latest: SessionSnapshot | null = null;
	while (Date.now() < deadline) {
		const response = await request(`/api/sessions/${sessionId}`, { token });
		latest = response.body as SessionSnapshot;
		const hash = latest.minutes[0]?.paymentHash;
		if (latest.settledMinutes >= 1 && hash?.startsWith("0x")) {
			return latest;
		}
		await delay(1_000);
	}
	fail("settlement_timeout", 0, {
		state: latest?.state,
		settledMinutes: latest?.settledMinutes,
		lastError: latest?.lastError?.code ?? null,
	});
}

async function openEvents(
	sessionId: string,
	token: string,
): Promise<() => Promise<void>> {
	const response = await fetch(
		`${base}/api/sessions/${sessionId}/events?token=${encodeURIComponent(token)}`,
	);
	if (!response.ok || !response.body) {
		fail("events_failed", response.status);
	}
	const reader = response.body.getReader();
	void drain(reader);
	return () => reader.cancel();
}

async function drain(
	reader: ReadableStreamDefaultReader<Uint8Array>,
): Promise<void> {
	try {
		while (true) {
			const step = await reader.read();
			if (step.done) {
				return;
			}
		}
	} catch {
		// The stream closes when the smoke test finishes.
	}
}

async function request(
	path: string,
	options: { method?: string; body?: unknown; token?: string },
): Promise<{ status: number; body: unknown }> {
	const headers: Record<string, string> = {};
	if (options.body !== undefined) {
		headers["Content-Type"] = "application/json";
	}
	if (options.token) {
		headers["X-Session-Token"] = options.token;
	}
	const response = await fetch(`${base}${path}`, {
		method: options.method ?? "GET",
		headers,
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
	});
	const text = await response.text();
	return { status: response.status, body: text ? JSON.parse(text) : null };
}

function delay(ms: number): Promise<void> {
	return new Promise((resolve) => {
		setTimeout(resolve, ms);
	});
}

function fail(step: string, status: number, detail?: unknown): never {
	console.log(
		JSON.stringify({ ok: false, step, status, detail: detail ?? null }),
	);
	process.exit(1);
}
