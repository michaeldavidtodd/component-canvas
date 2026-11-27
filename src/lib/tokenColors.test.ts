import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { buildTokenSwatchMap, buildTokenParentMap, resolveTokenColor, resolveTokenSwatch } from "@/lib/tokenColors";

const tokenNode = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", tokenKind: "literal", tokenType: "color", ...data },
});

const lookupOf = (...nodes: Node<ComponentNodeData>[]) => new Map(nodes.map((node) => [node.id, node]));

const literal = (id: string, value: string) => tokenNode(id, { label: id, tokenValue: value, tokenFormat: "hex" });
const alias = (id: string, data: Partial<ComponentNodeData> = {}) => tokenNode(id, { label: id, tokenKind: "alias", tokenAlias: id, ...data });

const edges: Edge[] = [
	{ id: "light", source: "brand-light", target: "brand" },
	{ id: "e-alias", source: "brand", target: "primary" },
];

const nodes = () => [literal("brand-light", "#3B82F6"), literal("brand-dark", "#60A5FA"), alias("brand", { tokenThemeLiterals: { dark: "brand-dark" } }), alias("primary")];

describe("resolveTokenColor", () => {
	it("follows the default theme through the graph", () => {
		const resolution = resolveTokenColor("primary", lookupOf(...nodes()), buildTokenParentMap(edges));

		expect(resolution).toEqual({ literalId: "brand-light", tokenType: "color", swatch: "#3B82F6" });
	});

	it("follows a theme's own literal when one is bound", () => {
		const resolution = resolveTokenColor("primary", lookupOf(...nodes()), buildTokenParentMap(edges), "dark");

		expect(resolution?.literalId).toBe("brand-dark");
		expect(resolution?.swatch).toBe("#60A5FA");
	});

	it("falls back to the graph for a theme with no binding", () => {
		const resolution = resolveTokenColor("primary", lookupOf(...nodes()), buildTokenParentMap(edges), "sepia");

		expect(resolution?.literalId).toBe("brand-light");
	});

	it("returns null when the theme's literal no longer exists", () => {
		const lookup = lookupOf(literal("brand-light", "#3B82F6"), alias("brand", { tokenThemeLiterals: { dark: "deleted" } }));

		expect(resolveTokenColor("brand", lookup, buildTokenParentMap([]), "dark")).toBeNull();
	});
});

describe("resolveTokenSwatch", () => {
	it("resolves a color per theme", () => {
		const nodeLookup = lookupOf(...nodes());
		const parents = buildTokenParentMap(edges);

		expect(resolveTokenSwatch("primary", nodeLookup, parents)).toBe("#3B82F6");
		expect(resolveTokenSwatch("primary", nodeLookup, parents, "dark")).toBe("#60A5FA");
	});

	it("ignores a token that doesn't resolve to a color", () => {
		const spacing = tokenNode("space", { tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(resolveTokenSwatch("space", lookupOf(spacing), buildTokenParentMap([]))).toBeNull();
	});
});

describe("buildTokenSwatchMap", () => {
	it("resolves every token for the theme it is asked for", () => {
		const all = nodes();

		expect(buildTokenSwatchMap(all, edges, "dark").get("primary")).toBe("#60A5FA");
		expect(buildTokenSwatchMap(all, edges).get("primary")).toBe("#3B82F6");
	});
});
