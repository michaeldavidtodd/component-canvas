/**
 * Request shaping and validation for the AI review, kept free of Deno and
 * browser globals so it can be unit-tested and typechecked outside the edge
 * runtime.
 *
 * This module deliberately imports nothing: the edge function bundles it for
 * Deno, where the app's `@/` path aliases do not resolve.
 */

/**
 * Models offered in the picker. Verified against the OpenRouter catalog to
 * support tool calling and structured outputs. Model ids churn, so this list is
 * a starting point rather than a contract.
 */
export const RECOMMENDED_MODELS = [
	"anthropic/claude-sonnet-4.5",
	"openai/gpt-5.2",
	"google/gemini-3.1-pro-preview",
	"deepseek/deepseek-v4.1-flash-1017",
] as const;

/** Used when the caller does not name a model. */
export const DEFAULT_MODEL = "deepseek/deepseek-v4.1-flash-1017";

/**
 * The operation kinds the agent may propose. Kept in sync with the `Operation`
 * union in `src/lib/documentOperations.ts`; the matching test fails if they drift.
 */
export const PROPOSED_OPERATION_KINDS = ["deleteNode", "updateNode", "setParents"] as const;

export type ChatRole = "system" | "user" | "assistant";

/**
 * The roles a caller may speak. `system` is the advisor's, never the caller's:
 * accepting it would let anyone replace the prompt the proxy is paying for.
 */
export type ClientRole = "user" | "assistant";

export interface ChatMessage {
	role: ChatRole;
	content: string;
}

export interface ClientMessage {
	role: ClientRole;
	content: string;
}

/** A tool definition in the OpenAI-compatible shape. */
export interface ToolDefinition {
	type: "function";
	function: {
		name: string;
		description: string;
		parameters: Record<string, unknown>;
	};
}

/** The body the client posts to the edge function. */
export interface ReviewRequest {
	/** Optional model override; falls back to `DEFAULT_MODEL`. */
	model?: string;
	/** The conversation so far, without the system or document context. */
	messages: ClientMessage[];
	/** The whitelisted document projection. */
	document: unknown;
	/** The deterministic audit findings computed client-side. */
	findings: unknown;
}

/** The body sent to OpenRouter's chat completions endpoint. */
export interface OpenRouterRequest {
	model: string;
	messages: ChatMessage[];
	tools: ToolDefinition[];
	stream: true;
	provider: { zdr: true };
	/** A ceiling on the answer, so one request cannot stream an open-ended bill. */
	max_completion_tokens: number;
}

/**
 * Caps on what the proxy will forward.
 *
 * These bound a single request rather than ration a person. The ceiling is sized
 * against the largest document the app ships by default: the starter plan plus
 * the whole Tailwind palette is 294 nodes and projects to about 112 kB, so a
 * real document has room to roughly double before it is refused, and a token
 * bomb stops at a quarter of a megabyte. Per-user budgets are the function's
 * job, not this one's.
 */
export const MAX_MESSAGES = 40;
export const MAX_MESSAGE_CHARS = 8_000;
export const MAX_CONVERSATION_CHARS = 64_000;
export const MAX_CONTEXT_BYTES = 256 * 1024;

/**
 * Above what an answer plus one `propose_fixes` call needs, so a normal reply is
 * never cut short, and low enough that a single request cannot stream a large
 * bill.
 */
export const MAX_COMPLETION_TOKENS = 1500;

export const SYSTEM_PROMPT = `You are a design-system advisor embedded in a visual design-system planner. The user is mapping components, variants, and design tokens.

You receive the current document and a list of deterministic audit findings computed from it. Those findings are facts. Do not invent additional problems and do not recount them. Your job is to interpret them and answer questions.

When the user asks a question, answer in plain text. Be specific and brief, and name tokens and components by their labels.

When the user asks for a change, call the propose_fixes tool with concrete operations. Do not describe a change in prose when you could propose it. Keep each fix a minimal, reviewable unit.

Operations available:
- deleteNode: remove a node and its edges
- updateNode: change fields on a node
- setParents: replace a node's parents

Rules:
- Only propose operations the document supports. Reference node ids that exist.
- Never propose a change that contradicts the audit findings without saying why.
- If the request is ambiguous, ask a clarifying question in text instead of proposing fixes.`;

/**
 * The single tool the agent may call. Its parameter schema mirrors the
 * `Operation` union so the model can only express changes the app can apply.
 */
export const PROPOSE_FIXES_TOOL: ToolDefinition = {
	type: "function",
	function: {
		name: "propose_fixes",
		description:
			"Propose concrete changes to the design system. Call this instead of describing changes in prose when the user asks for an edit.",
		parameters: {
			type: "object",
			properties: {
				summary: {
					type: "string",
					description: "One or two sentences describing what the fixes achieve.",
				},
				fixes: {
					type: "array",
					description: "Minimal, independently reviewable changes.",
					items: {
						type: "object",
						properties: {
							description: { type: "string", description: "What this fix changes and why." },
							nodeIds: {
								type: "array",
								items: { type: "string" },
								description: "Every node the fix touches.",
							},
							operations: {
								type: "array",
								items: {
									oneOf: [
										{
											type: "object",
											properties: {
												op: { const: "deleteNode" },
												nodeId: { type: "string" },
											},
											required: ["op", "nodeId"],
										},
										{
											type: "object",
											properties: {
												op: { const: "updateNode" },
												nodeId: { type: "string" },
												data: {
													type: "object",
													description: "Fields to change on the node, e.g. label or tokenValue.",
												},
											},
											required: ["op", "nodeId", "data"],
										},
										{
											type: "object",
											properties: {
												op: { const: "setParents" },
												nodeId: { type: "string" },
												parentIds: { type: "array", items: { type: "string" } },
											},
											required: ["op", "nodeId", "parentIds"],
										},
									],
								},
							},
						},
						required: ["description", "operations"],
					},
				},
			},
			required: ["summary", "fixes"],
		},
	},
};

/**
 * Assemble the OpenRouter request.
 *
 * The document and findings are injected as a second system message so the
 * user's own turns stay clean. Zero data retention is always requested: the
 * document is the user's design system, and the product decision was to send it
 * only to providers that do not retain it.
 */
export const buildChatRequest = (request: ReviewRequest): OpenRouterRequest => ({
	model: request.model?.trim() || DEFAULT_MODEL,
	messages: [
		{ role: "system", content: SYSTEM_PROMPT },
		{
			role: "system",
			content: `Current document:\n${JSON.stringify(request.document)}\n\nDeterministic audit findings:\n${JSON.stringify(request.findings)}`,
		},
		...request.messages,
	],
	tools: [PROPOSE_FIXES_TOOL],
	stream: true,
	provider: { zdr: true },
	max_completion_tokens: MAX_COMPLETION_TOKENS,
});

/**
 * What the proxy read out of a body.
 *
 * The discriminant is a string rather than a boolean because this project
 * typechecks without `strictNullChecks`, where `true` and `false` widen to
 * `boolean` and stop narrowing anything.
 */
export type ValidationResult = ValidationSuccess | ValidationFailure;

export interface ValidationSuccess {
	kind: "accepted";
	request: ReviewRequest;
}

/** Why a request was refused, and the status the function should answer with. */
export interface ValidationFailure {
	kind: "refused";
	status: 400 | 413;
	error: string;
}

const refusal = (status: 400 | 413, error: string): ValidationFailure => ({ kind: "refused", status, error });

/** Serialized size of a value, so a body is charged for what it actually sends. */
const jsonBytes = (value: unknown): number => {
	const serialized = JSON.stringify(value);
	return serialized === undefined ? 0 : new TextEncoder().encode(serialized).length;
};

/**
 * Read a posted body into a request the proxy is willing to pay for.
 *
 * This is the function's whole input contract. Everything a caller can inflate —
 * turn count, turn length, document size — is measured here, and only the two
 * roles a client may speak are accepted. A body that fails leaves nothing to
 * forward, so the function answers with `status` and `error` as they are.
 */
export const validateReviewRequest = (body: unknown): ValidationResult => {
	if (typeof body !== "object" || body === null || Array.isArray(body)) {
		return refusal(400, "Request body must be a JSON object");
	}

	const candidate = body as { model?: unknown; messages?: unknown; document?: unknown; findings?: unknown };
	if (!Array.isArray(candidate.messages) || candidate.messages.length === 0) {
		return refusal(400, "messages must be a non-empty array");
	}
	if (candidate.messages.length > MAX_MESSAGES) {
		return refusal(400, `messages must hold at most ${MAX_MESSAGES} turns`);
	}

	const messages: ClientMessage[] = [];
	let conversationChars = 0;
	for (const raw of candidate.messages) {
		if (typeof raw !== "object" || raw === null) {
			return refusal(400, "Every message needs a role and content");
		}
		const { role, content } = raw as { role?: unknown; content?: unknown };
		if (role !== "user" && role !== "assistant") {
			return refusal(400, "Messages may only carry user and assistant roles");
		}
		if (typeof content !== "string") {
			return refusal(400, "Every message needs a role and content");
		}
		if (content.length > MAX_MESSAGE_CHARS) {
			return refusal(400, `A message must be at most ${MAX_MESSAGE_CHARS} characters`);
		}
		conversationChars += content.length;
		messages.push({ role, content });
	}
	if (conversationChars > MAX_CONVERSATION_CHARS) {
		return refusal(400, `The conversation must be at most ${MAX_CONVERSATION_CHARS} characters`);
	}

	if (jsonBytes(candidate.document) + jsonBytes(candidate.findings) > MAX_CONTEXT_BYTES) {
		return refusal(413, `The document and findings must serialise to at most ${MAX_CONTEXT_BYTES} bytes`);
	}

	return {
		kind: "accepted",
		request: {
			// A non-string model is ignored rather than rejected: it can only carry a
			// preference, so the default model is the safe reading.
			model: typeof candidate.model === "string" ? candidate.model : undefined,
			messages,
			document: candidate.document,
			findings: candidate.findings,
		},
	};
};
