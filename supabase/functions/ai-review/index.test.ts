/**
 * The ai-review function's input contract, exercised through the handler.
 *
 * `index.ts` registers its handler with `Deno.serve` at import, so the Deno
 * global is stubbed before the import and the handler is captured from there.
 * Neither upstream is reached: GoTrue and OpenRouter are both faked.
 */
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { MAX_CONTEXT_BYTES } from "../_shared/aiReview.ts";

type Handler = (request: Request) => Response | Promise<Response>;

const env: Record<string, string | undefined> = {};
let handler: Handler;

beforeAll(async () => {
	vi.stubGlobal("Deno", {
		env: { get: (key: string) => env[key] },
		serve: (registered: Handler) => {
			handler = registered;
		},
	});
	await import("./index.ts");
});

beforeEach(() => {
	// What the Edge Runtime injects into every function.
	env.SUPABASE_URL = "https://ref.supabase.co";
	env.SUPABASE_ANON_KEY = "anon";
	env.SUPABASE_SERVICE_ROLE_KEY = "service";
});

afterEach(() => {
	vi.restoreAllMocks();
	for (const key of Object.keys(env)) delete env[key];
});

const review = {
	messages: [{ role: "user", content: "Which token is unused?" }],
	document: { nodes: [], edges: [] },
	findings: [],
};

const post = (body: unknown, options: { authorization?: string; origin?: string } = {}) =>
	new Request("https://ref.supabase.co/functions/v1/ai-review", {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
			...(options.authorization ? { Authorization: options.authorization } : {}),
			...(options.origin ? { Origin: options.origin } : {}),
		},
		body: JSON.stringify(body),
	});

/** Stand in for GoTrue, which names the user behind a session token. */
const gotrue = (status: number, body: unknown = {}) =>
	vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status }));

describe("ai-review handler", () => {
	it("answers 401 to a call with no session", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		const response = await handler(post(review, { origin: "http://localhost:8080" }));

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "Sign in to ask the design-system advisor" });
		// The web client has to be able to read the refusal.
		expect(response.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:8080");
		expect(fetchSpy).not.toHaveBeenCalled();
	});

	it("answers 401 when GoTrue can name no user behind the token", async () => {
		// The publishable anon key is a project token the gateway accepts.
		const fetchSpy = gotrue(401, { message: "invalid claim: missing sub claim" });
		const response = await handler(post(review, { authorization: "Bearer anon-key-shaped-token" }));

		expect(response.status).toBe(401);
		expect(fetchSpy).toHaveBeenCalledTimes(1);
		expect(fetchSpy.mock.calls[0][0]).toBe("https://ref.supabase.co/auth/v1/user");
	});

	it("refuses an anonymous session", async () => {
		gotrue(200, { id: "user-1", is_anonymous: true });
		const response = await handler(post(review, { authorization: "Bearer anonymous-session-token" }));

		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({ error: "Create an account to use the design-system advisor" });
	});

	it("stops a signed-in caller at the missing OpenRouter secret", async () => {
		gotrue(200, { id: "user-1" });
		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(500);
		expect(await response.json()).toEqual({ error: "OPENROUTER_API_KEY is not configured" });
	});

	it("refuses an oversized document from a signed-in caller", async () => {
		gotrue(200, { id: "user-1" });
		env.OPENROUTER_API_KEY = "sk-or-test";
		const oversized = { ...review, document: { label: "x".repeat(MAX_CONTEXT_BYTES) } };
		const response = await handler(post(oversized, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(413);
	});

	it("refuses a caller whose allowance is spent", async () => {
		env.OPENROUTER_API_KEY = "sk-or-test";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 20, allowed: false }]), { status: 200 }));
		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(429);
		expect(await response.json()).toEqual({ error: "You've used today's 20 advisor questions. They reset at midnight UTC." });
		// The charge is the last call made; OpenRouter was never reached.
		expect(fetchSpy).toHaveBeenCalledTimes(2);
		expect(String(fetchSpy.mock.calls[1][0])).toBe("https://ref.supabase.co/rest/v1/rpc/ai_advisor_charge_request");
	});

	it("forwards a charged request with the answer bounded", async () => {
		env.OPENROUTER_API_KEY = "sk-or-test";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 0.01, allowed: true }]), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response("ok", { status: 200 }));
		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(200);
		const charge = JSON.parse(String(fetchSpy.mock.calls[1][1].body));
		expect(charge.p_limit).toBe(20);
		expect(charge.p_model).toBe("particle-ai/particle-1:free");

		const forwarded = JSON.parse(String(fetchSpy.mock.calls[2][1].body));
		expect(forwarded.model).toBe("particle-ai/particle-1:free");
		expect(forwarded.max_completion_tokens).toBeGreaterThan(0);
		expect("provider" in forwarded).toBe(false);
		expect(forwarded.messages.map((message: { role: string }) => message.role)).toEqual(["system", "system", "user"]);
	});

	it("falls back to the second model when the first fails", async () => {
		env.OPENROUTER_API_KEY = "sk-or-test";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 1, allowed: true }]), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response("upstream down", { status: 503 }));
		fetchSpy.mockResolvedValueOnce(new Response("ok", { status: 200 }));

		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(200);
		const fallback = JSON.parse(String(fetchSpy.mock.calls[3][1].body));
		expect(fallback.model).toBe("nvidia/nemotron-3.5-lightning:free");
	});

	it("retries once when the shared tier is briefly full", async () => {
		env.OPENROUTER_API_KEY = "sk-or-test";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 1, allowed: true }]), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "0" } }));
		fetchSpy.mockResolvedValueOnce(new Response("ok", { status: 200 }));

		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(200);
		expect(fetchSpy).toHaveBeenCalledTimes(4);
	});

	it("tells the caller when the tier stays full after the retry", async () => {
		env.OPENROUTER_API_KEY = "sk-or-test";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 1, allowed: true }]), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "0" } }));
		fetchSpy.mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "30" } }));

		const response = await handler(post(review, { authorization: "Bearer session-token" }));
		const body = (await response.json()) as { error: string };

		expect(response.status).toBe(429);
		expect(response.headers.get("Retry-After")).toBe("30");
		expect(body.error).toContain("still full");
		expect(body.error).toContain("Check back");
	});

	it("tries the next key before giving up on a full minute", async () => {
		env.OPENROUTER_API_KEYS = "key-one,key-two";
		const fetchSpy = vi.spyOn(globalThis, "fetch");
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify({ id: "user-1" }), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response(JSON.stringify([{ used: 1, allowed: true }]), { status: 200 }));
		fetchSpy.mockResolvedValueOnce(new Response("busy", { status: 429, headers: { "retry-after": "30" } }));
		fetchSpy.mockResolvedValueOnce(new Response("ok", { status: 200 }));

		const response = await handler(post(review, { authorization: "Bearer session-token" }));

		expect(response.status).toBe(200);
		expect(fetchSpy).toHaveBeenCalledTimes(4);
		const second = fetchSpy.mock.calls[3][1] as RequestInit;
		expect((second.headers as Record<string, string>).Authorization).toBe("Bearer key-two");
	});
});
