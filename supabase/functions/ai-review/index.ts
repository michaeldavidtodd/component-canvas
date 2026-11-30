/**
 * Stateless proxy from the app to OpenRouter.
 *
 * The OpenRouter key lives in Supabase secrets and never reaches the client.
 * `verify_jwt = true` in config.toml turns away calls that carry no project
 * token at all, but it only proves a token was signed by this project — and the
 * publishable anon key in the app bundle is such a token. So the function asks
 * GoTrue who the caller is before it spends anything, and only a signed-in user
 * reaches OpenRouter. It forwards the request with zero data retention enforced
 * and streams the response back unchanged.
 */
import { bearerToken, parseUserId, userEndpoint } from "../_shared/auth.ts";
import { buildChatRequest, validateReviewRequest } from "../_shared/aiReview.ts";
import { corsHeaders } from "../_shared/cors.ts";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Extra origins from ALLOWED_ORIGINS (comma-separated). These are added to the
 * defaults in `_shared/cors.ts` rather than replacing them, so a production web
 * origin can be added without breaking the desktop shell or local dev.
 */
const configuredOrigins = (): string[] => {
	const configured = Deno.env.get("ALLOWED_ORIGINS");
	if (!configured) return [];
	return configured
		.split(",")
		.map((origin) => origin.trim())
		.filter(Boolean);
};

const json = (body: unknown, status: number, origin: string | null): Response =>
	new Response(JSON.stringify(body), {
		status,
		headers: { ...corsHeaders(origin, configuredOrigins()), "Content-Type": "application/json" },
	});

/** The auth service this project can ask who a token belongs to. */
const authService = (): { url: string; apikey: string } | null => {
	// Supabase injects both into every function. The newer publishable keys arrive
	// under the second name.
	const baseUrl = Deno.env.get("SUPABASE_URL");
	const apikey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
	if (!baseUrl || !apikey) return null;
	return { url: userEndpoint(baseUrl), apikey };
};

/** The caller behind a request, or why there isn't one. */
type Caller = { kind: "user"; userId: string } | { kind: "refusal"; status: number; error: string };

/** The answer for every path that does not identify a signed-in user. */
const SIGN_IN_REQUIRED: Caller = { kind: "refusal", status: 401, error: "Sign in to ask the design-system advisor" };

/**
 * Who is behind the Authorization header.
 *
 * The token is not decoded here. GoTrue is the only thing that can say the
 * session still exists, and it keeps working when the project signs tokens with
 * a key this function cannot see.
 */
const caller = async (authorization: string | null): Promise<Caller> => {
	// Credentials first: a call without them is unauthorised whatever the health of
	// the deployment.
	const token = bearerToken(authorization);
	if (!token) return SIGN_IN_REQUIRED;

	const service = authService();
	if (!service) {
		return { kind: "refusal", status: 500, error: "The advisor function has no SUPABASE_URL or SUPABASE_ANON_KEY" };
	}

	let response: Response;
	try {
		response = await fetch(service.url, { headers: { apikey: service.apikey, Authorization: `Bearer ${token}` } });
	} catch {
		return { kind: "refusal", status: 502, error: "The auth service is unreachable" };
	}
	if (response.status === 401 || response.status === 403) return SIGN_IN_REQUIRED;
	if (!response.ok) return { kind: "refusal", status: 502, error: "The auth service could not answer" };

	const userId = parseUserId(await response.json().catch(() => null));
	if (!userId) return SIGN_IN_REQUIRED;
	return { kind: "user", userId };
};

Deno.serve(async (request) => {
	const origin = request.headers.get("origin");

	if (request.method === "OPTIONS") {
		return new Response(null, { status: 204, headers: corsHeaders(origin, configuredOrigins()) });
	}
	if (request.method !== "POST") {
		return json({ error: "Method not allowed" }, 405, origin);
	}

	try {
		// Identity first, so a caller without a session learns nothing else about the
		// deployment. `identified.userId` is whose budget this request is spent from.
		const identified = await caller(request.headers.get("authorization"));
		if (identified.kind === "refusal") {
			return json({ error: identified.error }, identified.status, origin);
		}

		const apiKey = Deno.env.get("OPENROUTER_API_KEY");
		if (!apiKey) {
			return json({ error: "OPENROUTER_API_KEY is not configured" }, 500, origin);
		}

		let body: unknown;
		try {
			body = await request.json();
		} catch {
			return json({ error: "Request body must be JSON" }, 400, origin);
		}

		const accepted = validateReviewRequest(body);
		if (accepted.kind === "refused") {
			return json({ error: accepted.error }, accepted.status, origin);
		}

		const chatRequest = buildChatRequest(accepted.request);

		let upstream: Response;
		try {
			upstream = await fetch(OPENROUTER_URL, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${apiKey}`,
					"Content-Type": "application/json",
					"X-Title": "Design System Planner",
				},
				body: JSON.stringify(chatRequest),
				// Propagate the client's disconnect so stopping the response also stops
				// generation, rather than paying for tokens nobody reads.
				signal: request.signal,
			});
		} catch (error) {
			return json({ error: "OpenRouter request failed", model: chatRequest.model, detail: String(error) }, 502, origin);
		}

		if (!upstream.ok) {
			// Include the model so the client can name it when ZDR-only routing leaves
			// no provider for that model.
			const detail = await upstream.text();
			return json({ error: "OpenRouter rejected the request", model: chatRequest.model, status: upstream.status, detail }, upstream.status, origin);
		}

		return new Response(upstream.body, {
			status: 200,
			headers: {
				...corsHeaders(origin, configuredOrigins()),
				"Content-Type": "text/event-stream",
				"Cache-Control": "no-cache",
				Connection: "keep-alive",
			},
		});
	} catch (error) {
		// An unhandled throw would otherwise leave the runtime's bare 500 without
		// CORS headers, which the browser reports as "Load failed" with no detail.
		return json({ error: "The advisor function failed", detail: String(error) }, 500, origin);
	}
});
