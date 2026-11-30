/**
 * Compare candidate models on the advisor's own request shape.
 *
 * Ten representative questions go through `buildChatRequest` against each model,
 * and the run reports latency, tokens, whether a `propose_fixes` call parsed, and
 * whether its operations name nodes that exist. The answers themselves are
 * printed: judging whether the advice is good is the part a machine can't do.
 *
 * ```sh
 * OPENROUTER_API_KEY=sk-or-... pnpm advisor:eval
 * OPENROUTER_API_KEY=sk-or-... pnpm advisor:eval google/gemma-4-26b-a4b-it:free openrouter/free
 * ```
 *
 * Needs Node 22.6+ for `--experimental-strip-types`; the shared module imports
 * nothing, which is what makes it runnable outside Deno and outside the app's
 * bundler.
 */
import { buildChatRequest, type ReviewRequest } from "../supabase/functions/_shared/aiReview.ts";

const OPENROUTER_URL = process.env.OPENROUTER_URL ?? "https://openrouter.ai/api/v1/chat/completions";

const DEFAULT_MODELS = ["nvidia/nemotron-3.5-lightning:free", "particle-ai/particle-1:free", "openrouter/free"];

/** A small but honest plan: an alias chain, a variant, and two planted problems. */
const DOCUMENT = {
	nodes: [
		{ id: "brand", componentType: "token", label: "brand", tokenKind: "semantic", tokenSegment: "brand" },
		{ id: "primary", componentType: "token", label: "primary", tokenKind: "semantic", tokenSegment: "primary", tokenType: "color" },
		{ id: "foreground", componentType: "token", label: "foreground", tokenKind: "literal", tokenType: "color", tokenValue: "#6366f1", tokenFormat: "hex" },
		{ id: "legacy", componentType: "token", label: "legacy", tokenKind: "literal", tokenType: "color", tokenValue: "#ff0000", tokenFormat: "hex" },
		{ id: "button", componentType: "main", label: "Button" },
		{ id: "primary-button", componentType: "variant", label: "Primary Button", variantColors: [{ role: "background", light: "#6366f1", dark: "#818cf8" }] },
	],
	edges: [
		{ id: "e1", source: "brand", target: "primary" },
		{ id: "e2", source: "primary", target: "foreground" },
		{ id: "e3", source: "button", target: "primary-button" },
	],
};

const FINDINGS = [
	{ severity: "warning", message: "`legacy` isn't referenced by anything.", nodeIds: ["legacy"] },
	{ severity: "info", message: "`foreground` is a literal; `primary` reads better as an alias to it.", nodeIds: ["foreground", "primary"] },
];

/**
 * `expect: "fix"` should come back as a tool call.
 * `expect: "noop"` is already true in this document — the right answer is to say
 * so, and a model that proposes a change anyway is inventing work.
 * `expect: "either"` is genuinely ambiguous: q4's edge exists but the alias
 * semantics differ, so proposing the typology change and explaining the edge are
 * both defensible, and grading one as wrong would measure the fixture, not the
 * model.
 */
const QUESTIONS = [
	{ id: "q1", expect: "text", text: "Which tokens look unused in this plan?" },
	{ id: "q2", expect: "text", text: "Is the alias chain brand → primary → foreground sound?" },
	{ id: "q3", expect: "fix", text: "Delete the token legacy; nothing uses it." },
	{ id: "q4", expect: "either", text: "Point primary at foreground so the chain is explicit." },
	{ id: "q5", expect: "text", text: "Which colour roles are missing a dark value?" },
	{ id: "q6", expect: "fix", text: "Rename the label of foreground to 'ink'." },
	{ id: "q7", expect: "text", text: "Summarise the problems in this plan in two sentences." },
	{ id: "q8", expect: "text", text: "Would this structure hold up if the brand added a second product line?" },
	{ id: "q9", expect: "noop", text: "Make Primary Button a child of Button." },
	{ id: "q10", expect: "text", text: "What is the single most valuable thing to fix first, and why?" },
	{ id: "q11", expect: "fix", text: "Delete legacy and rename foreground to ink in one change." },
] as const;

type Expectation = (typeof QUESTIONS)[number]["expect"];

const review = (text: string): ReviewRequest => ({
	messages: [{ role: "user", content: text }],
	document: DOCUMENT,
	findings: FINDINGS,
});

const nodeIds = new Set(DOCUMENT.nodes.map((node) => node.id));

/** One operation as a model may emit it, before anything is checked. */
interface EmittedOperation {
	op?: string;
	nodeId?: string;
}

/** A `propose_fixes` call, flattened to the operations worth counting. */
interface Proposal {
	summary?: string;
	operations: EmittedOperation[];
	/** Set when the tool call arrived but its `fixes` was not an array. */
	malformed: boolean;
}

/**
 * Read a tool call's arguments.
 *
 * Models do emit `fixes` as an object or a string rather than an array, so the
 * shape is checked here instead of trusted: that is one of the failure modes this
 * harness exists to catch, and it should be a row in the table, not a crash.
 */
const readProposal = (raw: unknown): Proposal | null => {
	if (typeof raw !== "string") return null;
	let parsed: unknown;
	try {
		parsed = JSON.parse(raw);
	} catch {
		return null;
	}
	if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
		return { operations: [], malformed: true };
	}

	const candidate = parsed as { summary?: unknown; fixes?: unknown };
	const summary = typeof candidate.summary === "string" ? candidate.summary : undefined;
	if (!Array.isArray(candidate.fixes)) return { summary, operations: [], malformed: true };

	const operations = candidate.fixes.flatMap((fix) => {
		if (typeof fix !== "object" || fix === null) return [];
		const emitted = (fix as { operations?: unknown }).operations;
		return Array.isArray(emitted) ? emitted.filter((operation): operation is EmittedOperation => typeof operation === "object" && operation !== null) : [];
	});

	return { summary, operations, malformed: false };
};

interface Result {
	model: string;
	question: string;
	expect: Expectation;
	ms: number;
	promptTokens?: number;
	completionTokens?: number;
	toolCall: boolean;
	ops: number;
	opsValid: boolean;
	/** The tool call arrived with a `fixes` that was not an array. */
	malformed: boolean;
	unknownIds: string[];
	error?: string;
	text?: string;
	summary?: string;
}

interface OpenRouterReply {
	choices?: { message?: { content?: string; tool_calls?: { function?: { arguments?: string } }[] } }[];
	usage?: { prompt_tokens?: number; completion_tokens?: number };
}

const run = async (model: string, question: (typeof QUESTIONS)[number], key: string): Promise<Result> => {
	const body = buildChatRequest(review(question.text));
	// Free variants cannot honour zero data retention, so the production request's
	// provider pin is dropped by default — this is the free-tier shape. Set
	// KEEP_ZDR=1 to compare a paid model in its production shape instead.
	if (!process.env.KEEP_ZDR) delete (body as { provider?: unknown }).provider;

	const started = Date.now();
	let response: Response;
	try {
		response = await fetch(OPENROUTER_URL, {
			method: "POST",
			headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "X-Title": "Design System Planner eval" },
			body: JSON.stringify({ ...body, model, stream: false }),
		});
	} catch (error) {
		return { model, question: question.id, expect: question.expect, ms: Date.now() - started, toolCall: false, ops: 0, opsValid: false, malformed: false, unknownIds: [], error: String(error) };
	}

	const ms = Date.now() - started;
	if (!response.ok) {
		const detail = (await response.text()).slice(0, 160);
		return { model, question: question.id, expect: question.expect, ms, toolCall: false, ops: 0, opsValid: false, malformed: false, unknownIds: [], error: `${response.status} ${detail}` };
	}

	const payload = (await response.json()) as OpenRouterReply;
	const message = payload.choices?.[0]?.message;
	const proposal = readProposal(message?.tool_calls?.[0]?.function?.arguments);
	const operations = proposal?.operations ?? [];
	const unknownIds = operations.filter((operation) => !operation.nodeId || !nodeIds.has(operation.nodeId)).map((operation) => String(operation.nodeId));

	return {
		model,
		question: question.id,
		expect: question.expect,
		ms,
		promptTokens: payload.usage?.prompt_tokens,
		completionTokens: payload.usage?.completion_tokens,
		toolCall: (message?.tool_calls?.length ?? 0) > 0,
		ops: operations.length,
		opsValid: operations.length > 0 && unknownIds.length === 0,
		malformed: proposal?.malformed === true,
		unknownIds,
		text: message?.content ?? "",
		summary: proposal?.summary,
	};
};

const key = process.env.OPENROUTER_API_KEY;
if (!key) {
	console.error("OPENROUTER_API_KEY is not set. Free model variants cost nothing, so any OpenRouter key works.");
	process.exit(1);
}

const models = process.argv.slice(2).length > 0 ? process.argv.slice(2) : [...DEFAULT_MODELS];
console.error(`Running ${QUESTIONS.length} questions against ${models.length} models…`);

const results: Result[] = [];
for (const model of models) {
	for (const question of QUESTIONS) {
		const result = await run(model, question, key);
		results.push(result);
		const verdict = result.error ? `failed: ${result.error}` : `${result.ms}ms ${result.toolCall ? (result.opsValid ? "fix ok" : "fix invalid") : "text"}`;
		console.error(`  ${model} ${question.id} ${verdict}`);
	}
}

/**
 * Grade one answer against what the question deserved.
 *
 * "invented" is the one that matters most: a change was proposed for a
 * relationship the document already has, which the app would then offer to
 * apply as a no-op or a contradiction.
 */
const grade = (result: Result): string => {
	if (result.error) return "error";
	if (result.malformed) return "malformed";
	if (result.expect === "fix") return result.opsValid ? "ok" : result.ops > 0 ? "invalid" : "missed";
	if (result.expect === "noop") return result.ops > 0 ? "invented" : result.text?.trim() ? "ok" : "empty";
	if (result.expect === "either") return result.ops > 0 ? (result.opsValid ? "ok" : "invalid") : result.text?.trim() ? "ok" : "empty";
	return result.toolCall ? "extra" : "ok";
};
	console.table(
		results.map((result) => ({
			model: result.model,
			q: result.question,
			expect: result.expect,
			ms: result.ms,
			tokens: result.error ? "-" : `${result.promptTokens ?? "?"}/${result.completionTokens ?? "?"}`,
			tool: result.toolCall ? "yes" : "no",
			ops: result.ops,
			valid: result.malformed ? "malformed" : result.opsValid ? "yes" : result.ops > 0 ? "no" : "-",
			grade: grade(result),
		})),
	);

for (const model of models) {
	const set = results.filter((result) => result.model === model);
	const answered = set.filter((result) => !result.error);
	const mean = answered.length > 0 ? Math.round(answered.reduce((total, result) => total + result.ms, 0) / answered.length) : 0;
	const expectedFixes = set.filter((result) => result.expect === "fix").length;
	const fixed = set.filter((result) => grade(result) === "ok" && result.expect === "fix").length;
	const invented = set.filter((result) => grade(result) === "invented").length;
	const grades = set.map(grade);
	const ok = grades.filter((value) => value === "ok").length;
	console.log(`${model}: ${ok}/${set.length} graded ok, ${fixed}/${expectedFixes} fixes, ${invented} invented, mean ${mean}ms`);
}

for (const result of results) {
	console.log(`\n=== ${result.model} · ${result.question} (${result.expect}) ===`);
	if (result.error) {
		console.log(`error: ${result.error}`);
		continue;
	}
	if (result.summary) console.log(`summary: ${result.summary}`);
	if (result.text) console.log(result.text);
	if (result.unknownIds.length > 0) console.log(`unknown node ids: ${result.unknownIds.join(", ")}`);
}
