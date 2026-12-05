import { createFiberAdapter } from "../src/server/fiber.ts";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function parseShannons(argv: string[]): bigint {
	const index = argv.indexOf("--shannons");
	const raw = index === -1 ? "1000000" : argv[index + 1];
	if (raw === undefined || !/^[1-9]\d*$/.test(raw)) {
		throw new Error("--shannons must be a positive integer");
	}
	return BigInt(raw);
}

function requiredEnv(name: string): string {
	const value = process.env[name];
	if (!value) {
		throw new Error(`Missing ${name}`);
	}
	return value;
}

function parseFeeCap(raw: string): bigint {
	if (!/^[1-9]\d*$|^0$/.test(raw)) {
		throw new Error("MAX_FEE_SHANNONS must be a non-negative integer");
	}
	return BigInt(raw);
}

async function main(): Promise<void> {
	const amountShannons = parseShannons(process.argv.slice(2));
	const maxFeeShannons = parseFeeCap(requiredEnv("MAX_FEE_SHANNONS"));
	const payer = createFiberAdapter({ rpcUrl: requiredEnv("PAYER_RPC_URL") });
	const payee = createFiberAdapter({ rpcUrl: requiredEnv("PAYEE_RPC_URL") });
	const payerInfo = await payer.nodeInfo();
	const payeeInfo = await payee.nodeInfo();
	const before = await payer.channelTo(payeeInfo.pubkey);
	if (!before.ready) {
		throw new Error("No ready channel to the freelancer node");
	}

	const started = Date.now();
	const sent = await payer.sendKeysend({
		targetPubkey: payeeInfo.pubkey,
		amountShannons,
		maxFeeShannons,
	});
	let status = sent.status;
	let feeShannons = sent.feeShannons;
	let error = sent.error;
	while (
		status !== "Success" &&
		status !== "Failed" &&
		Date.now() - started < 60_000
	) {
		await sleep(1000);
		const payment = await payer.getPayment(sent.paymentHash);
		status = payment.status;
		feeShannons = payment.feeShannons;
		error = payment.error;
	}

	let after = before;
	for (let attempt = 0; attempt < 5; attempt += 1) {
		after = await payer.channelTo(payeeInfo.pubkey);
		if (
			before.localShannons - after.localShannons ===
			amountShannons + feeShannons
		) {
			break;
		}
		await sleep(1000);
	}

	const report = {
		fnnVersion: payerInfo.version,
		payeePubkey: payeeInfo.pubkey,
		amountShannons: amountShannons.toString(),
		paymentHash: sent.paymentHash,
		status,
		feeShannons: feeShannons.toString(),
		elapsedMs: Date.now() - started,
		localBefore: before.localShannons.toString(),
		localAfter: after.localShannons.toString(),
		error,
	};
	console.log(JSON.stringify(report));
	const settled =
		status === "Success" &&
		before.localShannons - after.localShannons === amountShannons + feeShannons;
	process.exit(settled ? 0 : 1);
}

main().catch((error: unknown) => {
	const message = error instanceof Error ? error.message : String(error);
	console.error(JSON.stringify({ event: "pay_once_failed", message }));
	process.exit(1);
});
