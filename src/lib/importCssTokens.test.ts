import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import type { NormalizedCssToken } from "@/lib/cssTokenNormalize";
import { buildCssImport } from "@/lib/importCssTokens";
import { canAssignParent } from "@/lib/parentRules";

const cssToken = (name: string, value: string, overrides: Partial<NormalizedCssToken> = {}): NormalizedCssToken => ({
	name,
	raw: value,
	scope: ":root",
	// The parser reads `:root` as the default theme.
	theme: "light",
	sourceOrder: 0,
	status: "ready",
	reasons: [],
	tokenKind: "literal",
	tokenType: "color",
	tokenValue: value,
	tokenFormat: "hex",
	...overrides,
});

const aliasToken = (name: string, target: string, overrides: Partial<NormalizedCssToken> = {}): NormalizedCssToken =>
	cssToken(name, `var(--${target})`, { tokenKind: "alias", aliasOf: target, tokenValue: undefined, tokenFormat: undefined, ...overrides });

const dark = (token: NormalizedCssToken): NormalizedCssToken => ({ ...token, scope: ".dark", theme: "dark", sourceOrder: token.sourceOrder + 1 });

const labelOf = (nodes: { id: string; data: { label: string } }[], id: string | undefined): string | undefined => nodes.find((node) => node.id === id)?.data.label;

const themedFile = () => [cssToken("brand", "#3B82F6"), dark(cssToken("brand", "#60A5FA")), aliasToken("primary", "brand"), dark(aliasToken("primary", "brand"))];

describe("buildCssImport", () => {
	it("puts a literal and a semantic token in their group", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), aliasToken("primary", "brand")], nodes: [], edges: [] });

		const labelById = new Map(result.nodes.map((node) => [node.id, node.data.label]));
		const pairs = result.edges.map((edge) => `${labelById.get(edge.source)} -> ${labelById.get(edge.target)}`).sort();
		expect(pairs).toEqual(["CSS Import: tokens.css -> brand", "CSS Import: tokens.css -> primary"]);
	});

	it("keeps a variable with one value as a literal", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6")], nodes: [], edges: [] });
		const [brand] = result.nodes.filter((node) => node.data.componentType === "token");

		expect(brand.data.tokenKind).toBe("literal");
		expect(brand.data.tokenThemeLiterals).toBeUndefined();
	});

	it("makes one token out of a variable declared per theme", () => {
		// The whole point: --brand is one token with a value per theme, not `brand`
		// and `dark/brand`.
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), dark(cssToken("brand", "#60A5FA"))], nodes: [], edges: [] });
		const tokens = result.nodes.filter((node) => node.data.componentType === "token");
		const brand = tokens.find((node) => node.data.tokenKind === "semantic");
		const literals = tokens.filter((node) => node.data.tokenKind === "literal");

		expect(tokens).toHaveLength(3);
		expect(brand?.data.label).toBe("brand");
		expect(brand?.data.tokenThemeLiterals).toEqual({ light: literals.find((node) => node.data.tokenTheme === "light")?.id, dark: literals.find((node) => node.data.tokenTheme === "dark")?.id });
		expect(literals.map((node) => node.data.label).sort()).toEqual(["brand (Dark)", "brand (Light)"]);
	});

	it("resolves a reference in the theme it was declared in", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: themedFile(), nodes: [], edges: [] });
		const nodes = result.nodes;
		const primary = nodes.find((node) => node.data.label === "primary");

		const mapped = Object.entries(primary?.data.tokenThemeLiterals ?? {}).map(([themeId, id]) => `${themeId}: ${labelOf(nodes, id)}`);
		expect(mapped.sort()).toEqual(["dark: brand (Dark)", "light: brand (Light)"]);
	});

	it("maps a var() reference to the literal it resolves to", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), aliasToken("primary", "brand")], nodes: [], edges: [] });

		const brand = result.nodes.find((node) => node.data.label === "brand");
		const primary = result.nodes.find((node) => node.data.label === "primary");

		expect(primary?.data.tokenKind).toBe("semantic");
		expect(primary?.data.tokenThemeLiterals).toEqual({ light: brand?.id });
	});

	it("follows a var() chain to the literal at the end of it", () => {
		const result = buildCssImport({
			source: "tokens.css",
			tokens: [cssToken("brand", "#3B82F6"), aliasToken("primary", "brand"), aliasToken("accent", "primary")],
			nodes: [],
			edges: [],
		});

		const byLabel = new Map(result.nodes.map((node) => [node.data.label, node]));

		expect(byLabel.get("accent")?.data.tokenThemeLiterals).toEqual({ light: byLabel.get("brand")?.id });
	});

	it("leaves the default entry out when a theme resolves to the same literal", () => {
		// `--primary` is only declared in dark, and follows `--brand`'s default value,
		// so the alias needs a single mapping.
		const result = buildCssImport({ source: "tokens.css", tokens: [cssToken("brand", "#3B82F6"), dark(aliasToken("primary", "brand"))], nodes: [], edges: [] });
		const primary = result.nodes.find((node) => node.data.label === "primary");

		expect(primary?.data.tokenThemeLiterals).toEqual({ dark: result.nodes.find((node) => node.data.label === "brand")?.id });
	});

	it("creates a placeholder literal for a reference the file doesn't define", () => {
		const result = buildCssImport({ source: "tokens.css", tokens: [aliasToken("primary", "missing")], nodes: [], edges: [] });

		const placeholder = result.nodes.find((node) => node.data.label === "missing");
		const primary = result.nodes.find((node) => node.data.label === "primary");

		expect(placeholder?.data.tokenKind).toBe("literal");
		expect(primary?.data.tokenThemeLiterals).toEqual({ light: placeholder?.id });
		expect(result.warnings).toEqual(["--primary references --missing, which this CSS doesn't define."]);
	});

	it("updates the same nodes when the file is imported again", () => {
		const first = buildCssImport({ source: "tokens.css", tokens: themedFile(), nodes: [], edges: [] });
		const second = buildCssImport({ source: "tokens.css", tokens: themedFile(), nodes: first.nodes, edges: first.edges });
		const tokenIds = (nodes: typeof first.nodes) => nodes.filter((node) => node.data.componentType === "token").map((node) => node.id).sort();

		expect(tokenIds(second.nodes)).toEqual(tokenIds(first.nodes));
		expect(second.imported).toBe(0);
		expect(second.updated).toBe(4);
		expect(second.removed).toBe(0);
		expect(second.edges.filter((edge) => edge.source === second.groupId)).toHaveLength(4);
	});

	it("collapses a group imported before variables were consolidated", () => {
		// An older import produced one token per scope: brand and dark/brand, plus
		// one alias per scope. The variable now yields one alias with both values.
		const importedLiteral = (id: string, label: string, theme: "light" | "dark", value: string, tokenName: string): Node<ComponentNodeData> => ({
			id,
			type: "component",
			position: { x: 0, y: 0 },
			data: { label, componentType: "token", description: "", tokenKind: "literal", tokenType: "color", tokenValue: value, tokenFormat: "hex", tokenScope: theme === "dark" ? ".dark" : ":root", tokenTheme: theme, tokenSource: "tokens.css", tokenName },
		});
		const importedAlias = (id: string, label: string, tokenThemeLiterals: Record<string, string>): Node<ComponentNodeData> => ({
			id,
			type: "component",
			position: { x: 0, y: 0 },
			data: { label, componentType: "token", description: "", tokenKind: "semantic", tokenSegment: label, tokenThemeLiterals, tokenSource: "tokens.css", tokenName: "primary" },
		});
		const group: Node<ComponentNodeData> = { id: "group", type: "component", position: { x: 0, y: 0 }, data: { label: "CSS Import: tokens.css", componentType: "group", description: "", tokenSource: "tokens.css" } };
		const brandLight = importedLiteral("brand-light", "brand", "light", "#3B82F6", "brand");
		const brandDark = importedLiteral("brand-dark", "dark/brand", "dark", "#60A5FA", "brand");
		const primaryLight = importedAlias("primary-light", "primary", { light: "brand-light" });
		const primaryDark = importedAlias("primary-dark", "dark/primary", { dark: "brand-dark" });
		const legacyEdges = [group, brandLight, brandDark, primaryLight, primaryDark].slice(1).map((node) => ({ id: `group-${node.id}`, source: "group", target: node.id }));

		const result = buildCssImport({ source: "tokens.css", tokens: themedFile(), nodes: [group, brandLight, brandDark, primaryLight, primaryDark], edges: legacyEdges });
		const byId = new Map(result.nodes.map((node) => [node.id, node]));
		const primaries = result.nodes.filter((node) => node.data.tokenName === "primary");

		// The literals are the same values, so they keep their ids and get the new labels.
		expect(byId.get("brand-light")?.data.label).toBe("brand (Light)");
		expect(byId.get("brand-dark")?.data.label).toBe("brand (Dark)");
		// One alias remains, carrying both themes, and the stale copy is gone.
		expect(primaries).toHaveLength(1);
		expect(primaries[0].id).toBe("primary-light");
		expect(primaries[0].data.tokenThemeLiterals).toEqual({ light: "brand-light", dark: "brand-dark" });
		expect(result.nodes.some((node) => node.id === "primary-dark")).toBe(false);
		expect(result.edges.some((edge) => edge.target === "primary-dark")).toBe(false);
		expect(result.removed).toBe(1);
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
