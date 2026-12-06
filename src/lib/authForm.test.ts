import { describe, expect, it } from "vitest";

import { MIN_PASSWORD_LENGTH } from "@/lib/account";
import { PASSWORD_HINT, validateAuthEmail, validateChosenPassword, validateSignInPassword } from "@/lib/authForm";

describe("auth form rules", () => {
	it("refuses an empty or malformed email and accepts a well-shaped one", () => {
		expect(validateAuthEmail("   ")).toContain("Enter your email");
		expect(validateAuthEmail("ada@example")).toContain("doesn't look like");
		expect(validateAuthEmail(" ada@example.com ")).toBeNull();
		expect(validateAuthEmail("ada.lovelace+tag@example.com")).toBeNull();
	});

	it("guides toward the password floor and refuses a shorter one", () => {
		expect(PASSWORD_HINT).toContain("at least");
		expect(validateChosenPassword("")).toContain("Enter a password");
		expect(validateChosenPassword("a".repeat(MIN_PASSWORD_LENGTH - 1))).toBe(PASSWORD_HINT);
		expect(validateChosenPassword("a".repeat(MIN_PASSWORD_LENGTH))).toBeNull();
	});

	it("asks only that a password was typed at sign-in", () => {
		expect(validateSignInPassword("")).toContain("Enter your password");
		expect(validateSignInPassword("short")).toBeNull();
	});
});
