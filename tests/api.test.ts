import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { type AppDeps, createApp } from "../src/server/api.ts";
import { loadConfig } from "../src/server/config.ts";
import { openDb, type StreamHireDb } from "../src/server/db.ts";
import {
	ActivityRegistry,
	PresenceRegistry,
	SseHub,
} from "../src/server/events.ts";
import type { ChannelSummary } from "../src/server/fiber.ts";

const funded: ChannelSummary = {
	ready: true,
	channelId: "0xchannel",
	localShannons: 100_000_000_000n,
	remoteShannons: 0n,
	fundingTxHash: "0xfunding",
};

const env = {
	PAYER_RPC_URL: "http://127.0.0.1:8227",
	PAYEE_RPC_URL: "http://127.0.0.1:8327",
	PORT: "8787",
	DB_PATH: "./data/streamhire.db",
	MAX_FEE_SHANNONS: "1000000",
	EXPLORER_TX_URL: "https://testnet.explorer.nervos.org/transaction/",
};

describe("loadConfig", () => {
	it("names the key when a value is missing and defaults the host", () => {
		expect(() => loadConfig({ ...env, PORT: "" })).toThrow(/PORT/);
		expect(loadConfig(env).host).toBe("127.0.0.1");
	});
});

describe("createApp", () => {
	const open: Array<{
		db: StreamHireDb;
		hub: SseHub;
		close: () => Promise<void>;
	}> = [];

	afterEach(async () => {
		for (const app of open.splice(0)) {
			app.hub.stop();
			await app.close();
			app.db.close();
		}
	});

	it("creates a session, hides a bad token, and rejects a too-small rate", async () => {
		const started = await start();
		const health = await fetch(`${started.url}/api/health`);
		expect(await health.json()).toMatchObject({
			ok: true,
			channel: { ready: true, localShannons: "100000000000" },
		});

		const created = await fetch(`${started.url}/api/sessions`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				clientName: " Ana ",
				freelancerName: "Ben",
				rateCkb: "0.01",
				capMinutes: 2,
			}),
		});
		expect(created.status).toBe(201);
		const body = (await created.json()) as {
			sessionId: string;
			clientToken: string;
			freelancerToken: string;
		};
		expect(body.sessionId).toEqual(expect.any(String));
		expect(body.clientToken).toEqual(expect.any(String));
		expect(body.freelancerToken).toEqual(expect.any(String));

		const snapshot = await fetch(
			`${started.url}/api/sessions/${body.sessionId}`,
			{
				headers: { "X-Session-Token": body.clientToken },
			},
		);
		expect(snapshot.status).toBe(200);
		expect(await snapshot.json()).toMatchObject({
			role: "client",
			clientName: "Ana",
			rateShannons: "1000000",
		});

		const missing = await fetch(
			`${started.url}/api/sessions/${body.sessionId}`,
		);
		expect(missing.status).toBe(404);
		const wrong = await fetch(`${started.url}/api/sessions/${body.sessionId}`, {
			headers: { "X-Session-Token": "not-the-token" },
		});
		expect(wrong.status).toBe(404);

		const tiny = await fetch(`${started.url}/api/sessions`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				clientName: "Ana",
				freelancerName: "Ben",
				rateCkb: "0.001",
				capMinutes: 2,
			}),
		});
		expect(tiny.status).toBe(400);
	});

	it("starts only for the client while the freelancer page is open", async () => {
		const started = await start();
		const response = await postSession(started.url);
		const created = (await response.json()) as {
			sessionId: string;
			clientToken: string;
			freelancerToken: string;
		};
		const blocked = await command(
			started.url,
			created,
			"start",
			created.clientToken,
		);
		expect(blocked.status).toBe(409);
		expect(await blocked.json()).toEqual({ code: "peer_offline" });

		const freelancer = await fetch(
			`${started.url}/api/sessions/${created.sessionId}/events?token=${created.freelancerToken}`,
		);
		const client = await fetch(
			`${started.url}/api/sessions/${created.sessionId}/events?token=${created.clientToken}`,
		);
		expect(freelancer.status).toBe(200);
		expect(client.status).toBe(200);
		const freelancerReader = freelancer.body?.getReader();
		const clientReader = client.body?.getReader();
		const freelancerChunk = await freelancerReader?.read();
		expect(new TextDecoder().decode(freelancerChunk?.value)).toContain(
			'"role":"freelancer"',
		);

		const live = await command(
			started.url,
			created,
			"start",
			created.clientToken,
		);
		expect(live.status).toBe(200);
		expect(await live.json()).toMatchObject({ state: "live", activeMs: 0 });
		await freelancerReader?.cancel();
		await clientReader?.cancel();
	});

	it("accepts activity from the professional and refuses the client", async () => {
		let now = 10_000;
		const started = await start(funded, () => now);
		const created = await postSession(started.url);
		const body = (await created.json()) as {
			sessionId: string;
			clientToken: string;
			freelancerToken: string;
		};
		const clientBeat = await activity(
			started.url,
			body.sessionId,
			body.clientToken,
			"idle",
		);
		expect(clientBeat.status).toBe(403);
		const bad = await fetch(
			`${started.url}/api/sessions/${body.sessionId}/activity`,
			{
				method: "POST",
				headers: {
					"Content-Type": "application/json",
					"X-Session-Token": body.freelancerToken,
				},
				body: JSON.stringify({ state: "away" }),
			},
		);
		expect(bad.status).toBe(400);
		const idle = await activity(
			started.url,
			body.sessionId,
			body.freelancerToken,
			"idle",
		);
		expect(idle.status).toBe(204);
		const snapshot = await fetch(
			`${started.url}/api/sessions/${body.sessionId}`,
			{ headers: { "X-Session-Token": body.clientToken } },
		);
		expect(await snapshot.json()).toMatchObject({
			presence: { freelancer: false },
		});
		now = 10_000;
		const back = await activity(
			started.url,
			body.sessionId,
			body.freelancerToken,
			"active",
		);
		expect(back.status).toBe(204);
		const fresh = await fetch(`${started.url}/api/sessions/${body.sessionId}`, {
			headers: { "X-Session-Token": body.clientToken },
		});
		expect(await fresh.json()).toMatchObject({
			presence: { freelancer: true },
		});
	});

	it("refuses a session that does not fit the remaining balance", async () => {
		const started = await start({
			...funded,
			localShannons: 1_000_000n,
		});
		const response = await postSession(started.url);
		expect(response.status).toBe(409);
		expect(await response.json()).toEqual({ code: "insufficient_balance" });
	});

	async function start(channel: ChannelSummary = funded, now?: () => number) {
		const db = openDb(":memory:");
		const presence = new PresenceRegistry();
		const activityReg = new ActivityRegistry();
		const hub = new SseHub(presence);
		const deps: AppDeps = {
			db,
			presence,
			activity: activityReg,
			hub,
			now,
			channel: () => channel,
			explorerTxUrl: "https://testnet.explorer.nervos.org/transaction/",
			maxFeeShannons: 1_000_000n,
			fnnVersion: "0.9.1",
			payeePubkey:
				"0350adcc1d6e46c09c4820fc48d5dda6ec5a01f3016c4ad62fea64b110da82d464",
			staticRoot: null,
		};
		const server = createApp(deps).listen(0, "127.0.0.1");
		await new Promise<void>((resolve) => {
			server.once("listening", () => resolve());
		});
		const address = server.address() as AddressInfo;
		const handle = {
			url: `http://127.0.0.1:${address.port}`,
			db,
			hub,
			close: () =>
				new Promise<void>((resolve, reject) => {
					server.close((error) => (error ? reject(error) : resolve()));
					server.closeAllConnections();
				}),
		};
		open.push(handle);
		return handle;
	}
});

async function postSession(url: string): Promise<Response> {
	return fetch(`${url}/api/sessions`, {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({
			clientName: "Ana",
			freelancerName: "Ben",
			rateCkb: "0.01",
			capMinutes: 2,
		}),
	});
}

async function activity(
	url: string,
	sessionId: string,
	token: string,
	state: "active" | "idle",
): Promise<Response> {
	return fetch(`${url}/api/sessions/${sessionId}/activity`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			"X-Session-Token": token,
		},
		body: JSON.stringify({ state }),
	});
}

async function command(
	url: string,
	created: { sessionId: string },
	action: string,
	token: string,
): Promise<Response> {
	return fetch(`${url}/api/sessions/${created.sessionId}/${action}`, {
		method: "POST",
		headers: { "X-Session-Token": token },
	});
}
