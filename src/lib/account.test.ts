import { describe, expect, it } from "vitest";

import {
	MAX_NAME_LENGTH,
	MIN_PASSWORD_LENGTH,
	deleteFailureMessage,
	isDeletionConfirmed,
	normalizeAccountName,
	pendingEmailNotice,
	validateAccountName,
	validateEmailChange,
	validatePasswordChange,
} from "@/lib/account";

describe("account rules", () => {
	it("trims the name and accepts an empty one as unset", () => {
		expect(normalizeAccountName("  Ada Lovelace  ")).toBe("Ada Lovelace");
		expect(validateAccountName("  ")).toBeNull();
		expect(validateAccountName("Ada Lovelace")).toBeNull();
	});

	it("refuses a name longer than the field allows", () => {
		expect(validateAccountName("a".repeat(MAX_NAME_LENGTH))).toBeNull();
		expect(validateAccountName("a".repeat(MAX_NAME_LENGTH + 1))).toContain("at most");
	});

	it("refuses an empty, malformed, or unchanged email", () => {
		expect(validateEmailChange("   ", "ada@example.com")).toContain("Enter the email");
		expect(validateEmailChange("ada@example", "ada@example.com")).toContain("doesn't look like");
		expect(validateEmailChange(" ada@example.com", "ada@example.com")).toContain("already your email");
		expect(validateEmailChange(" ADA@Example.com ", "ada@example.com")).toContain("already your email");
		expect(validateEmailChange("ada.lovelace@example.com", "ada@example.com")).toBeNull();
	});

	it("asks for a long enough password that was typed the same twice", () => {
		expect(validatePasswordChange("a".repeat(MIN_PASSWORD_LENGTH - 1), "a".repeat(MIN_PASSWORD_LENGTH - 1))).toContain("at least");
		expect(validatePasswordChange("correct horse", "correct hors")).toBe("The two passwords don't match.");
		expect(validatePasswordChange("correct horse", "correct horse")).toBeNull();
	});

	it("counts a deletion only when the account's own email is typed", () => {
		expect(isDeletionConfirmed("", "ada@example.com")).toBe(false);
		expect(isDeletionConfirmed("ada@example", "ada@example.com")).toBe(false);
		expect(isDeletionConfirmed(" ADA@example.com ", "ada@example.com")).toBe(true);
		expect(isDeletionConfirmed("anything", "")).toBe(false);
	});

	it("names the address a confirmation link went to", () => {
		expect(pendingEmailNotice("new@example.com")).toContain("new@example.com");
		expect(pendingEmailNotice("new@example.com")).toContain("once you open it");
	});

	it("explains a delete that the server has not been given", () => {
		expect(deleteFailureMessage({ code: "PGRST202", message: "Could not find the function" })).toContain("migrations");
		expect(deleteFailureMessage({ code: "42501", message: "permission denied for function" })).toBe("permission denied for function");
	});
});
