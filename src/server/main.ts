import fs from "node:fs";
import path from "node:path";
import { createApp } from "./api.ts";
import { loadConfig } from "./config.ts";
import { openDb } from "./db.ts";
import { PresenceRegistry, SseHub } from "./events.ts";
import { type ChannelSummary, createFiberAdapter } from "./fiber.ts";
import { Scheduler } from "./scheduler.ts";
import { buildSnapshot } from "./snapshot.ts";

const EMPTY_CHANNEL: ChannelSummary = {
	ready: false,
	channelId: null,
	localShannons: 0n,
	remoteShannons: 0n,
	fundingTxHash: null,
};

const config = loadConfig(process.env);
const db = openDb(config.dbPath);
const payer = createFiberAdapter({ rpcUrl: config.payerRpcUrl });
const payee = createFiberAdapter({ rpcUrl: config.payeeRpcUrl });
const presence = new PresenceRegistry();
const hub = new SseHub(presence);

let channel = EMPTY_CHANNEL;

function publish(id: string): void {
	try {
		hub.publish(id, (role) =>
			buildSnapshot(
				db,
				id,
				role,
				presence,
				channel,
				config.explorerTxUrl,
				Date.now(),
			),
		);
	} catch (error) {
		console.log(
			JSON.stringify({
				evt: "snapshot_failed",
				sessionId: id,
				message: error instanceof Error ? error.message : "unknown",
			}),
		);
	}
}

const payeeInfo = await requirePayee();

async function refreshChannel(): Promise<void> {
	try {
		channel = await payer.channelTo(payeeInfo.pubkey);
	} catch (error) {
		console.log(
			JSON.stringify({
				evt: "channel_refresh_failed",
				message: error instanceof Error ? error.message : "unknown",
			}),
		);
	}
}

await refreshChannel();
const channelTimer = setInterval(() => {
	void refreshChannel();
}, 10_000);
channelTimer.unref();

const scheduler = new Scheduler({
	db,
	payer,
	payeePubkey: payeeInfo.pubkey,
	maxFeeShannons: config.maxFeeShannons,
	presence,
	onChange: publish,
});
scheduler.start();

const pushTimer = setInterval(() => {
	for (const id of hub.sessionIds()) {
		publish(id);
	}
}, 1_000);
pushTimer.unref();

const webRoot = path.resolve("dist/web");
const indexHtml = path.join(webRoot, "index.html");
const app = createApp({
	db,
	presence,
	hub,
	channel: () => channel,
	explorerTxUrl: config.explorerTxUrl,
	maxFeeShannons: config.maxFeeShannons,
	fnnVersion: payeeInfo.version,
	payeePubkey: payeeInfo.pubkey,
	staticRoot: fs.existsSync(indexHtml) ? webRoot : null,
});

async function requirePayee(): Promise<{ pubkey: string; version: string }> {
	try {
		return await payee.nodeInfo();
	} catch {
		console.error("Freelancer node not reachable at PAYEE_RPC_URL");
		process.exit(1);
	}
}

app.listen(config.port, config.host, () => {
	console.log(
		JSON.stringify({ evt: "listen", host: config.host, port: config.port }),
	);
});
