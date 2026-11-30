import { describe, expect, it } from "vitest";

import { ADVISOR_BUDGET_USD, ADVISOR_PRICE, estimatePromptTokens, requestCostUsd, tokenCostUsd } from "./advisorCost";

const request = (content = "Which token is unused?") => ({
	messages: [{ role: "user" as const, content }],
	document: { nodes: [{ id: "token-1", label: "Brand" }], edges: [] },
	findings: [],
});

describe("tokenCostUsd", () => {
	it("prices prompt and completion tokens at the model's rate", () => {
		expect(tokenCostUsd(1_000_000, 0)).toBe(ADVISOR_PRICE.input);
		expect(tokenCostUsd(0, 1_000_000)).toBe(ADVISOR_PRICE.output);
	});

	it("rounds to a millionth of a dollar", () => {
		// 1234 input and 567 output tokens: 0.0003702 + 0.0006804, rounded.
		expect(tokenCostUsd(1234, 567)).toBe(0.001051);
	});
});

describe("estimatePromptTokens", () => {
	it("grows with the conversation and the document", () => {
		const small = estimatePromptTokens(request("hi"));
		const larger = estimatePromptTokens({ ...request(), document: { nodes: Array.from({ length: 20 }, (_, index) => ({ id: `node-${index}`, label: `Label ${index}` })), edges: [] } });
		expect(small).toBeGreaterThan(0);
		expect(larger).toBeGreaterThan(small);
	});
});

describe("requestCostUsd", () => {
	it("charges the input estimate plus the whole completion allowance", () => {
		const cost = requestCostUsd(request(), 1500);
		expect(cost).toBeCloseTo(tokenCostUsd(estimatePromptTokens(request()), 1500), 6);
	});

	it("keeps a default project's request far below the budget", () => {
		// A few pence at most: the budget is spent over many messages, not one.
		expect(requestCostUsd(request(), 1500)).toBeLessThan(ADVISOR_BUDGET_USD / 10);
	});
});
