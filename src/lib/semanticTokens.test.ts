import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { buildTokenParentMap, getThemeLiteralId, getTokenNames, getTokenPath, getTokenPathFromEdges, getTokenSegment, listBranchTokenIds } from "@/lib/semanticTokens";

const token = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", ...data },
});

const semantic = (id: string, segment: string, data: Partial<ComponentNodeData> = {}) => token(id, { label: segment, tokenSegment: segment, tokenKind: "semantic", ...data });
const edge = (source: string, target: string): Edge => ({ id: `${source}->${target}`, source, target });

const chain = () => [semantic("brand", "brand"), semantic("primary", "primary"), semantic("foreground", "foreground"), semantic("background", "background")];
const chainEdges = [edge("brand", "primary"), edge("primary", "foreground"), edge("primary", "background")];

const lookupOf = (...nodes: Node<ComponentNodeData>[]) => new Map(nodes.map((node) => [node.id, node]));

describe("getTokenSegment", () => {
	it("reads the segment a semantic token adds", () => {
		expect(getTokenSegment({ label: "ignored", componentType: "token", description: "", tokenSegment: "foreground" })).toBe("foreground");
	});

	it("falls back to the label while the segment is unset", () => {
		expect(getTokenSegment({ label: "foreground", componentType: "token", description: "" })).toBe("foreground");
		expect(getTokenSegment({ label: "foreground", componentType: "token", description: "", tokenSegment: "  " })).toBe("foreground");
	});
});

describe("getTokenPath", () => {
	it("joins the segments from the root down", () => {
		const nodes = chain();

		expect(getTokenPath("foreground", lookupOf(...nodes), buildTokenParentMap(chainEdges))).toBe("brand.primary.foreground");
	});

	it("gives a root segment its own name", () => {
		const nodes = chain();

		expect(getTokenPath("brand", lookupOf(...nodes), buildTokenParentMap(chainEdges))).toBe("brand");
	});

	it("names a literal by its label", () => {
		const literal = token("value", { label: "Indigo 500", tokenKind: "literal" });

		expect(getTokenPath("value", lookupOf(literal), new Map())).toBe("Indigo 500");
	});

	it("stops at a group, which contains a token rather than naming it", () => {
		const group: Node<ComponentNodeData> = { id: "group", type: "component", position: { x: 0, y: 0 }, data: { label: "CSS Import", componentType: "group", description: "" } };
		const primary = semantic("primary", "primary");

		expect(getTokenPath("primary", lookupOf(group, primary), buildTokenParentMap([edge("group", "primary")]))).toBe("primary");
	});

	it("keeps a mis-parented chain readable", () => {
		// A literal can't sit inside an alias; if one does, the alias ends there.
		const literal = token("value", { label: "Brand", tokenKind: "literal" });
		const primary = semantic("primary", "primary");

		expect(getTokenPath("primary", lookupOf(literal, primary), buildTokenParentMap([edge("value", "primary")]))).toBe("primary");
	});

	it("terminates on a cycle", () => {
		const first = semantic("a", "a");
		const second = semantic("b", "b");

		expect(getTokenPath("a", lookupOf(first, second), buildTokenParentMap([edge("a", "b"), edge("b", "a")]))).toBe("b.a");
	});

	it("resolves from the document's edges", () => {
		expect(getTokenPathFromEdges("background", lookupOf(...chain()), chainEdges)).toBe("brand.primary.background");
	});
});

describe("getTokenNames", () => {
	it("titles a chained token by its own segment and sets the alias beneath it", () => {
		const foreground = semantic("foreground", "foreground");
		const alias = getTokenPath("foreground", lookupOf(...chain()), buildTokenParentMap(chainEdges));

		expect(getTokenNames(foreground.data, alias)).toEqual({ title: "foreground", alias: "brand.primary.foreground" });
	});

	it("titles a root segment by its one segment, with no second line", () => {
		const brand = semantic("brand", "brand");

		expect(getTokenNames(brand.data, getTokenPath("brand", lookupOf(...chain()), buildTokenParentMap(chainEdges)))).toEqual({ title: "brand", alias: undefined });
	});

	it("keeps a segment that contains dots on one line, because it is one segment", () => {
		// A migrated name stays a single segment until it is split.
		const flattened = semantic("brand.primary", "brand.primary");

		expect(getTokenNames(flattened.data, getTokenPath("brand.primary", lookupOf(flattened), new Map()))).toEqual({ title: "brand.primary", alias: undefined });
	});

	it("names a literal by its label, with no second line", () => {
		const literal = token("value", { label: "Indigo 500", tokenKind: "literal" });

		expect(getTokenNames(literal.data, "Indigo 500")).toEqual({ title: "Indigo 500", alias: undefined });
	});
});

describe("getThemeLiteralId", () => {
	it("reads the theme's own mapping", () => {
		expect(getThemeLiteralId({ label: "brand", componentType: "token", description: "", tokenThemeLiterals: { light: "a", dark: "b" } }, "dark")).toBe("b");
	});

	it("falls back to the default theme", () => {
		expect(getThemeLiteralId({ label: "brand", componentType: "token", description: "", tokenThemeLiterals: { light: "a" } }, "sepia")).toBe("a");
	});

	it("returns undefined when nothing is mapped", () => {
		expect(getThemeLiteralId({ label: "brand", componentType: "token", description: "" })).toBeUndefined();
	});
});

describe("listBranchTokenIds", () => {
	it("collects the segments that have segments beneath them", () => {
		expect(listBranchTokenIds(chain(), chainEdges)).toEqual(new Set(["brand", "primary"]));
	});

	it("ignores a literal child, which isn't part of the alias chain", () => {
		const nodes = [semantic("brand", "brand"), token("value", { tokenKind: "literal" })];

		expect(listBranchTokenIds(nodes, [edge("brand", "value")])).toEqual(new Set());
	});
});