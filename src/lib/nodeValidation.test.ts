import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { getNodeValidationIssues } from "@/lib/nodeValidation";

const tokenNode = (data: Partial<ComponentNodeData>): Node<ComponentNodeData> => ({
	id: "t",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "Token", componentType: "token", description: "", ...data },
});

describe("getNodeValidationIssues", () => {
	it("ignores non-token nodes", () => {
		expect(getNodeValidationIssues(tokenNode({ componentType: "main-component" }))).toEqual([]);
	});

	it("ignores a literal token with no value", () => {
		expect(getNodeValidationIssues(tokenNode({ tokenKind: "literal" }))).toEqual([]);
	});

	it("accepts a valid hex color", () => {
		expect(getNodeValidationIssues(tokenNode({ tokenKind: "literal", tokenType: "color", tokenFormat: "hex", tokenValue: "#3B82F6" }))).toEqual([]);
	});

	it("flags an invalid hex color", () => {
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "literal", tokenType: "color", tokenFormat: "hex", tokenValue: "not-a-color" }));
		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Value");
		expect(issues[0].message).toContain("HEX");
	});

	it("falls back to the default format when none is set", () => {
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "literal", tokenType: "spacing", tokenValue: "wide" }));
		expect(issues).toHaveLength(1);
		expect(issues[0].message).toContain("px");
	});

	it("accepts a valid dimension value", () => {
		expect(getNodeValidationIssues(tokenNode({ tokenKind: "literal", tokenType: "spacing", tokenValue: "16" }))).toEqual([]);
	});

	it("flags a semantic token with no value for the default theme", () => {
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenType: "color" }));

		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Light");
	});

	it("asks nothing of a branch segment, which needs no value of its own", () => {
		// The caller that knows the graph says which tokens are branches; the values
		// live on their leaves.
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic" }), { branchTokenIds: new Set(["t"]) });

		expect(issues).toEqual([]);
	});

	it("still checks the values a branch segment carries", () => {
		const tokenLookup = new Map<string, { data: Record<string, unknown> }>();
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenThemeLiterals: { dark: "gone" } }), { branchTokenIds: new Set(["t"]), tokenLookup });

		expect(issues).toHaveLength(1);
	});

	it("accepts a semantic token that maps a literal for the default theme", () => {
		expect(getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenThemeLiterals: { light: "value" } }))).toEqual([]);
	});

	it("does not report a missing theme mapping twice", () => {
		// Only the default theme is required; the rest follow it.
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenThemeLiterals: { dark: "value" } }));

		expect(issues.map((issue) => issue.field)).toEqual(["Light"]);
	});

	it("flags a theme value that points at a deleted token", () => {
		const tokenLookup = new Map([["value", { data: { componentType: "token", tokenKind: "literal" } }]]);
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenThemeLiterals: { light: "value", dark: "gone" } }), { tokenLookup });

		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Dark");
		expect(issues[0].message).toContain("no longer exists");
	});

	it("flags a theme value that points at another semantic token", () => {
		const tokenLookup = new Map([
			["value", { data: { componentType: "token", tokenKind: "literal" } }],
			["other", { data: { componentType: "token", tokenKind: "semantic" } }],
		]);
		const issues = getNodeValidationIssues(tokenNode({ tokenKind: "semantic", tokenThemeLiterals: { light: "value", dark: "other" } }), { tokenLookup });

		expect(issues[0].message).toContain("Points at a semantic token");
	});
});

describe("getNodeValidationIssues for variant colors", () => {
	const variantNode = (tokenIds: string[]): Node<ComponentNodeData> => ({
		id: "v",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "Primary",
			componentType: "variant",
			description: "",
			variantColors: tokenIds.map((tokenId, index) => ({ role: index === 0 ? ("background" as const) : ("border" as const), tokenId })),
		},
	});
	const context = { colorTokenIds: new Set(["brand"]) };

	it("accepts a role mapped to a color token", () => {
		expect(getNodeValidationIssues(variantNode(["brand"]), context)).toEqual([]);
	});

	it("flags a role whose token no longer exists", () => {
		const issues = getNodeValidationIssues(variantNode(["deleted"]), context);

		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Background color");
		expect(issues[0].message).toContain("no longer exists");
	});

	it("flags a role that has no token yet", () => {
		const issues = getNodeValidationIssues(variantNode([""]), context);

		expect(issues[0].message).toBe("Map a color token to this role.");
	});

	it("skips the check when the caller has no token list", () => {
		expect(getNodeValidationIssues(variantNode(["deleted"]))).toEqual([]);
	});

	it("names the theme a value is wrong in", () => {
		const variant: Node<ComponentNodeData> = {
			id: "v",
			type: "component",
			position: { x: 0, y: 0 },
			data: {
				label: "Primary",
				componentType: "variant",
				description: "",
				variantColors: [
					{ role: "background", tokenId: "brand" },
					{ role: "background", themeId: "dark", tokenId: "deleted" },
				],
			},
		};

		const issues = getNodeValidationIssues(variant, context);

		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Background color (Dark)");
		expect(issues[0].message).toContain("Dark value");
	});

	it("flags a theme value for a role the variant doesn't set", () => {
		const variant: Node<ComponentNodeData> = {
			id: "v",
			type: "component",
			position: { x: 0, y: 0 },
			data: { label: "Primary", componentType: "variant", description: "", variantColors: [{ role: "border", themeId: "dark", tokenId: "brand" }] },
		};

		const issues = getNodeValidationIssues(variant, context);

		expect(issues[0].message).toContain("role the variant doesn't set");
	});
});
