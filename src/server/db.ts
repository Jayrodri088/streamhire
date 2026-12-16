import { createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import type { Role, SessionState } from "../shared/types.ts";
import type { PresenceMode, SessionCore } from "./session.ts";

export interface CreateSessionInput {
	clientName: string;
	freelancerName: string;
	rateShannons: bigint;
	capMinutes: number;
	presenceMode?: PresenceMode;
}

export interface SessionRecord {
	id: string;
	clientName: string;
	freelancerName: string;
	rateShannons: bigint;
	presenceMode: PresenceMode;
	core: SessionCore;
	createdAt: string;
	updatedAt: string;
}

export interface PaymentRow {
	id: number;
	sessionId: string;
	minute: number;
	attempt: number;
	amountShannons: bigint;
	feeShannons: bigint | null;
	paymentHash: string | null;
	state: "created" | "pending" | "succeeded" | "failed";
	errorCode: string | null;
	errorMessage: string | null;
	createdAt: string;
	updatedAt: string;
	settledAt: string | null;
}

interface SessionSql {
	id: string;
	client_name: string;
	freelancer_name: string;
	rate_shannons: string;
	cap_minutes: number;
	client_token_hash: string;
	freelancer_token_hash: string;
	state: SessionState;
	pause_reason: SessionCore["pauseReason"];
	end_reason: SessionCore["endReason"];
	active_ms: number;
	settled_minutes: number;
	failed_attempts: number;
	in_flight_minute: number | null;
	in_flight_attempt: number | null;
	presence_mode: PresenceMode;
	created_at: string;
	updated_at: string;
}

interface PaymentSql {
	id: number;
	session_id: string;
	minute_index: number;
	attempt: number;
	amount_shannons: string;
	fee_shannons: string | null;
	payment_hash: string | null;
	state: PaymentRow["state"];
	error_code: string | null;
	error_message: string | null;
	created_at: string;
	updated_at: string;
	settled_at: string | null;
}

export interface StreamHireDb {
	createSession(input: CreateSessionInput): {
		id: string;
		clientToken: string;
		freelancerToken: string;
	};
	findSessionByToken(
		id: string,
		token: string,
	): { row: SessionRecord; role: Role } | null;
	loadCore(id: string): SessionCore | null;
	saveCore(id: string, core: SessionCore): void;
	listSessionsInStates(states: SessionState[]): SessionRecord[];
	insertAttempt(input: {
		sessionId: string;
		minute: number;
		attempt: number;
		amountShannons: bigint;
	}): number;
	markPending(id: number, hash: string): void;
	markResult(
		id: number,
		result: {
			state: "succeeded" | "failed";
			feeShannons?: bigint;
			errorCode?: string;
			errorMessage?: string;
		},
	): void;
	getSession(id: string): SessionRecord | null;
	findPayment(id: number): PaymentRow | null;
	findAttempt(
		sessionId: string,
		minute: number,
		attempt: number,
	): PaymentRow | null;
	latestFailed(sessionId: string): PaymentRow | null;
	listSucceeded(sessionId: string): PaymentRow[];
	listPending(): PaymentRow[];
	listStaleCreated(olderThanIso: string): PaymentRow[];
	reservedShannons(): bigint;
	close(): void;
}

export function openDb(dbPath: string): StreamHireDb {
	if (dbPath !== ":memory:") {
		fs.mkdirSync(path.dirname(dbPath), { recursive: true });
	}
	const db = new Database(dbPath);
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");
	db.exec(`
		CREATE TABLE IF NOT EXISTS sessions (
			id TEXT PRIMARY KEY,
			client_name TEXT NOT NULL,
			freelancer_name TEXT NOT NULL,
			rate_shannons TEXT NOT NULL,
			cap_minutes INTEGER NOT NULL,
			client_token_hash TEXT NOT NULL,
			freelancer_token_hash TEXT NOT NULL,
			state TEXT NOT NULL,
			pause_reason TEXT,
			end_reason TEXT,
			active_ms INTEGER NOT NULL,
			settled_minutes INTEGER NOT NULL,
			failed_attempts INTEGER NOT NULL,
			in_flight_minute INTEGER,
			in_flight_attempt INTEGER,
			presence_mode TEXT NOT NULL DEFAULT 'page',
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL
		);
		CREATE TABLE IF NOT EXISTS payments (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			session_id TEXT NOT NULL REFERENCES sessions(id),
			minute_index INTEGER NOT NULL,
			attempt INTEGER NOT NULL,
			idempotency_key TEXT NOT NULL UNIQUE,
			amount_shannons TEXT NOT NULL,
			fee_shannons TEXT,
			payment_hash TEXT,
			state TEXT NOT NULL CHECK (state IN ('created', 'pending', 'succeeded', 'failed')),
			error_code TEXT,
			error_message TEXT,
			created_at TEXT NOT NULL,
			updated_at TEXT NOT NULL,
			settled_at TEXT
		);
	`);
	const columns = db.prepare("PRAGMA table_info(sessions)").all() as {
		name: string;
	}[];
	if (!columns.some((column) => column.name === "presence_mode")) {
		db.exec(
			"ALTER TABLE sessions ADD COLUMN presence_mode TEXT NOT NULL DEFAULT 'page'",
		);
	}
	db.exec(`
		CREATE UNIQUE INDEX IF NOT EXISTS one_live_attempt
			ON payments(session_id, minute_index)
			WHERE state != 'failed';
	`);

	const insertSession = db.prepare(`
		INSERT INTO sessions (
			id, client_name, freelancer_name, rate_shannons, cap_minutes,
			client_token_hash, freelancer_token_hash, state, pause_reason, end_reason,
			active_ms, settled_minutes, failed_attempts, in_flight_minute, in_flight_attempt,
			presence_mode, created_at, updated_at
		) VALUES (
			@id, @client_name, @freelancer_name, @rate_shannons, @cap_minutes,
			@client_token_hash, @freelancer_token_hash, 'waiting', NULL, NULL,
			0, 0, 0, NULL, NULL,
			@presence_mode, @created_at, @updated_at
		)
	`);
	const selectSession = db.prepare("SELECT * FROM sessions WHERE id = ?");
	const updateCore = db.prepare(`
		UPDATE sessions SET
			state = @state,
			pause_reason = @pause_reason,
			end_reason = @end_reason,
			active_ms = @active_ms,
			settled_minutes = @settled_minutes,
			cap_minutes = @cap_minutes,
			failed_attempts = @failed_attempts,
			in_flight_minute = @in_flight_minute,
			in_flight_attempt = @in_flight_attempt,
			updated_at = @updated_at
		WHERE id = @id
	`);
	const insertPayment = db.prepare(`
		INSERT INTO payments (
			session_id, minute_index, attempt, idempotency_key, amount_shannons,
			state, created_at, updated_at
		) VALUES (
			@session_id, @minute_index, @attempt, @idempotency_key, @amount_shannons,
			'created', @created_at, @updated_at
		)
	`);
	const selectPayment = db.prepare("SELECT * FROM payments WHERE id = ?");

	return {
		createSession(input) {
			const now = timestamp();
			const id = randomBytes(16).toString("base64url");
			const clientToken = randomBytes(32).toString("base64url");
			const freelancerToken = randomBytes(32).toString("base64url");
			insertSession.run({
				id,
				client_name: input.clientName,
				freelancer_name: input.freelancerName,
				rate_shannons: input.rateShannons.toString(),
				cap_minutes: input.capMinutes,
				client_token_hash: sha256(clientToken),
				freelancer_token_hash: sha256(freelancerToken),
				presence_mode: input.presenceMode ?? "page",
				created_at: now,
				updated_at: now,
			});
			return { id, clientToken, freelancerToken };
		},

		findSessionByToken(id, token) {
			const sql = selectSession.get(id) as SessionSql | undefined;
			if (!sql) {
				return null;
			}
			const digest = sha256(token);
			if (digest === sql.client_token_hash) {
				return { row: toRecord(sql), role: "client" };
			}
			if (digest === sql.freelancer_token_hash) {
				return { row: toRecord(sql), role: "freelancer" };
			}
			return null;
		},

		loadCore(id) {
			const sql = selectSession.get(id) as SessionSql | undefined;
			return sql ? toCore(sql) : null;
		},

		saveCore(id, core) {
			const result = updateCore.run({
				id,
				state: core.state,
				pause_reason: core.pauseReason,
				end_reason: core.endReason,
				active_ms: core.activeMs,
				settled_minutes: core.settledMinutes,
				cap_minutes: core.capMinutes,
				failed_attempts: core.failedAttempts,
				in_flight_minute: core.inFlight?.minute ?? null,
				in_flight_attempt: core.inFlight?.attempt ?? null,
				updated_at: timestamp(),
			});
			if (result.changes !== 1) {
				throw new Error(`Session ${id} was not found`);
			}
		},

		listSessionsInStates(states) {
			if (states.length === 0) {
				return [];
			}
			const placeholders = states.map(() => "?").join(", ");
			const rows = db
				.prepare(
					`SELECT * FROM sessions WHERE state IN (${placeholders}) ORDER BY created_at`,
				)
				.all(...states) as SessionSql[];
			return rows.map(toRecord);
		},

		insertAttempt(input) {
			const now = timestamp();
			try {
				const result = insertPayment.run({
					session_id: input.sessionId,
					minute_index: input.minute,
					attempt: input.attempt,
					idempotency_key: `${input.sessionId}:${input.minute}:${input.attempt}`,
					amount_shannons: input.amountShannons.toString(),
					created_at: now,
					updated_at: now,
				});
				return Number(result.lastInsertRowid);
			} catch (error) {
				if (isUniqueViolation(error)) {
					throw new Error(
						`Attempt ${input.attempt} for minute ${input.minute} is already open`,
						{ cause: error },
					);
				}
				throw error;
			}
		},

		markPending(id, hash) {
			const payment = requirePayment(
				selectPayment.get(id) as PaymentSql | undefined,
				id,
			);
			if (payment.state !== "created") {
				throw new Error(
					`Payment ${id} cannot move from ${payment.state} to pending`,
				);
			}
			db.prepare(
				"UPDATE payments SET state = 'pending', payment_hash = ?, updated_at = ? WHERE id = ?",
			).run(hash, timestamp(), id);
		},

		markResult(id, result) {
			const payment = requirePayment(
				selectPayment.get(id) as PaymentSql | undefined,
				id,
			);
			const allowed =
				(payment.state === "pending" &&
					(result.state === "succeeded" || result.state === "failed")) ||
				(payment.state === "created" && result.state === "failed");
			if (!allowed) {
				throw new Error(
					`Payment ${id} cannot move from ${payment.state} to ${result.state}`,
				);
			}
			const now = timestamp();
			db.prepare(
				`UPDATE payments SET
					state = @state,
					fee_shannons = @fee_shannons,
					error_code = @error_code,
					error_message = @error_message,
					updated_at = @updated_at,
					settled_at = @settled_at
				WHERE id = @id`,
			).run({
				id,
				state: result.state,
				fee_shannons: result.feeShannons?.toString() ?? null,
				error_code: result.errorCode ?? null,
				error_message: result.errorMessage ?? null,
				updated_at: now,
				settled_at: result.state === "succeeded" ? now : null,
			});
		},

		getSession(id) {
			const row = selectSession.get(id) as SessionSql | undefined;
			return row ? toRecord(row) : null;
		},

		findPayment(id) {
			const row = selectPayment.get(id) as PaymentSql | undefined;
			return row ? toPayment(row) : null;
		},

		findAttempt(sessionId, minute, attempt) {
			const row = db
				.prepare(
					`SELECT * FROM payments
					 WHERE session_id = ? AND minute_index = ? AND attempt = ?
					 ORDER BY id DESC LIMIT 1`,
				)
				.get(sessionId, minute, attempt) as PaymentSql | undefined;
			return row ? toPayment(row) : null;
		},

		latestFailed(sessionId) {
			const row = db
				.prepare(
					`SELECT * FROM payments
					 WHERE session_id = ? AND state = 'failed'
					 ORDER BY id DESC LIMIT 1`,
				)
				.get(sessionId) as PaymentSql | undefined;
			return row ? toPayment(row) : null;
		},

		listSucceeded(sessionId) {
			const rows = db
				.prepare(
					"SELECT * FROM payments WHERE session_id = ? AND state = 'succeeded' ORDER BY minute_index",
				)
				.all(sessionId) as PaymentSql[];
			return rows.map(toPayment);
		},

		listPending() {
			const rows = db
				.prepare("SELECT * FROM payments WHERE state = 'pending' ORDER BY id")
				.all() as PaymentSql[];
			return rows.map(toPayment);
		},

		listStaleCreated(olderThanIso) {
			const rows = db
				.prepare(
					`SELECT * FROM payments
					 WHERE state = 'created' AND payment_hash IS NULL AND created_at < ?
					 ORDER BY id`,
				)
				.all(olderThanIso) as PaymentSql[];
			return rows.map(toPayment);
		},

		reservedShannons() {
			const rows = db
				.prepare(
					"SELECT rate_shannons, cap_minutes, settled_minutes FROM sessions WHERE state != 'ended'",
				)
				.all() as Pick<
				SessionSql,
				"rate_shannons" | "cap_minutes" | "settled_minutes"
			>[];
			let reserved = 0n;
			for (const row of rows) {
				const remaining = BigInt(row.cap_minutes) - BigInt(row.settled_minutes);
				if (remaining > 0n) {
					reserved += BigInt(row.rate_shannons) * remaining;
				}
			}
			return reserved;
		},

		close() {
			db.close();
		},
	};
}

function toCore(row: SessionSql): SessionCore {
	return {
		state: row.state,
		pauseReason: row.pause_reason,
		endReason: row.end_reason,
		activeMs: row.active_ms,
		settledMinutes: row.settled_minutes,
		capMinutes: row.cap_minutes,
		failedAttempts: row.failed_attempts,
		inFlight:
			row.in_flight_minute === null || row.in_flight_attempt === null
				? null
				: { minute: row.in_flight_minute, attempt: row.in_flight_attempt },
	};
}

function toRecord(row: SessionSql): SessionRecord {
	return {
		id: row.id,
		clientName: row.client_name,
		freelancerName: row.freelancer_name,
		rateShannons: BigInt(row.rate_shannons),
		presenceMode: row.presence_mode === "app" ? "app" : "page",
		core: toCore(row),
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

function toPayment(row: PaymentSql): PaymentRow {
	return {
		id: row.id,
		sessionId: row.session_id,
		minute: row.minute_index,
		attempt: row.attempt,
		amountShannons: BigInt(row.amount_shannons),
		feeShannons: row.fee_shannons === null ? null : BigInt(row.fee_shannons),
		paymentHash: row.payment_hash,
		state: row.state,
		errorCode: row.error_code,
		errorMessage: row.error_message,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		settledAt: row.settled_at,
	};
}

function requirePayment(row: PaymentSql | undefined, id: number): PaymentSql {
	if (!row) {
		throw new Error(`Payment ${id} was not found`);
	}
	return row;
}

function sha256(value: string): string {
	return createHash("sha256").update(value).digest("hex");
}

function timestamp(): string {
	return new Date().toISOString();
}

function isUniqueViolation(error: unknown): boolean {
	return (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		error.code === "SQLITE_CONSTRAINT_UNIQUE"
	);
}
