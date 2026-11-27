import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { addVariantColor, getVariantColorLabel, listAssignableColorTokens, removeVariantColor, resolveVariantColorRows, updateVariantColor } from "@/lib/variantColors";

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
		["primary", tokenNode("primary", { label: "Primary", tokenKind: "alias", tokenAlias: "primary" })],
		["space", tokenNode("space", { label: "Space", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" })],
	]);

	it("resolves the token and the color it stands for", () => {
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "brand" }], nodeLookup, []);

		expect(rows).toEqual([{ label: "Background", tokenLabel: "Brand", isAlias: false, swatch: "#3B82F6", status: "ok" }]);
	});

	it("resolves an alias through the token it points at", () => {
		const edges = [{ id: "e", source: "brand", target: "primary" }];
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "primary" }], nodeLookup, edges);

		expect(rows[0].swatch).toBe("#3B82F6");
	});

	it("accepts an alias that carries no token type of its own", () => {
		const aliasless = tokenNode("untyped", { label: "brand.primary", tokenKind: "alias", tokenAlias: "brand.primary", tokenType: undefined });
		const lookup = new Map([
			["brand", tokenNode("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" })],
			["untyped", aliasless],
		]);
		const rows = resolveVariantColorRows([{ role: "background", tokenId: "untyped" }], lookup, [{ id: "e", source: "brand", target: "untyped" }]);

		expect(rows[0].status).toBe("ok");
		expect(rows[0].swatch).toBe("#3B82F6");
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
	// An alias is named after the token it references and carries no type of its own.
	const alias = tokenNode("brand-alias", { label: "brand.primary", tokenAlias: "brand.primary", tokenKind: "alias", tokenType: undefined });
	const edge = { id: "e", source: "brand", target: "brand-alias" };

	it("offers color literals and the aliases that resolve to them", () => {
		const tokens = listAssignableColorTokens([literal, alias], [edge]);

		expect(tokens.map((token) => token.id)).toEqual(["brand-alias", "brand"]);
		expect(tokens.map((token) => token.isAlias)).toEqual([true, false]);
	});

	it("names an alias after the token it references", () => {
		const [first] = listAssignableColorTokens([literal, alias], [edge]);

		expect(first.label).toBe("brand.primary");
	});

	it("points every entry at the literal that holds the value", () => {
		const tokens = listAssignableColorTokens([literal, alias], [edge]);

		expect(tokens.map((token) => token.literalId)).toEqual(["brand", "brand"]);
		expect(tokens.map((token) => token.swatch)).toEqual(["#3B82F6", "#3B82F6"]);
	});

	it("leaves out tokens that resolve to something other than a color", () => {
		const spacing = tokenNode("space", { label: "Space", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(listAssignableColorTokens([spacing], [])).toEqual([]);
	});

	it("leaves out an alias whose chain never lands on a token", () => {
		const dangling = tokenNode("dangling", { label: "dangling", tokenAlias: "dangling", tokenKind: "alias", tokenType: undefined });

		expect(listAssignableColorTokens([dangling], [])).toEqual([]);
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

describe("removeVariantColor", () => {
	it("removes the entry at the index", () => {
		const colors = removeVariantColor(
			[
				{ role: "background", tokenId: "brand" },
				{ role: "border", tokenId: "border-subtle" },
			],
			0,
		);
		expect(colors).toEqual([{ role: "border", tokenId: "border-subtle" }]);
	});
});
