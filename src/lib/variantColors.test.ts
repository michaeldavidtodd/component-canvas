import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import {
	addVariantColor,
	clearVariantColorOverride,
	getBaseVariantColors,
	getVariantColorLabel,
	listAssignableColorTokens,
	mergeVariantColorThemes,
	removeVariantColor,
	resolveVariantColorRows,
	setVariantColorToken,
	updateVariantColor,
	type VariantColorRow as VariantColorRowRow,
} from "@/lib/variantColors";

const tokenNode = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", tokenKind: "literal", tokenType: "color", ...data },
});

describe("getVariantColorLabel", () => {
	it("uses the role name for a fixed role", () => {
		expect(getVariantColorLabel({ role: "background", tokenId: "t" })).toBe("Background");
	});

	it("uses the custom name when the role is other", () => {
		expect(getVariantColorLabel({ role: "other", customRole: "accent", tokenId: "t" })).toBe("accent");
	});

	it("falls back to Other while the custom name is empty", () => {
		expect(getVariantColorLabel({ role: "other", customRole: "  ", tokenId: "t" })).toBe("Other");
	});
});

describe("resolveVariantColorRows", () => {
	const nodeLookup = new Map([
		["brand", tokenNode("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" })],
		["primary", tokenNode("primary", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenThemeLiterals: { light: "brand" } })],
		["space", tokenNode("space", { label: "Space", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" })],
	]);

	it("resolves the token and the color it stands for", () => {
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "brand" }], nodeLookup, []);

		expect(rows).toEqual([{ label: "Background", tokenId: "brand", tokenLabel: "Brand", isSemantic: false, swatch: "#3B82F6", status: "ok", overridden: false }]);
	});

	it("resolves a semantic token through the literal it maps to", () => {
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "primary" }], nodeLookup, []);

		expect(rows[0].swatch).toBe("#3B82F6");
		expect(rows[0].isSemantic).toBe(true);
	});

	it("accepts a semantic token that carries no token type of its own", () => {
		const untyped = tokenNode("untyped", { label: "foreground", tokenSegment: "foreground", tokenKind: "semantic", tokenType: undefined, tokenThemeLiterals: { light: "brand" } });
		const lookup = new Map([
			["brand", tokenNode("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" })],
			["untyped", untyped],
		]);
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "untyped" }], lookup, []);

		expect(rows[0].status).toBe("ok");
		expect(rows[0].swatch).toBe("#3B82F6");
	});

	it("names a semantic token by its whole alias", () => {
		const lookup = new Map([
			["brand", tokenNode("brand", { label: "brand", tokenSegment: "brand", tokenKind: "semantic" })],
			["primary", tokenNode("primary", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenThemeLiterals: { light: "value" } })],
			["foreground", tokenNode("foreground", { label: "foreground", tokenSegment: "foreground", tokenKind: "semantic", tokenThemeLiterals: { light: "value" } })],
			["value", tokenNode("value", { label: "On Primary", tokenValue: "#FFFFFF", tokenFormat: "hex" })],
		]);
		const rows = resolveVariantColorRows([{ role: "foreground", tokenId: "foreground" }], lookup, [{ id: "e1", source: "brand", target: "primary" }, { id: "e2", source: "primary", target: "foreground" }]);

		expect(rows[0].tokenLabel).toBe("brand.primary.foreground");
	});

	it("marks a role whose token was deleted as missing", () => {
		const rows = resolveVariantColorRows([{ role: "border", tokenId: "gone" }], nodeLookup, []);

		expect(rows[0].status).toBe("missing");
		expect(rows[0].tokenLabel).toBeUndefined();
	});

	it("marks a role that maps to a non-color token as missing", () => {
		const rows = resolveVariantColorRows([{ role: "border", tokenId: "space" }], nodeLookup, []);

		expect(rows[0].status).toBe("missing");
	});

	it("marks a role with no token yet as unmapped", () => {
		const rows = resolveVariantColorRows([{ role: "foreground", tokenId: "" }], nodeLookup, []);

		expect(rows[0].status).toBe("unmapped");
	});
});

describe("listAssignableColorTokens", () => {
	const literal = tokenNode("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" });
	// A semantic token names the literal it maps to and carries no type of its own.
	const alias = tokenNode("brand-alias", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenType: undefined, tokenThemeLiterals: { light: "brand" } });

	it("offers color literals and the semantics that map to them", () => {
		const tokens = listAssignableColorTokens([literal, alias], []);

		expect(tokens.map((token) => token.id)).toEqual(["brand-alias", "brand"]);
		expect(tokens.map((token) => token.isSemantic)).toEqual([true, false]);
	});

	it("names a semantic token by its alias", () => {
		const [first] = listAssignableColorTokens([literal, alias], []);

		expect(first.label).toBe("primary");
	});

	it("points every entry at the literal that holds the value", () => {
		const tokens = listAssignableColorTokens([literal, alias], []);

		expect(tokens.map((token) => token.literalId)).toEqual(["brand", "brand"]);
		expect(tokens.map((token) => token.swatch)).toEqual(["#3B82F6", "#3B82F6"]);
	});

	it("leaves out tokens that resolve to something other than a color", () => {
		const spacing = tokenNode("space", { label: "Space", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(listAssignableColorTokens([spacing], [])).toEqual([]);
	});

	it("leaves out a semantic token that maps to nothing", () => {
		const dangling = tokenNode("dangling", { label: "dangling", tokenKind: "semantic", tokenType: undefined });

		expect(listAssignableColorTokens([dangling], [])).toEqual([]);
	});

	it("leaves out a branch segment, whose values live on its leaves", () => {
		const branch = tokenNode("brand", { label: "brand", tokenSegment: "brand", tokenKind: "semantic", tokenThemeLiterals: { light: "value" } });
		const leaf = tokenNode("primary", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenThemeLiterals: { light: "value" } });
		const value = tokenNode("value", { label: "Value", tokenValue: "#3B82F6", tokenFormat: "hex" });

		expect(listAssignableColorTokens([branch, leaf, value], [{ id: "e", source: "brand", target: "primary" }]).map((token) => token.id)).toEqual(["primary", "value"]);
	});

	it("keeps a color literal that has no value yet", () => {
		const empty = tokenNode("empty", { label: "empty", tokenValue: undefined });

		expect(listAssignableColorTokens([empty], []).map((token) => token.id)).toEqual(["empty"]);
	});
});

describe("addVariantColor", () => {
	it("starts at background", () => {
		expect(addVariantColor([]).map((color) => color.role)).toEqual(["background"]);
	});

	it("takes the next role the variant doesn't set yet", () => {
		expect(addVariantColor(addVariantColor([])).map((color) => color.role)).toEqual(["background", "foreground"]);
	});

	it("falls back to other once the fixed roles are taken", () => {
		const colors = addVariantColor(addVariantColor(addVariantColor(addVariantColor([]))));
		expect(colors.map((color) => color.role)).toEqual(["background", "foreground", "border", "other"]);
	});

	it("leaves the new role unmapped until a token is chosen", () => {
		expect(addVariantColor([])[0].tokenId).toBe("");
	});
});

describe("updateVariantColor", () => {
	it("replaces one entry", () => {
		const colors = updateVariantColor([{ role: "background", tokenId: "" }], 0, { tokenId: "brand" });
		expect(colors).toEqual([{ role: "background", tokenId: "brand" }]);
	});

	it("drops the custom name when the role stops being other", () => {
		const colors = updateVariantColor([{ role: "other", customRole: "accent", tokenId: "brand" }], 0, { role: "border" });
		expect(colors).toEqual([{ role: "border", tokenId: "brand" }]);
	});

	it("leaves the other entries alone", () => {
		const colors = updateVariantColor(
			[
				{ role: "background", tokenId: "brand" },
				{ role: "border", tokenId: "" },
			],
			1,
			{ tokenId: "border-subtle" },
		);
		expect(colors).toEqual([
			{ role: "background", tokenId: "brand" },
			{ role: "border", tokenId: "border-subtle" },
		]);
	});
});

describe("resolveVariantColorRows for a theme", () => {
	const nodeLookup = new Map([
		["light", tokenNode("light", { label: "Brand Light", tokenValue: "#3B82F6", tokenFormat: "hex" })],
		["dark", tokenNode("dark", { label: "Brand Dark", tokenValue: "#60A5FA", tokenFormat: "hex" })],
		["alias", tokenNode("alias", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenThemeLiterals: { light: "light", dark: "dark" } })],
	]);
	const edges: never[] = [];

	it("inherits the default theme's token", () => {
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "light" }], nodeLookup, edges, "dark");

		expect(rows[0].tokenId).toBe("light");
		expect(rows[0].overridden).toBe(false);
	});

	it("uses the theme's own token when it sets one", () => {
		const colors = [
			{ role: "background" as const, tokenId: "light" },
			{ role: "background" as const, themeId: "dark", tokenId: "dark" },
		];

		const rows = resolveVariantColorRows(colors, nodeLookup, edges, "dark");

		expect(rows[0].tokenId).toBe("dark");
		expect(rows[0].tokenLabel).toBe("Brand Dark");
		expect(rows[0].swatch).toBe("#60A5FA");
		expect(rows[0].overridden).toBe(true);
	});

	it("keeps the theme's token out of the default theme", () => {
		const colors = [
			{ role: "background" as const, tokenId: "light" },
			{ role: "background" as const, themeId: "dark", tokenId: "dark" },
		];

		const rows = resolveVariantColorRows(colors, nodeLookup, edges, "light");

		expect(rows[0].tokenId).toBe("light");
		expect(rows[0].overridden).toBe(false);
	});

	it("resolves a role through the literal the alias maps for that theme", () => {
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "alias" }], nodeLookup, edges, "dark");

		expect(rows[0].swatch).toBe("#60A5FA");
		expect(rows[0].isSemantic).toBe(true);
	});

	it("ignores an override for a role the variant doesn't set", () => {
		const rows = resolveVariantColorRows([{ role: "border", themeId: "dark", tokenId: "dark" }], nodeLookup, edges, "dark");

		expect(rows).toEqual([]);
	});
});

describe("mergeVariantColorThemes", () => {
	const row = (overrides: Partial<VariantColorRowRow> = {}): VariantColorRowRow => ({ label: "Background", tokenId: "brand", tokenLabel: "brand.primary.background", isSemantic: true, swatch: "#3B82F6", status: "ok", overridden: false, ...overrides });

	it("carries one cell per theme in the order they were passed", () => {
		const [merged] = mergeVariantColorThemes([[row()], [row({ swatch: "#60A5FA" })]]);

		expect(merged.cells.map((cell) => cell.swatch)).toEqual(["#3B82F6", "#60A5FA"]);
	});

	it("names the alias once when every theme resolves the same token", () => {
		const [merged] = mergeVariantColorThemes([[row()], [row()]]);

		expect(merged.tokenLabel).toBe("brand.primary.background");
	});

	it("names both aliases when a theme maps a different token", () => {
		const [merged] = mergeVariantColorThemes([[row()], [row({ tokenId: "other", tokenLabel: "surface.default" })]]);

		expect(merged.tokenLabel).toBe("brand.primary.background · surface.default");
	});

	it("reports a theme whose token is gone, and keeps the failure visible", () => {
		const [merged] = mergeVariantColorThemes([[row()], [row({ status: "missing", tokenLabel: undefined } as Partial<VariantColorRowRow>)]]);

		expect(merged.hasMissing).toBe(true);
		expect(merged.tokenLabel).toBe("Missing token");
	});

	it("says a role has no token until a theme maps one", () => {
		const [merged] = mergeVariantColorThemes([[row({ tokenId: "", tokenLabel: undefined, status: "unmapped", swatch: null } as Partial<VariantColorRowRow>)]]);

		expect(merged.tokenLabel).toBe("No token");
		expect(merged.isSemantic).toBe(true);
	});

	it("has no rows for a variant that sets no colors", () => {
		expect(mergeVariantColorThemes([[], []])).toEqual([]);
	});
});

describe("base and theme entries", () => {
	it("collects the entries that define the roles", () => {
		const colors = [
			{ role: "background" as const, tokenId: "light" },
			{ role: "background" as const, themeId: "dark", tokenId: "dark" },
		];

		expect(getBaseVariantColors(colors).map((color) => color.tokenId)).toEqual(["light"]);
	});

	it("edits the role itself for the default theme", () => {
		const colors = setVariantColorToken([{ role: "background", tokenId: "" }], 0, "brand");

		expect(colors).toEqual([{ role: "background", tokenId: "brand" }]);
	});

	it("adds a theme's own token without touching the role", () => {
		const colors = setVariantColorToken([{ role: "background", tokenId: "brand" }], 0, "brand-dark", "dark");

		expect(colors).toEqual([
			{ role: "background", tokenId: "brand" },
			{ role: "background", themeId: "dark", tokenId: "brand-dark" },
		]);
	});

	it("updates the token a theme already sets", () => {
		const colors = setVariantColorToken(
			[
				{ role: "background" as const, tokenId: "brand" },
				{ role: "background" as const, themeId: "dark", tokenId: "brand-dark" },
			],
			0,
			"brand-darker",
			"dark",
		);

		expect(colors).toEqual([
			{ role: "background", tokenId: "brand" },
			{ role: "background", themeId: "dark", tokenId: "brand-darker" },
		]);
	});

	it("keeps a custom role's name on the theme entry it adds", () => {
		const colors = setVariantColorToken([{ role: "other", customRole: "accent", tokenId: "brand" }], 0, "brand-dark", "dark");

		expect(colors[1]).toEqual({ role: "other", customRole: "accent", themeId: "dark", tokenId: "brand-dark" });
	});

	it("drops a theme's entry when its override is cleared", () => {
		const colors = clearVariantColorOverride(
			[
				{ role: "background" as const, tokenId: "brand" },
				{ role: "background" as const, themeId: "dark", tokenId: "brand-dark" },
			],
			0,
			"dark",
		);

		expect(colors).toEqual([{ role: "background", tokenId: "brand" }]);
	});

	it("renames the theme entries with the role they override", () => {
		const colors = updateVariantColor(
			[
				{ role: "background" as const, tokenId: "brand" },
				{ role: "background" as const, themeId: "dark", tokenId: "brand-dark" },
			],
			0,
			{ role: "border" },
		);

		expect(colors).toEqual([
			{ role: "border", tokenId: "brand" },
			{ role: "border", themeId: "dark", tokenId: "brand-dark" },
		]);
	});

	it("removes the theme entries with the role they override", () => {
		const colors = removeVariantColor(
			[
				{ role: "background" as const, tokenId: "brand" },
				{ role: "border" as const, tokenId: "border" },
				{ role: "background" as const, themeId: "dark", tokenId: "brand-dark" },
			],
			0,
		);

		expect(colors).toEqual([{ role: "border", tokenId: "border" }]);
	});

	it("picks the next role from the roles, not the theme entries", () => {
		const colors = addVariantColor([
			{ role: "background", tokenId: "brand" },
			{ role: "background", themeId: "dark", tokenId: "brand-dark" },
		]);

		expect(colors[colors.length - 1]).toEqual({ role: "foreground", tokenId: "" });
	});
});

