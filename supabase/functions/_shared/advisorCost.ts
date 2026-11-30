/**
 * What the advisor costs, and what one account may spend on it.
 *
 * The model is fixed, so the price is a constant rather than a lookup. Values
 * mirror OpenRouter's published price for the model; refresh them from
 * `https://openrouter.ai/api/v1/models` when they change.
 *
 * Kept free of Deno and browser globals so the arithmetic can be unit-tested.
 */
import { SYSTEM_PROMPT, type ReviewRequest } from "./aiReview.ts";

/** USD per million tokens, from the OpenRouter model catalog. */
export const ADVISOR_PRICE = { input: 0.3, output: 1.2 } as const;

/** What one account may spend on the advisor, in USD. */
export const ADVISOR_BUDGET_USD = 1;

/**
 * Roughly how many tokens a request will be billed for on the way in.
 *
 * Four characters per token is the usual estimate for English prose and JSON
 * keys alike; it only has to be close, because the charge it feeds is already a
 * ceiling (see `requestCostUsd`).
 */
export const estimatePromptTokens = (request: ReviewRequest): number => {
	const context = JSON.stringify(request.document) ?? "";
	const findings = JSON.stringify(request.findings) ?? "";
	const turns = request.messages.map((message) => message.content).join("\n");
	return Math.ceil((SYSTEM_PROMPT.length + context.length + findings.length + turns.length) / 4);
};

/** USD for a number of prompt and completion tokens. */
export const tokenCostUsd = (promptTokens: number, completionTokens: number): number =>
	Math.round(((promptTokens * ADVISOR_PRICE.input + completionTokens * ADVISOR_PRICE.output) / 1_000_000) * 1e6) / 1e6;

/**
 * What one request is charged before it runs.
 *
 * The estimate plus the whole completion allowance is charged up front, never
 * the actual usage: the proxy streams and never sees the provider's token count,
 * and charging after the fact would let a caller stop every response just short
 * of completion and spend for free. The ceiling is therefore the worst case for
 * the request, which is a few cents at this model's price.
 */
export const requestCostUsd = (request: ReviewRequest, maxCompletionTokens: number): number =>
	tokenCostUsd(estimatePromptTokens(request), maxCompletionTokens);
