export type Role = "client" | "freelancer";

export type SessionState = "waiting" | "live" | "paused" | "ended";

export type PauseReason =
	| "client"
	| "freelancer"
	| "payment_failed"
	| "client_offline"
	| "freelancer_offline"
	| "freelancer_idle";

export type EndReason = "client_stopped" | "freelancer_stopped" | "cap_reached";

export interface SessionSnapshot {
	id: string;
	role: Role;
	clientName: string;
	freelancerName: string;
	rateShannons: string;
	capMinutes: number;
	capShannons: string;
	state: SessionState;
	pauseReason: PauseReason | null;
	endReason: EndReason | null;
	activeMs: number;
	settledMinutes: number;
	settledShannons: string;
	settling: { minute: number; sinceMs: number } | null;
	presence: { client: boolean; freelancer: boolean };
	minutes: {
		minute: number;
		amountShannons: string;
		feeShannons: string;
		paymentHash: string;
		settledAt: string;
	}[];
	lastError: { code: string; message: string } | null;
	funding: { fundingTxHash: string | null; explorerUrl: string | null };
}
