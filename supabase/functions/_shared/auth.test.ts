import { describe, expect, it } from "vitest";

import { bearerToken, parseUser, userEndpoint } from "./auth";

describe("bearerToken", () => {
	it("reads the token out of a bearer header", () => {
		expect(bearerToken("Bearer abc.def.ghi")).toBe("abc.def.ghi");
	});

	it("accepts any scheme casing and surrounding space", () => {
		expect(bearerToken("  bearer abc  ")).toBe("abc");
	});

	it("returns null when there is no bearer token", () => {
		expect(bearerToken(null)).toBeNull();
		expect(bearerToken("")).toBeNull();
		expect(bearerToken("Basic abc")).toBeNull();
		expect(bearerToken("Bearer")).toBeNull();
		expect(bearerToken("Bearer a b")).toBeNull();
	});
});

describe("userEndpoint", () => {
	it("joins the project URL to the GoTrue user path", () => {
		expect(userEndpoint("https://ref.supabase.co")).toBe("https://ref.supabase.co/auth/v1/user");
	});

	it("tolerates a trailing slash on the project URL", () => {
		expect(userEndpoint("https://ref.supabase.co/")).toBe("https://ref.supabase.co/auth/v1/user");
	});
});

describe("parseUser", () => {
	it("reads the id of an account", () => {
		expect(parseUser({ id: "8f1c", email: "designer@example.com" })).toEqual({ id: "8f1c", anonymous: false });
	});

	it("marks an anonymous session", () => {
		// Minted from the publishable key alone, with no email to confirm.
		expect(parseUser({ id: "8f1c", is_anonymous: true })).toEqual({ id: "8f1c", anonymous: true });
	});

	it("returns null for anything that is not a user", () => {
		expect(parseUser(null)).toBeNull();
		expect(parseUser({})).toBeNull();
		expect(parseUser({ id: "" })).toBeNull();
		expect(parseUser({ id: 7 })).toBeNull();
		expect(parseUser("8f1c")).toBeNull();
	});
});
