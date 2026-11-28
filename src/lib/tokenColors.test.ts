import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { buildTokenSwatchMap, resolveTokenColor, resolveTokenSwatch } from "@/lib/tokenColors";

const tokenNode = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", tokenKind: "literal", tokenType: "color", ...data },
});

const lookupOf = (...nodes: Node<ComponentNodeData>[]) => new Map(nodes.map((node) => [node.id, node]));

const literal = (id: string, value: string) => tokenNode(id, { label: id, tokenValue: value, tokenFormat: "hex" });
const swatch = (id: string, row: string, column: string) => tokenNode(id, { label: `${row} ${column}`, tokenValue: "oklch(96.2% 0.018 272.314)", tokenFormat: "oklch", paletteRow: row, paletteColumn: column });
const alias = (id: string, data: Partial<ComponentNodeData> = {}) => tokenNode(id, { label: id, tokenKind: "semantic", tokenSegment: id, ...data });

const nodes = () => [literal("brand-light", "#3B82F6"), literal("brand-dark", "#60A5FA"), alias("brand", { tokenThemeLiterals: { light: "brand-light", dark: "brand-dark" } })];

describe("resolveTokenColor", () => {
	it("resolves a semantic token to the literal its theme maps to", () => {
		const resolution = resolveTokenColor("brand", lookupOf(...nodes()));

		expect(resolution).toEqual({ literalId: "brand-light", tokenType: "color", swatch: "#3B82F6" });
	});

	it("follows a theme's own literal when one is mapped", () => {
		const resolution = resolveTokenColor("brand", lookupOf(...nodes()), "dark");

		expect(resolution?.literalId).toBe("brand-dark");
		expect(resolution?.swatch).toBe("#60A5FA");
	});

	it("falls back to the default theme for a theme with no mapping", () => {
		const resolution = resolveTokenColor("brand", lookupOf(...nodes()), "sepia");

		expect(resolution?.literalId).toBe("brand-light");
	});

	it("returns null when the theme's literal no longer exists", () => {
		const lookup = lookupOf(literal("brand-light", "#3B82F6"), alias("brand", { tokenThemeLiterals: { dark: "deleted" } }));

		expect(resolveTokenColor("brand", lookup, "dark")).toBeNull();
	});

	it("returns null for a semantic token with no mapping at all", () => {
		expect(resolveTokenColor("brand", lookupOf(literal("brand-light", "#3B82F6"), alias("brand")))).toBeNull();
	});

	it("ignores a mapping that points at another semantic token", () => {
		const lookup = lookupOf(literal("brand-light", "#3B82F6"), alias("other", { tokenThemeLiterals: { light: "brand-light" } }), alias("brand", { tokenThemeLiterals: { light: "other" } }));

		expect(resolveTokenColor("brand", lookup)).toBeNull();
	});

	it("reads a literal's own value", () => {
		expect(resolveTokenColor("brand-light", lookupOf(...nodes()))?.swatch).toBe("#3B82F6");
	});

	it("names the palette cell a literal imports", () => {
		const lookup = lookupOf(swatch("indigo-50", "Indigo", "50"), alias("brand", { tokenThemeLiterals: { light: "indigo-50" } }));

		expect(resolveTokenColor("brand", lookup)?.swatchLabel).toBe("Indigo 50");
	});

	it("has no name for a literal that holds a value of its own", () => {
		expect(resolveTokenColor("brand-light", lookupOf(...nodes()))?.swatchLabel).toBeUndefined();
	});
});

describe("resolveTokenSwatch", () => {
	it("resolves a color per theme", () => {
		const nodeLookup = lookupOf(...nodes());

		expect(resolveTokenSwatch("brand", nodeLookup)).toBe("#3B82F6");
		expect(resolveTokenSwatch("brand", nodeLookup, "dark")).toBe("#60A5FA");
	});

	it("ignores a token that doesn't resolve to a color", () => {
		const spacing = tokenNode("space", { tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(resolveTokenSwatch("space", lookupOf(spacing))).toBeNull();
	});
});

describe("buildTokenSwatchMap", () => {
	it("resolves every token for the theme it is asked for", () => {
		const all = nodes();

		expect(buildTokenSwatchMap(all, "dark").get("brand")).toBe("#60A5FA");
		expect(buildTokenSwatchMap(all).get("brand")).toBe("#3B82F6");
	});
});
