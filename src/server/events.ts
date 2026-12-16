import type { OutgoingHttpHeaders } from "node:http";
import type { Role, SessionSnapshot } from "../shared/types.ts";

const GRACE_MS = 30_000;
const PING_MS = 15_000;

export interface SseClient {
	writeHead(statusCode: number, headers: OutgoingHttpHeaders): void;
	write(chunk: string): boolean;
	on(event: "close", listener: () => void): void;
}

export class PresenceRegistry {
	private readonly open = new Map<string, number>();
	private readonly closedAt = new Map<string, number>();

	connect(id: string, role: Role): void {
		const key = presenceKey(id, role);
		this.open.set(key, (this.open.get(key) ?? 0) + 1);
		this.closedAt.delete(key);
	}

	disconnect(id: string, role: Role, nowMs: number): void {
		const key = presenceKey(id, role);
		const remaining = (this.open.get(key) ?? 0) - 1;
		if (remaining > 0) {
			this.open.set(key, remaining);
			return;
		}
		this.open.delete(key);
		this.closedAt.set(key, nowMs);
	}

	isPresent(id: string, role: Role, nowMs: number): boolean {
		const key = presenceKey(id, role);
		if ((this.open.get(key) ?? 0) > 0) {
			return true;
		}
		const closed = this.closedAt.get(key);
		return closed !== undefined && nowMs - closed < GRACE_MS;
	}
}

const IDLE_AFTER_MS = 90_000;

export class ActivityRegistry {
	private readonly last = new Map<string, { state: "active" | "idle"; at: number }>();

	report(id: string, state: "active" | "idle", nowMs: number): void {
		this.last.set(id, { state, at: nowMs });
	}

	hasSignal(id: string): boolean {
		return this.last.has(id);
	}

	isIdle(id: string, nowMs: number): boolean {
		const row = this.last.get(id);
		if (!row) {
			return false;
		}
		if (row.state === "idle") {
			return true;
		}
		return nowMs - row.at >= IDLE_AFTER_MS;
	}
}

export class SseHub {
	private readonly clients: { id: string; role: Role; res: SseClient }[] = [];
	private readonly timer: ReturnType<typeof setInterval>;

	constructor(private readonly presence: PresenceRegistry) {
		this.timer = setInterval(() => {
			this.ping();
		}, PING_MS);
		this.timer.unref?.();
	}

	subscribe(id: string, role: Role, res: SseClient): void {
		res.writeHead(200, {
			"Content-Type": "text/event-stream",
			"Cache-Control": "no-cache, no-transform",
			Connection: "keep-alive",
		});
		this.clients.push({ id, role, res });
		this.presence.connect(id, role);
		res.on("close", () => {
			this.remove(res);
			this.presence.disconnect(id, role, Date.now());
		});
	}

	sessionIds(): string[] {
		return [...new Set(this.clients.map((client) => client.id))];
	}

	publish(id: string, snapshotForRole: (role: Role) => SessionSnapshot): void {
		for (const client of [...this.clients]) {
			if (client.id !== id) {
				continue;
			}
			this.write(
				client,
				`event: snapshot\ndata: ${JSON.stringify(snapshotForRole(client.role))}\n\n`,
			);
		}
	}

	stop(): void {
		clearInterval(this.timer);
	}

	private ping(): void {
		for (const client of [...this.clients]) {
			this.write(client, ": ping\n\n");
		}
	}

	private write(client: { res: SseClient }, chunk: string): void {
		try {
			client.res.write(chunk);
		} catch {
			this.remove(client.res);
		}
	}

	private remove(res: SseClient): void {
		const index = this.clients.findIndex((client) => client.res === res);
		if (index >= 0) {
			this.clients.splice(index, 1);
		}
	}
}

function presenceKey(id: string, role: Role): string {
	return `${id}:${role}`;
}
