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

	it("ignores alias tokens", () => {
		expect(getNodeValidationIssues(tokenNode({ tokenKind: "alias", tokenAlias: "color.primary" }))).toEqual([]);
	});

	it("ignores literal tokens with no value", () => {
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
	const colorTokenIds = new Set(["brand"]);

	it("accepts a role mapped to a color token", () => {
		expect(getNodeValidationIssues(variantNode(["brand"]), colorTokenIds)).toEqual([]);
	});

	it("flags a role whose token no longer exists", () => {
		const issues = getNodeValidationIssues(variantNode(["deleted"]), colorTokenIds);

		expect(issues).toHaveLength(1);
		expect(issues[0].field).toBe("Background color");
		expect(issues[0].message).toContain("no longer exists");
	});

	it("flags a role that has no token yet", () => {
		const issues = getNodeValidationIssues(variantNode([""]), colorTokenIds);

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

		const issues = getNodeValidationIssues(variant, colorTokenIds);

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

		const issues = getNodeValidationIssues(variant, colorTokenIds);

		expect(issues[0].message).toContain("role the variant doesn't set");
	});
});
