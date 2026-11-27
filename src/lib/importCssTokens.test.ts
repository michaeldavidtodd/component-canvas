import { describe, expect, it } from "vitest";

import type { NormalizedCssToken } from "@/lib/cssTokenNormalize";
import { buildCssImport } from "@/lib/importCssTokens";
import { canAssignParent } from "@/lib/parentRules";

const cssToken = (name: string, value: string, overrides: Partial<NormalizedCssToken> = {}): NormalizedCssToken => ({
	name,
	raw: value,
	scope: ":root",
	sourceOrder: 0,
	status: "ready",
	reasons: [],
	tokenKind: "literal",
	tokenType: "color",
	tokenValue: value,
	tokenFormat: "hex",
	...overrides,
});

const aliasToken = (name: string, target: string): NormalizedCssToken =>
	cssToken(name, `var(--${target})`, { tokenKind: "alias", aliasOf: target, tokenValue: undefined, tokenFormat: undefined });

describe("buildCssImport", () => {
	it("builds a literal inside its group and an alias that points at it", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), aliasToken("primary", "brand")], nodes: [], edges: [] });

		const labelById = new Map(result.nodes.map((node) => [node.id, node.data.label]));
		const pairs = result.edges.map((edge) => `${labelById.get(edge.source)} -> ${labelById.get(edge.target)}`).sort();
		expect(pairs).toEqual(["CSS Import: tokens.css -> brand", "brand -> primary"]);
	});

	it("creates only connections the parent rules allow", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), aliasToken("primary", "brand")], nodes: [], edges: [] });
		const nodeById = new Map(result.nodes.map((node) => [node.id, node]));

		for (const edge of result.edges) {
			const parent = nodeById.get(edge.source);
			const child = nodeById.get(edge.target);
			expect(parent && child).toBeTruthy();
			expect(canAssignParent(child!, parent!, []).allowed).toBe(true);
		}
	});
});
