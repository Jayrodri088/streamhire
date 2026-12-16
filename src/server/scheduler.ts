import type { Role } from "../shared/types.ts";
import type { StreamHireDb } from "./db.ts";
import type { ActivityRegistry } from "./events.ts";
import {
	type FiberAdapter,
	type FiberPaymentStatus,
	mapFiberError,
} from "./fiber.ts";
import { onPaymentResult, tick } from "./session.ts";

const TICK_MS = 1000;
const STALE_CREATED_MS = 30_000;

export class Scheduler {
	private timer: ReturnType<typeof setInterval> | null = null;
	private running = false;
	private readonly lastTickAt = new Map<string, number>();

	constructor(
		private readonly deps: {
			db: StreamHireDb;
			payer: FiberAdapter;
			payeePubkey: string;
			maxFeeShannons: bigint;
			presence: { isPresent(id: string, role: Role, nowMs: number): boolean };
			activity?: ActivityRegistry;
			onChange(id: string): void;
			now?: () => number;
		},
	) {}

	start(): void {
		if (this.timer) {
			return;
		}
		this.timer = setInterval(() => {
			void this.tickOnce();
		}, TICK_MS);
	}

	stop(): void {
		if (!this.timer) {
			return;
		}
		clearInterval(this.timer);
		this.timer = null;
	}

	async tickOnce(): Promise<void> {
		if (this.running) {
			return;
		}
		this.running = true;
		const touched = new Set<string>();
		try {
			const nowMs = this.now();
			for (const session of this.deps.db.listSessionsInStates([
				"live",
				"paused",
			])) {
				const idlePause =
					session.core.state === "paused" &&
					session.core.pauseReason === "freelancer_idle";
				if (session.core.state === "paused" && !idlePause) {
					continue;
				}
				const previous = this.lastTickAt.get(session.id);
				const elapsed = previous === undefined ? 0 : nowMs - previous;
				this.lastTickAt.set(session.id, nowMs);
				const signaled = this.deps.activity?.hasSignal(session.id) ?? false;
				const idle =
					signaled && (this.deps.activity?.isIdle(session.id, nowMs) ?? false);
				const clientHere = this.deps.presence.isPresent(
					session.id,
					"client",
					nowMs,
				);
				const freelancerHere = signaled
					? !idle
					: this.deps.presence.isPresent(session.id, "freelancer", nowMs);
				if (session.core.state === "live" && idle) {
					this.deps.db.saveCore(session.id, {
						...session.core,
						state: "paused",
						pauseReason: "freelancer_idle",
					});
					touched.add(session.id);
					continue;
				}
				let core = session.core;
				if (idlePause) {
					if (idle || !clientHere) {
						continue;
					}
					core = { ...core, state: "live", pauseReason: null };
				}
				const result = tick(core, elapsed, {
					client: clientHere,
					freelancer: freelancerHere,
				});
				this.deps.db.saveCore(session.id, result.next);
				touched.add(session.id);
				if (result.pay) {
					await this.sendMinute(session.id, session.rateShannons, result.pay);
				}
			}
			for (const payment of this.deps.db.listPending()) {
				await this.poll(payment);
				touched.add(payment.sessionId);
			}
			const cutoff = new Date(nowMs - STALE_CREATED_MS).toISOString();
			for (const payment of this.deps.db.listStaleCreated(cutoff)) {
				this.finish(
					payment,
					"failed",
					null,
					"interrupted",
					"The payment was interrupted before it was sent.",
				);
				touched.add(payment.sessionId);
			}
			for (const id of touched) {
				this.deps.onChange(id);
			}
		} finally {
			this.running = false;
		}
	}

	private async sendMinute(
		sessionId: string,
		amountShannons: bigint,
		pay: { minute: number; attempt: number },
	): Promise<void> {
		const paymentId = this.deps.db.insertAttempt({
			sessionId,
			minute: pay.minute,
			attempt: pay.attempt,
			amountShannons,
		});
		try {
			const sent = await this.deps.payer.sendKeysend({
				targetPubkey: this.deps.payeePubkey,
				amountShannons,
				maxFeeShannons: this.deps.maxFeeShannons,
			});
			this.deps.db.markPending(paymentId, sent.paymentHash);
			this.log(sessionId, pay, sent.paymentHash, sent.status);
			if (sent.status === "Success") {
				this.finish(
					paymentFrom(sessionId, paymentId, pay),
					"succeeded",
					sent.feeShannons,
				);
			} else if (sent.status === "Failed") {
				this.finish(
					paymentFrom(sessionId, paymentId, pay),
					"failed",
					sent.feeShannons,
					"unknown",
					sent.error,
				);
			}
		} catch (error) {
			const mapped = mapFiberError(error);
			this.finish(
				paymentFrom(sessionId, paymentId, pay),
				"failed",
				null,
				mapped.code,
				mapped.message,
			);
		}
	}

	private async poll(payment: {
		id: number;
		sessionId: string;
		minute: number;
		attempt: number;
		paymentHash: string | null;
	}): Promise<void> {
		if (!payment.paymentHash) {
			return;
		}
		const result = await this.deps.payer.getPayment(payment.paymentHash);
		this.log(
			payment.sessionId,
			{ minute: payment.minute, attempt: payment.attempt },
			payment.paymentHash,
			result.status,
		);
		if (result.status === "Success") {
			this.finish(payment, "succeeded", result.feeShannons);
		} else if (result.status === "Failed") {
			this.finish(
				payment,
				"failed",
				result.feeShannons,
				"unknown",
				result.error,
			);
		}
	}

	private finish(
		payment: { id: number; sessionId: string; minute: number; attempt: number },
		outcome: "succeeded" | "failed",
		feeShannons: bigint | null,
		errorCode?: string,
		errorMessage?: string,
	): void {
		this.deps.db.markResult(payment.id, {
			state: outcome,
			feeShannons: feeShannons ?? undefined,
			errorCode,
			errorMessage,
		});
		const core = this.deps.db.loadCore(payment.sessionId);
		if (!core) {
			return;
		}
		const next = onPaymentResult(core, {
			minute: payment.minute,
			attempt: payment.attempt,
			outcome,
		});
		this.deps.db.saveCore(payment.sessionId, next);
		this.log(
			payment.sessionId,
			{ minute: payment.minute, attempt: payment.attempt },
			null,
			outcome === "succeeded" ? "Success" : "Failed",
		);
	}

	private log(
		sessionId: string,
		pay: { minute: number; attempt: number },
		paymentHash: string | null,
		status: FiberPaymentStatus | "succeeded" | "failed",
	): void {
		console.log(
			JSON.stringify({
				evt: "payment",
				sessionId,
				minute: pay.minute,
				attempt: pay.attempt,
				paymentHash,
				status,
			}),
		);
	}

	private now(): number {
		return this.deps.now ? this.deps.now() : Date.now();
	}
}

function paymentFrom(
	sessionId: string,
	id: number,
	pay: { minute: number; attempt: number },
): { id: number; sessionId: string; minute: number; attempt: number } {
	return { id, sessionId, minute: pay.minute, attempt: pay.attempt };
}
