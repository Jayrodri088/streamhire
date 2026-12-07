export interface Config {
	payerRpcUrl: string;
	payeeRpcUrl: string;
	host: string;
	port: number;
	dbPath: string;
	maxFeeShannons: bigint;
	explorerTxUrl: string;
}

export function loadConfig(env: NodeJS.ProcessEnv): Config {
	return {
		payerRpcUrl: requiredUrl(env, "PAYER_RPC_URL"),
		payeeRpcUrl: requiredUrl(env, "PAYEE_RPC_URL"),
		host: env.HOST?.trim() || "127.0.0.1",
		port: requiredPort(env),
		dbPath: requiredText(env, "DB_PATH"),
		maxFeeShannons: requiredFee(env),
		explorerTxUrl: requiredUrl(env, "EXPLORER_TX_URL"),
	};
}

function requiredText(env: NodeJS.ProcessEnv, key: string): string {
	const value = env[key]?.trim();
	if (!value) {
		throw new Error(`Missing or invalid ${key}`);
	}
	return value;
}

function requiredUrl(env: NodeJS.ProcessEnv, key: string): string {
	const value = requiredText(env, key);
	let url: URL;
	try {
		url = new URL(value);
	} catch {
		throw new Error(`Missing or invalid ${key}`);
	}
	if (url.protocol !== "http:" && url.protocol !== "https:") {
		throw new Error(`Missing or invalid ${key}`);
	}
	return value;
}

function requiredPort(env: NodeJS.ProcessEnv): number {
	const raw = requiredText(env, "PORT");
	if (!/^\d+$/.test(raw)) {
		throw new Error("Missing or invalid PORT");
	}
	const port = Number(raw);
	if (port < 1 || port > 65535) {
		throw new Error("Missing or invalid PORT");
	}
	return port;
}

function requiredFee(env: NodeJS.ProcessEnv): bigint {
	const raw = requiredText(env, "MAX_FEE_SHANNONS");
	if (!/^\d+$/.test(raw)) {
		throw new Error("Missing or invalid MAX_FEE_SHANNONS");
	}
	return BigInt(raw);
}
