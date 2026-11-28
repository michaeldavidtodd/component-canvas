import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { auditTokenMap } from "@/lib/tokenAudit";

const token = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", ...data },
});

const variantUsing = (id: string, ...tokenIds: string[]): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: {
		label: id,
		componentType: "variant",
		description: "",
		variantColors: tokenIds.map((tokenId, index) => ({ role: index === 0 ? ("background" as const) : ("border" as const), tokenId })),
	},
});

const edge = (source: string, target: string): Edge => ({ id: `${source}->${target}`, source, target });

const checks = (nodes: Node<ComponentNodeData>[], edges: Edge[] = []) => auditTokenMap(nodes, edges).map((finding) => finding.check);

const literalColor = (id: string, value = "#3B82F6") => token(id, { tokenKind: "literal", tokenType: "color", tokenValue: value, tokenFormat: "hex" });
const semantic = (id: string, data: Partial<ComponentNodeData> = {}) => token(id, { tokenKind: "semantic", tokenSegment: id, ...data });

describe("auditTokenMap", () => {
	it("reports nothing for a healthy alias", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand" } });

		expect(checks([literal, alias, variantUsing("button", "color.primary")])).toEqual([]);
	});

	it("flags an invalid literal value", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "not-a-color", tokenFormat: "hex" });
		expect(checks([literal])).toContain("invalid-value");
	});

	it("flags a semantic token with no value for the default theme", () => {
		const alias = semantic("color.primary");
		const findings = auditTokenMap([alias], []);

		expect(findings.some((finding) => finding.check === "invalid-value" && finding.message.includes("Map this alias to a literal"))).toBe(true);
	});

	it("asks nothing of a branch segment, whose leaves hold the values", () => {
		const literal = literalColor("color.brand");
		const brand = semantic("brand");
		const leaf = semantic("primary", { tokenThemeLiterals: { light: "color.brand" } });

		expect(checks([literal, brand, leaf, variantUsing("button", "primary")], [edge("brand", "primary")])).toEqual([]);
	});
	
	it("flags a theme value that points at a token that is gone", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand", dark: "deleted" } });

		const finding = auditTokenMap([literal, alias], []).find((candidate) => candidate.check === "invalid-value" && candidate.message.includes("Dark"));

		expect(finding?.message).toBe("color.primary (Dark): Points at a token that no longer exists.");
	});

	it("flags a theme value that points at another semantic token", () => {
		const literal = literalColor("color.brand");
		const other = semantic("color.other", { tokenThemeLiterals: { light: "color.brand" } });
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.other" } });

		const finding = auditTokenMap([literal, other, alias], []).find((candidate) => candidate.check === "invalid-value");

		expect(finding?.message).toContain("Points at a semantic token");
	});

	it("flags values parked on a branch segment", () => {
		// brand has children, so a value on it is never read.
		const literal = literalColor("color.brand");
		const brand = semantic("brand", { tokenThemeLiterals: { light: "color.brand" } });
		const child = semantic("primary", { tokenThemeLiterals: { light: "color.brand" } });

		const finding = auditTokenMap([literal, brand, child, variantUsing("button", "primary")], [edge("brand", "primary")]).find((candidate) => candidate.check === "unused-theme-value");

		expect(finding?.message).toContain("has segments beneath it");
		expect(finding?.fix?.operations).toEqual([{ op: "updateNode", nodeId: "brand", data: { tokenThemeLiterals: undefined } }]);
	});

	it("flags an alias nothing points at", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand" } });
		const findings = auditTokenMap([literal, alias], []);

		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.primary"))).toBe(true);
	});

	it("counts a child segment as usage", () => {
		// A branch segment exists to spell the leaves' names, so it is used even
		// when no variant maps it.
		const literal = literalColor("color.brand");
		const brand = semantic("brand");
		const leaf = semantic("primary", { tokenThemeLiterals: { light: "color.brand" } });
		const findings = auditTokenMap([literal, brand, leaf, variantUsing("button", "primary")], [edge("brand", "primary")]);

		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("brand"))).toBe(false);
	});

	it("words the unused finding around who uses the token", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const finding = auditTokenMap([literal]).find((candidate) => candidate.check === "unused-token");
		expect(finding?.message).toBe("color.brand isn't used by any variant or token.");
	});

	it("counts a variant's color role as usage", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const variant: Node<ComponentNodeData> = {
			id: "variant",
			type: "component",
			position: { x: 0, y: 0 },
			data: { label: "Primary", componentType: "variant", description: "", variantColors: [{ role: "background", tokenId: "color.brand" }] },
		};
		expect(checks([literal, variant])).not.toContain("unused-token");
	});

	it("leaves palette swatches out of the unused check", () => {
		// A palette cell is a definition: it is only "used" once an alias maps to it,
		// and reporting a whole palette as unused would bury the real findings.
		const swatch = token("palette-red-500", { tokenKind: "literal", tokenType: "color", tokenValue: "#ef4444", tokenFormat: "hex", paletteRow: "Red", paletteColumn: "500" });

		expect(checks([swatch])).not.toContain("unused-token");
	});

	it("counts the literal a theme maps as usage", () => {
		const light = literalColor("color.brand");
		const dark = literalColor("color.brand-dark", "#60A5FA");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand", dark: "color.brand-dark" } });

		const findings = auditTokenMap([light, dark, alias, variantUsing("button", "color.primary")], []);

		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.brand-dark"))).toBe(false);
	});

	it("names the theme when a variant's role points at a literal in that theme", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand" } });
		const variant: Node<ComponentNodeData> = {
			id: "button",
			type: "component",
			position: { x: 0, y: 0 },
			data: {
				label: "button",
				componentType: "variant",
				description: "",
				variantColors: [
					{ role: "background", tokenId: "color.primary" },
					{ role: "background", themeId: "dark", tokenId: "color.brand" },
				],
			},
		};

		// The alias resolves to that literal in dark too, because dark follows light.
		const finding = auditTokenMap([literal, alias, variant], []).find((candidate) => candidate.check === "semantic-preferred");

		expect(finding?.message).toBe("button's Background in the Dark theme maps to the literal color.brand. Map it to the semantic color.primary instead.");
	});

	it("doesn't count the import group as usage", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const group: Node<ComponentNodeData> = { id: "group", type: "component", position: { x: 0, y: 0 }, data: { label: "CSS Import", componentType: "group", description: "" } };
		expect(checks([literal, group], [edge("group", "color.brand")])).toContain("unused-token");
	});

	it("counts a parentId reference as usage", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.alias", { tokenThemeLiterals: { light: "color.brand" }, parentId: "color.brand" });
		const findings = auditTokenMap([literal, alias]);

		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.brand"))).toBe(false);
	});

	it("points a role mapped to a literal at the semantic alias that exists", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand" } });
		const findings = auditTokenMap([literal, alias, variantUsing("button", "color.brand")], []);
		const finding = findings.find((candidate) => candidate.check === "semantic-preferred");

		expect(finding?.severity).toBe("info");
		expect(finding?.message).toBe("button's Background maps to the literal color.brand. Map it to the semantic color.primary instead.");
	});

	it("asks for an alias when the literal has none to point at", () => {
		const literal = literalColor("color.brand");
		const findings = auditTokenMap([literal, variantUsing("button", "color.brand")]);
		const finding = findings.find((candidate) => candidate.check === "semantic-preferred");

		expect(finding?.message).toBe("button's Background maps straight to the literal color.brand. Add a semantic token for it and map the role to that.");
	});

	it("says nothing when the role maps to a semantic token", () => {
		const literal = literalColor("color.brand");
		const alias = semantic("color.primary", { tokenThemeLiterals: { light: "color.brand" } });
		const findings = auditTokenMap([literal, alias, variantUsing("button", "color.primary")]);

		expect(findings.some((candidate) => candidate.check === "semantic-preferred")).toBe(false);
	});

	it("flags duplicate literal values", () => {
		const first = token("spacing.a", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });
		const second = token("spacing.b", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });
		const duplicate = auditTokenMap([first, second]).find((finding) => finding.check === "duplicate-value");
		expect(duplicate?.nodeIds).toEqual(["spacing.a", "spacing.b"]);
	});

	it("flags mixed formats within a token type", () => {
		const first = token("spacing.a", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });
		const second = token("spacing.b", { tokenKind: "literal", tokenType: "spacing", tokenValue: "1", tokenFormat: "rem" });
		expect(checks([first, second])).toContain("mixed-formats");
	});

	it("orders findings by severity", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "not-a-color", tokenFormat: "hex" });
		const findings = auditTokenMap([literal]);
		expect(findings[0].severity).toBe("error");
	});
});

describe("auditTokenMap fixes", () => {
	const findingFor = (nodes: Node<ComponentNodeData>[], edges: Edge[], check: string) => auditTokenMap(nodes, edges).find((finding) => finding.check === check);

	it("offers a delete fix for an unused token", () => {
		const unused = token("color.unused", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6" });
		const finding = findingFor([unused], [], "unused-token");

		expect(finding?.fix?.operations).toEqual([{ op: "deleteNode", nodeId: "color.unused" }]);
	});

	it("offers a fix that clears values parked on a branch segment", () => {
		const literal = literalColor("color.brand");
		const brand = semantic("brand", { tokenThemeLiterals: { light: "color.brand" } });
		const leaf = semantic("primary", { tokenThemeLiterals: { light: "color.brand" } });

		const finding = findingFor([literal, brand, leaf, variantUsing("button", "primary")], [edge("brand", "primary")], "unused-theme-value");

		expect(finding?.fix?.operations).toEqual([{ op: "updateNode", nodeId: "brand", data: { tokenThemeLiterals: undefined } }]);
	});

	it("offers no fix for a finding that needs a judgement call", () => {
		const invalid = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "not-a-color" });
		const finding = findingFor([invalid], [], "invalid-value");

		expect(finding).toBeDefined();
		expect(finding?.fix).toBeUndefined();
	});
});

describe("finding token names", () => {
	const tokenNamesOf = (nodes: Node<ComponentNodeData>[], edges: Edge[], check: string) => auditTokenMap(nodes, edges).find((finding) => finding.check === check)?.tokenNames;

	it("names the token its message mentions", () => {
		const unused = token("color.unused", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6" });

		expect(tokenNamesOf([unused], [], "unused-token")).toEqual(["color.unused"]);
	});

	it("names no token for an alias's own missing value", () => {
		// The message only reports the token, so nothing else needs setting as code.
		expect(tokenNamesOf([semantic("color.primary")], [], "invalid-value")).toEqual(["color.primary"]);
	});

	it("names no token when the message only reports a value or a type", () => {
		const first = token("spacing.a", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });
		const second = token("spacing.b", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(tokenNamesOf([first, second], [], "duplicate-value")).toEqual([]);
	});
});
