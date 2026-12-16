import path from "node:path";
import express, {
	type NextFunction,
	type Request,
	type Response,
} from "express";
import { parseCkb } from "../shared/money.ts";
import type { Role } from "../shared/types.ts";
import type { StreamHireDb } from "./db.ts";
import type { ActivityRegistry, PresenceRegistry, SseHub } from "./events.ts";
import type { ChannelSummary } from "./fiber.ts";
import { applyCommand, type Command, type Presence } from "./session.ts";
import { buildSnapshot } from "./snapshot.ts";

const MIN_RATE = 1_000_000n;
const MAX_RATE = 10_000_000_000n;

export interface AppDeps {
	db: StreamHireDb;
	presence: PresenceRegistry;
	activity: ActivityRegistry;
	hub: SseHub;
	channel: () => ChannelSummary;
	explorerTxUrl: string;
	maxFeeShannons: bigint;
	fnnVersion: string;
	payeePubkey: string;
	staticRoot: string | null;
	now?: () => number;
}

export function createApp(deps: AppDeps): express.Express {
	const app = express();
	app.disable("x-powered-by");
	app.use(express.json({ limit: "16kb" }));

	app.get("/api/health", (_req, res) => {
		const channel = deps.channel();
		res.json({
			ok: true,
			fnnVersion: deps.fnnVersion,
			payeePubkeyShort: shortPubkey(deps.payeePubkey),
			channel: {
				ready: channel.ready,
				localShannons: channel.localShannons.toString(),
				fundingTxHash: channel.fundingTxHash,
				explorerUrl: channel.fundingTxHash
					? `${deps.explorerTxUrl}${channel.fundingTxHash}`
					: null,
			},
		});
	});

	app.post(
		"/api/sessions",
		asyncRoute(async (req, res) => {
			const parsed = readCreateBody(req.body);
			if (!parsed) {
				res.status(400).json({ code: "invalid_request" });
				return;
			}
			const needed =
				parsed.rateShannons * BigInt(parsed.capMinutes) +
				deps.maxFeeShannons * BigInt(parsed.capMinutes);
			const available =
				deps.channel().localShannons - deps.db.reservedShannons();
			if (available < needed) {
				res.status(409).json({ code: "insufficient_balance" });
				return;
			}
			const created = deps.db.createSession({
				clientName: parsed.clientName,
				freelancerName: parsed.freelancerName,
				rateShannons: parsed.rateShannons,
				capMinutes: parsed.capMinutes,
			});
			res.status(201).json({
				sessionId: created.id,
				clientToken: created.clientToken,
				freelancerToken: created.freelancerToken,
			});
		}),
	);

	app.get(
		"/api/sessions/:id",
		asyncRoute(async (req, res) => {
			const found = authorize(
				deps.db,
				routeParam(req.params.id),
				headerToken(req),
			);
			if (!found) {
				res.status(404).json({ code: "not_found" });
				return;
			}
			res.json(snapshot(deps, found.row.id, found.role));
		}),
	);

	app.get("/api/sessions/:id/events", (req, res) => {
		const token =
			typeof req.query.token === "string" ? req.query.token : undefined;
		const found = authorize(deps.db, routeParam(req.params.id), token);
		if (!found) {
			res.status(404).json({ code: "not_found" });
			return;
		}
		deps.hub.subscribe(found.row.id, found.role, {
			writeHead: (statusCode, headers) => {
				res.writeHead(statusCode, headers);
			},
			write: (chunk) => res.write(chunk),
			on: (event, listener) => {
				res.on(event, listener);
			},
		});
		publish(deps, found.row.id);
	});

	app.post(
		"/api/sessions/:id/activity",
		asyncRoute(async (req, res) => {
			const found = authorize(
				deps.db,
				routeParam(req.params.id),
				headerToken(req),
			);
			if (!found) {
				res.status(404).json({ code: "not_found" });
				return;
			}
			if (found.role !== "freelancer") {
				res.status(403).json({ code: "forbidden" });
				return;
			}
			const state = readActivity(req.body);
			if (!state) {
				res.status(400).json({ code: "invalid_request" });
				return;
			}
			deps.activity.report(found.row.id, state, deps.now?.() ?? Date.now());
			publish(deps, found.row.id);
			res.status(204).end();
		}),
	);

	app.post(
		"/api/sessions/:id/:action",
		asyncRoute(async (req, res) => {
			const action = commandType(routeParam(req.params.action));
			if (!action) {
				res.status(404).json({ code: "not_found" });
				return;
			}
			const found = authorize(
				deps.db,
				routeParam(req.params.id),
				headerToken(req),
			);
			if (!found) {
				res.status(404).json({ code: "not_found" });
				return;
			}
			const nowMs = deps.now?.() ?? Date.now();
			const result = applyCommand(
				found.row.core,
				{ type: action, by: found.role },
				seen(deps, found.row.id, nowMs),
			);
			if (!result.ok) {
				res.status(409).json({ code: result.code });
				return;
			}
			deps.db.saveCore(found.row.id, result.next);
			publish(deps, found.row.id);
			res.json(snapshot(deps, found.row.id, found.role));
		}),
	);

	if (deps.staticRoot) {
		const root = deps.staticRoot;
		app.use(express.static(root));
		app.use((req, res, next) => {
			if (
				req.method === "GET" &&
				(req.path === "/" || req.path.startsWith("/s/"))
			) {
				res.sendFile(path.join(root, "index.html"));
				return;
			}
			next();
		});
	}

	app.use(
		(error: unknown, _req: Request, res: Response, next: NextFunction) => {
			if (res.headersSent) {
				next(error);
				return;
			}
			if (error instanceof SyntaxError) {
				res.status(400).json({ code: "invalid_request" });
				return;
			}
			console.log(
				JSON.stringify({ evt: "api_error", message: "request failed" }),
			);
			res.status(500).json({ code: "unknown" });
		},
	);

	return app;
}

function snapshot(deps: AppDeps, id: string, role: Role) {
	return buildSnapshot(
		deps.db,
		id,
		role,
		presenceView(deps),
		deps.channel(),
		deps.explorerTxUrl,
		deps.now?.() ?? Date.now(),
	);
}

function seen(deps: AppDeps, id: string, nowMs: number): Presence {
	const client = deps.presence.isPresent(id, "client", nowMs);
	const freelancer = deps.activity.hasSignal(id)
		? !deps.activity.isIdle(id, nowMs)
		: deps.presence.isPresent(id, "freelancer", nowMs);
	return { client, freelancer };
}

function presenceView(deps: AppDeps): {
	isPresent(id: string, role: Role, nowMs: number): boolean;
} {
	return {
		isPresent: (id, role, nowMs) => seen(deps, id, nowMs)[role],
	};
}

function readActivity(body: unknown): "active" | "idle" | null {
	if (!body || typeof body !== "object") {
		return null;
	}
	const state = (body as { state?: unknown }).state;
	if (state === "active" || state === "idle") {
		return state;
	}
	return null;
}

function publish(deps: AppDeps, id: string): void {
	deps.hub.publish(id, (role) => snapshot(deps, id, role));
}

function authorize(
	db: StreamHireDb,
	id: string | undefined,
	token: string | undefined,
) {
	if (!id || !token) {
		return null;
	}
	return db.findSessionByToken(id, token);
}

function routeParam(value: string | string[] | undefined): string | undefined {
	return Array.isArray(value) ? value[0] : value;
}

function headerToken(req: Request): string | undefined {
	const value = req.get("X-Session-Token");
	return value?.trim() || undefined;
}

function commandType(action: string | undefined): Command["type"] | null {
	if (
		action === "start" ||
		action === "pause" ||
		action === "resume" ||
		action === "stop"
	) {
		return action;
	}
	return null;
}

function readCreateBody(body: unknown): {
	clientName: string;
	freelancerName: string;
	rateShannons: bigint;
	capMinutes: number;
} | null {
	if (!body || typeof body !== "object") {
		return null;
	}
	const record = body as Record<string, unknown>;
	if (
		typeof record.clientName !== "string" ||
		typeof record.freelancerName !== "string"
	) {
		return null;
	}
	const clientName = record.clientName.trim();
	const freelancerName = record.freelancerName.trim();
	if (
		clientName.length < 1 ||
		clientName.length > 40 ||
		freelancerName.length < 1 ||
		freelancerName.length > 40
	) {
		return null;
	}
	if (
		typeof record.rateCkb !== "string" ||
		typeof record.capMinutes !== "number"
	) {
		return null;
	}
	if (
		!Number.isInteger(record.capMinutes) ||
		record.capMinutes < 1 ||
		record.capMinutes > 120
	) {
		return null;
	}
	let rateShannons: bigint;
	try {
		rateShannons = parseCkb(record.rateCkb, 2);
	} catch {
		return null;
	}
	if (rateShannons < MIN_RATE || rateShannons > MAX_RATE) {
		return null;
	}
	return {
		clientName,
		freelancerName,
		rateShannons,
		capMinutes: record.capMinutes,
	};
}

function shortPubkey(pubkey: string): string {
	const hex = pubkey.startsWith("0x") ? pubkey.slice(2) : pubkey;
	if (hex.length <= 12) {
		return hex;
	}
	return `${hex.slice(0, 8)}…${hex.slice(-4)}`;
}

function asyncRoute(fn: (req: Request, res: Response) => Promise<void>) {
	return (req: Request, res: Response, next: NextFunction) => {
		fn(req, res).catch(next);
	};
}
