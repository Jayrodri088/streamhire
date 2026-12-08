import { useEffect, useState } from "react";
import type { SessionSnapshot } from "../shared/types.ts";

export interface CreatedSession {
	sessionId: string;
	clientToken: string;
	freelancerToken: string;
}

export type SessionCommand = "start" | "pause" | "resume" | "stop";

export class ApiError extends Error {
	readonly code: string;
	readonly status: number;

	constructor(code: string, status: number) {
		super(code);
		this.code = code;
		this.status = status;
	}
}

const MESSAGES: Record<string, string> = {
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

export function messageFor(code: string): string {
	return MESSAGES[code] ?? MESSAGES.unknown;
}

export function createSession(input: {
	clientName: string;
	freelancerName: string;
	rateCkb: string;
	capMinutes: number;
}): Promise<CreatedSession> {
	return send("/api/sessions", {
		method: "POST",
		body: input,
	});
}

export function getSession(
	id: string,
	token: string,
): Promise<SessionSnapshot> {
	return send(`/api/sessions/${encodeURIComponent(id)}`, { token });
}

export function command(
	id: string,
	token: string,
	action: SessionCommand,
): Promise<SessionSnapshot> {
	return send(`/api/sessions/${encodeURIComponent(id)}/${action}`, {
		method: "POST",
		token,
	});
}

export function useSessionStream(
	id: string,
	token: string | null,
): { snapshot: SessionSnapshot | null; connected: boolean } {
	const [snapshot, setSnapshot] = useState<SessionSnapshot | null>(null);
	const [connected, setConnected] = useState(false);

	useEffect(() => {
		if (!token) {
			setSnapshot(null);
			setConnected(false);
			return;
		}
		const source = new EventSource(
			`/api/sessions/${encodeURIComponent(id)}/events?token=${encodeURIComponent(token)}`,
		);
		source.addEventListener("snapshot", (event) => {
			setSnapshot(
				JSON.parse((event as MessageEvent<string>).data) as SessionSnapshot,
			);
		});
		source.onopen = () => {
			setConnected(true);
		};
		source.onerror = () => {
			setConnected(false);
		};
		return () => {
			source.close();
		};
	}, [id, token]);

	return { snapshot, connected };
}

async function send<T>(
	path: string,
	options: { method?: string; body?: unknown; token?: string },
): Promise<T> {
	const headers: Record<string, string> = {};
	if (options.body !== undefined) {
		headers["Content-Type"] = "application/json";
	}
	if (options.token) {
		headers["X-Session-Token"] = options.token;
	}
	const response = await fetch(path, {
		method: options.method ?? "GET",
		headers,
		body: options.body === undefined ? undefined : JSON.stringify(options.body),
	});
	const text = await response.text();
	const payload = text ? (JSON.parse(text) as { code?: string }) : {};
	if (!response.ok) {
		throw new ApiError(payload.code ?? "unknown", response.status);
	}
	return payload as T;
}
