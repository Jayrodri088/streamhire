import { FiberRpcClient, FiberRpcError } from "@fiber-pay/sdk";

export type FiberPaymentStatus = "Created" | "Inflight" | "Success" | "Failed";

export interface ChannelSummary {
	ready: boolean;
	channelId: string | null;
	localShannons: bigint;
	remoteShannons: bigint;
	fundingTxHash: string | null;
}

export interface FiberAdapter {
	nodeInfo(): Promise<{ pubkey: string; version: string }>;
	channelTo(peerPubkey: string): Promise<ChannelSummary>;
	sendKeysend(a: {
		targetPubkey: string;
		amountShannons: bigint;
		maxFeeShannons: bigint;
	}): Promise<{
		paymentHash: string;
		status: FiberPaymentStatus;
		feeShannons: bigint;
		error?: string;
	}>;
	getPayment(paymentHash: string): Promise<{
		status: FiberPaymentStatus;
		feeShannons: bigint;
		error?: string;
	}>;
}

export function createFiberAdapter(o: {
	rpcUrl: string;
	timeoutMs?: number;
}): FiberAdapter {
	const client = new FiberRpcClient({
		url: o.rpcUrl,
		...(o.timeoutMs === undefined ? {} : { timeout: o.timeoutMs }),
	});

	return {
		async nodeInfo() {
			const info = await client.nodeInfo();
			return { pubkey: info.pubkey, version: info.version };
		},

		async channelTo(peerPubkey) {
			const listed = await client.listChannels({ pubkey: asHex(peerPubkey) });
			const channel = listed.channels.find((item) =>
				/CHANNEL_READY|ChannelReady/.test(String(item.state.state_name)),
			);
			if (!channel) {
				return {
					ready: false,
					channelId: null,
					localShannons: 0n,
					remoteShannons: 0n,
					fundingTxHash: null,
				};
			}
			return {
				ready: true,
				channelId: channel.channel_id,
				localShannons: fromHex(channel.local_balance),
				remoteShannons: fromHex(channel.remote_balance),
				fundingTxHash: fundingTxHash(channel.channel_outpoint),
			};
		},

		async sendKeysend(a) {
			try {
				const result = await client.sendPayment({
					target_pubkey: asHex(a.targetPubkey),
					amount: toHex(a.amountShannons),
					keysend: true,
					max_fee_amount: toHex(a.maxFeeShannons),
				});
				return paymentResult(
					result.status,
					result.payment_hash,
					result.fee,
					result.failed_error,
				);
			} catch (error) {
				const mapped = mapFiberError(error);
				throw new Error(mapped.message);
			}
		},

		async getPayment(paymentHash) {
			try {
				const result = await client.getPayment({
					payment_hash: asHex(paymentHash),
				});
				return {
					status: result.status,
					feeShannons: fromHex(result.fee),
					error: result.failed_error,
				};
			} catch (error) {
				const mapped = mapFiberError(error);
				throw new Error(mapped.message);
			}
		},
	};
}

export type FiberErrorCode =
	| "node_unreachable"
	| "no_route"
	| "insufficient_balance"
	| "timeout"
	| "peer_offline"
	| "unknown";

export function mapFiberError(e: unknown): {
	code: FiberErrorCode;
	message: string;
	raw: string;
} {
	const message = e instanceof Error ? e.message : String(e);
	const raw =
		e instanceof FiberRpcError
			? JSON.stringify({
					name: e.name,
					code: e.code,
					message: e.message,
					data: e.data,
				})
			: e instanceof Error
				? JSON.stringify({ name: e.name, message: e.message })
				: JSON.stringify(String(e));
	const haystack = message.toLowerCase();
	let code: FiberErrorCode = "unknown";
	if (haystack.includes("timeout")) {
		code = "timeout";
	} else if (
		haystack.includes("fetch failed") ||
		haystack.includes("econnrefused")
	) {
		code = "node_unreachable";
	} else if (haystack.includes("route")) {
		code = "no_route";
	} else if (
		haystack.includes("balance") ||
		haystack.includes("insufficient")
	) {
		code = "insufficient_balance";
	} else if (haystack.includes("peer")) {
		code = "peer_offline";
	}
	console.error(JSON.stringify({ event: "fiber_error", code, message, raw }));
	return { code, message, raw };
}

function toHex(amount: bigint): `0x${string}` {
	return `0x${amount.toString(16)}`;
}

function asHex(value: string): `0x${string}` {
	return value.startsWith("0x") ? (value as `0x${string}`) : `0x${value}`;
}

function fromHex(hex: string): bigint {
	return BigInt(hex);
}

function paymentResult(
	status: FiberPaymentStatus,
	paymentHash: string,
	fee: string,
	error?: string,
): {
	paymentHash: string;
	status: FiberPaymentStatus;
	feeShannons: bigint;
	error?: string;
} {
	return {
		paymentHash,
		status,
		feeShannons: fromHex(fee),
		error,
	};
}

function fundingTxHash(outpoint: unknown): string | null {
	if (typeof outpoint === "string") {
		const hex = outpoint.startsWith("0x") ? outpoint.slice(2) : outpoint;
		if (hex.length < 64) {
			return null;
		}
		return `0x${hex.slice(0, 64)}`;
	}
	if (
		outpoint &&
		typeof outpoint === "object" &&
		"tx_hash" in outpoint &&
		typeof outpoint.tx_hash === "string"
	) {
		return outpoint.tx_hash;
	}
	return null;
}
