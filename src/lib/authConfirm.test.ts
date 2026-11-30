import { describe, expect, it } from "vitest";

import { parseConfirmRequest } from "@/lib/authConfirm";

describe("parseConfirmRequest", () => {
	it("reads the token hash and type a confirmation link carries", () => {
		expect(parseConfirmRequest("?token_hash=abc123&type=signup")).toEqual({
			tokenHash: "abc123",
			type: "signup",
		});
	});

	it("keeps a link readable when the app appends its own params", () => {
		expect(parseConfirmRequest("?mode=signup&token_hash=abc123&type=recovery")?.type).toBe("recovery");
	});

	it("ignores everything that is not a confirmation link", () => {
		expect(parseConfirmRequest("?mode=signup&email=designer%40example.com")).toBeNull();
		expect(parseConfirmRequest("?token_hash=abc123")).toBeNull();
		expect(parseConfirmRequest("?type=signup")).toBeNull();
	});

	it("ignores a type the page does not verify", () => {
		expect(parseConfirmRequest("?token_hash=abc123&type=email_change")).toBeNull();
	});
});
