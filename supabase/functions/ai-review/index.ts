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
import { bearerToken, parseUser, userEndpoint } from "../_shared/auth.ts";
import { ADVISOR_REQUESTS_PER_DAY } from "../_shared/advisorBudget.ts";
import { ADVISOR_FALLBACK_MODEL, ADVISOR_MODEL, buildChatRequest, validateReviewRequest } from "../_shared/aiReview.ts";
import { corsHeaders } from "../_shared/cors.ts";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Every OpenRouter key we may spend, primary first.
 *
 * The free tier's 20 requests a minute is per account, so a second key from a
 * second account is the cheapest extra capacity there is. One key is the normal
 * case and needs no configuration beyond `OPENROUTER_API_KEY`.
 */
const advisorKeys = (): string[] => {
	const listed = Deno.env.get("OPENROUTER_API_KEYS") ?? Deno.env.get("OPENROUTER_API_KEY") ?? "";
	return listed
		.split(",")
		.map((key) => key.trim())
		.filter(Boolean);
};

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

const json = (body: unknown, status: number, origin: string | null, extra: Record<string, string> = {}): Response =>
	new Response(JSON.stringify(body), {
		status,
		headers: { ...corsHeaders(origin, configuredOrigins()), "Content-Type": "application/json", ...extra },
	});

/**
 * How long a request may be held open waiting for the shared tier to clear.
 *
 * The free tier allows 20 requests a minute for the whole product, so a burst
 * hits 429 and clears shortly after. Waiting is invisible to the caller — they
 * are already watching a spinner — but only worth doing while they plausibly
 * still are.
 */
const MAX_RETRY_WAIT_MS = 4_000;

/** How long the provider says to wait, from either header it may send. */
const retryAfterMs = (response: Response): number => {
	const header = response.headers.get("retry-after") ?? response.headers.get("x-ratelimit-reset");
	if (!header) return 1_000;
	const seconds = Number(header);
	if (Number.isFinite(seconds)) return Math.max(0, seconds * 1_000);
	const at = Date.parse(header);
	return Number.isNaN(at) ? 1_000 : Math.max(0, at - Date.now());
};

/** What a caller sees when the shared tier is full, and whether we already waited. */
const busyMessage = (waitMs: number, retried: boolean): string => {
	const seconds = Math.max(5, Math.ceil(waitMs / 1_000));
	const reset = seconds >= 60 ? "in a minute" : `in about ${seconds} seconds`;
	return retried
		? `The advisor is shared by everyone and its free capacity is still full. Check back ${reset}.`
		: `The advisor is shared by everyone and its free capacity is full right now. Check back ${reset}.`;
};

/** The project's base URL, which the service calls below start from. */
const projectUrl = (): string | null => Deno.env.get("SUPABASE_URL") ?? null;

/** The auth service this project can ask who a token belongs to. */
const authService = (): { url: string; apikey: string } | null => {
	// Supabase injects both into every function. The newer publishable keys arrive
	// under the second name.
	const baseUrl = projectUrl();
	const apikey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
	if (!baseUrl || !apikey) return null;
	return { url: userEndpoint(baseUrl), apikey };
};

/** The caller behind a request, or why there isn't one. */
type Caller = { kind: "user"; userId: string } | { kind: "refusal"; status: number; error: string };

/** The answer for every path that does not identify a signed-in user. */
const SIGN_IN_REQUIRED: Caller = { kind: "refusal", status: 401, error: "Sign in to ask the design-system advisor" };

/** What the budget check said about a request. */
type Charge = { kind: "charged" } | { kind: "refusal"; status: number; error: string };

/** What a caller sees when the day's questions are gone. */
const BUDGET_SPENT = `You've used today's ${ADVISOR_REQUESTS_PER_DAY} advisor questions. They reset at midnight UTC.`;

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

	const user = parseUser(await response.json().catch(() => null));
	if (!user) return SIGN_IN_REQUIRED;
	// Supabase can mint an anonymous session from the publishable key alone, and
	// `enable_anonymous_sign_ins` is on for this project. Such a session would
	// otherwise be one more $1 allowance per identity: no email, nothing to
	// confirm. Confirmation itself is enforced at sign-in, so any real session here
	// already has a confirmed address.
	if (user.anonymous) {
		return { kind: "refusal", status: 403, error: "Create an account to use the design-system advisor" };
	}
	return { kind: "user", userId: user.id };
};

/**
 * Charge one question against the caller's daily allowance.
 *
 * Counting requests rather than money is the point of the free tier: the key holds
 * no balance, so what one account can take is a share of the day's free requests.
 * A refused charge records nothing.
 */
const chargeAdvisor = async (userId: string): Promise<Charge> => {
	const baseUrl = projectUrl();
	const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
	if (!baseUrl || !serviceKey) {
		return { kind: "refusal", status: 500, error: "The advisor function has no SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY" };
	}

	const charge = { p_user: userId, p_model: ADVISOR_MODEL, p_limit: ADVISOR_REQUESTS_PER_DAY };

	let response: Response;
	try {
		response = await fetch(`${baseUrl.replace(/\/+$/, "")}/rest/v1/rpc/ai_advisor_charge_request`, {
			method: "POST",
			headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
			body: JSON.stringify(charge),
		});
	} catch {
		return { kind: "refusal", status: 502, error: "The usage service is unreachable" };
	}
	if (!response.ok) return { kind: "refusal", status: 502, error: "The usage service could not answer" };

	const rows = (await response.json().catch(() => null)) as { allowed?: unknown }[] | null;
	if (!Array.isArray(rows) || rows.length === 0) {
		return { kind: "refusal", status: 502, error: "The usage service could not answer" };
	}
	// A refused charge records nothing, so a request that never ran costs nothing.
	if (rows[0].allowed !== true) return { kind: "refusal", status: 429, error: BUDGET_SPENT };
	return { kind: "charged" };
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

		const keys = advisorKeys();
		if (keys.length === 0) {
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

		// Charge before spending. The caller's allowance is the only thing standing
		// between a script and the shared OpenRouter key.
		const charged = await chargeAdvisor(identified.userId);
		if (charged.kind === "refusal") {
			return json({ error: charged.error }, charged.status, origin);
		}

		const chatRequest = buildChatRequest(accepted.request);

		/** One attempt against a named model, on the same abort signal. */
		const ask = (model: string, key: string) =>
			fetch(OPENROUTER_URL, {
				method: "POST",
				headers: {
					Authorization: `Bearer ${key}`,
					"Content-Type": "application/json",
					"X-Title": "Design System Planner",
				},
				body: JSON.stringify({ ...chatRequest, model }),
				// Propagate the client's disconnect so stopping the response also stops
				// generation, rather than paying for tokens nobody reads.
				signal: request.signal,
			});

		let upstream: Response;
		let retriedOn429 = false;
		try {
			upstream = await ask(chatRequest.model, keys[0]);
			// A free provider failing is routine, so one fallback model gets a try
			// before the caller is told the advisor is down.
			if (upstream.status >= 500) {
				console.error("advisor primary failed, falling back", upstream.status);
				upstream = await ask(ADVISOR_FALLBACK_MODEL, keys[0]);
			}
			// A minute's capacity is per account, so another key may serve what this one
			// cannot.
			for (const key of keys.slice(1)) {
				if (upstream.status !== 429) break;
				upstream = await ask(chatRequest.model, key);
			}
			// Then wait it out once, if the wait is short — the caller is looking at a
			// spinner either way.
			if (upstream.status === 429) {
				const wait = retryAfterMs(upstream);
				if (wait <= MAX_RETRY_WAIT_MS) {
					await new Promise((resolve) => setTimeout(resolve, Math.max(wait, 300)));
					upstream = await ask(chatRequest.model, keys[0]);
					retriedOn429 = true;
				}
			}
		} catch (error) {
			// The caller gets nothing about our account; the log keeps the detail.
			console.error("advisor upstream unreachable", error);
			try {
				upstream = await ask(ADVISOR_FALLBACK_MODEL, keys[0]);
			} catch (fallbackError) {
				console.error("advisor fallback unreachable", fallbackError);
				return json({ error: "The advisor is unavailable. Try again." }, 502, origin);
			}
		}

		if (!upstream.ok) {
			const detail = await upstream.text();
			console.error("advisor upstream rejected the request", upstream.status, detail);
			// A full free tier is a fact the caller can act on by checking back.
			if (upstream.status === 429) {
				const wait = retryAfterMs(upstream);
				return json({ error: busyMessage(wait, retriedOn429) }, 429, origin, { "Retry-After": String(Math.max(5, Math.ceil(wait / 1_000))) });
			}
			return json({ error: "The advisor provider rejected the request. Try again." }, 502, origin);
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
		console.error("advisor function failed", error);
		return json({ error: "The advisor is unavailable. Try again." }, 500, origin);
	}
});
