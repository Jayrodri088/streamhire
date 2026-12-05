export const SHANNONS_PER_CKB = 100_000_000n;

const CKB_AMOUNT = /^\d+(\.\d+)?$/;
const SHANNON_DECIMALS = 8;

export function parseCkb(
	input: string,
	maxDecimals = SHANNON_DECIMALS,
): bigint {
	const trimmed = input.trim();
	if (!CKB_AMOUNT.test(trimmed)) {
		throw new RangeError(`Invalid CKB amount: ${input}`);
	}
	const [whole, fraction = ""] = trimmed.split(".");
	if (fraction.length > maxDecimals) {
		throw new RangeError(
			`CKB amount has more than ${maxDecimals} decimal places`,
		);
	}
	const digits = `${whole}${fraction.padEnd(SHANNON_DECIMALS, "0")}`;
	return BigInt(digits);
}

export function formatCkb(shannons: bigint, decimals: 2 | 8 = 2): string {
	const negative = shannons < 0n;
	const absolute = negative ? -shannons : shannons;
	const scale = 10n ** BigInt(SHANNON_DECIMALS);
	const whole = absolute / scale;
	const fraction = (absolute % scale)
		.toString()
		.padStart(SHANNON_DECIMALS, "0")
		.slice(0, decimals);
	const grouped = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
	const rendered = `${grouped}.${fraction}`;
	return negative ? `-${rendered}` : rendered;
}

export function toHex(n: bigint): `0x${string}` {
	return `0x${n.toString(16)}`;
}

export function fromHex(h: string): bigint {
	return BigInt(h);
}
