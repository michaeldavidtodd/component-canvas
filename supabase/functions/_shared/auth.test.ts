import { describe, expect, it } from "vitest";

import { bearerToken, parseUserId, userEndpoint } from "./auth";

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

describe("parseUserId", () => {
	it("reads the id from a user payload", () => {
		expect(parseUserId({ id: "8f1c", email: "designer@example.com" })).toBe("8f1c");
	});

	it("returns null for anything that is not a user", () => {
		expect(parseUserId(null)).toBeNull();
		expect(parseUserId({})).toBeNull();
		expect(parseUserId({ id: "" })).toBeNull();
		expect(parseUserId({ id: 7 })).toBeNull();
		expect(parseUserId("8f1c")).toBeNull();
	});
});
