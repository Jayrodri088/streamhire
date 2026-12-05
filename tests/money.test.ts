import { describe, expect, it } from "vitest";
import { formatCkb, fromHex, parseCkb, toHex } from "../src/shared/money.ts";

describe("parseCkb", () => {
	it("parses a whole CKB as shannons", () => {
		expect(parseCkb("1")).toBe(100000000n);
	});

	it("parses hundredths of a CKB", () => {
		expect(parseCkb("0.01")).toBe(1000000n);
	});

	it("rejects more than 8 decimal places", () => {
		expect(() => parseCkb("1.123456789")).toThrow(RangeError);
	});

	it("rejects signs and exponents", () => {
		expect(() => parseCkb("-1")).toThrow(RangeError);
		expect(() => parseCkb("1e3")).toThrow(RangeError);
	});
});

describe("formatCkb", () => {
	it("pads two decimal places", () => {
		expect(formatCkb(150000000n)).toBe("1.50");
	});

	it("groups thousands and keeps 8 decimal places", () => {
		expect(formatCkb(123456789012n, 8)).toBe("1,234.56789012");
	});
});

describe("hex", () => {
	it("round-trips a shannon amount", () => {
		const amount = 90099000000n;
		expect(fromHex(toHex(amount))).toBe(amount);
		expect(toHex(fromHex("0x14fa60e500"))).toBe("0x14fa60e500");
	});
});
