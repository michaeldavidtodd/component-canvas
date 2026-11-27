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

describe("auditTokenMap", () => {
	it("reports nothing for a healthy token chain", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary" });
		expect(checks([literal, alias, variantUsing("button", "color.primary")], [edge("color.brand", "color.primary")])).toEqual([]);
	});

	it("flags an invalid literal value", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "not-a-color", tokenFormat: "hex" });
		expect(checks([literal])).toContain("invalid-value");
	});

	it("flags an alias with no parent", () => {
		const alias = token("color.alias", { tokenKind: "alias", tokenAlias: "color.brand" });
		expect(checks([alias])).toContain("unresolved-alias");
	});

	it("treats a detached alias as unresolved", () => {
		const alias = token("color.alias", { tokenKind: "alias", tokenAlias: "color.brand", parentId: null });
		expect(checks([alias])).toContain("unresolved-alias");
	});

	it("resolves an alias through its parent edge", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.alias", { tokenKind: "alias", tokenAlias: "color.brand" });
		expect(checks([literal, alias], [edge("color.brand", "color.alias")])).not.toContain("unresolved-alias");
	});

	it("resolves an alias through an explicit parentId", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.alias", { tokenKind: "alias", tokenAlias: "color.brand", parentId: "color.brand" });
		expect(checks([literal, alias])).not.toContain("unresolved-alias");
	});

	it("flags an alias that points at another alias", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const first = token("color.a", { tokenKind: "alias", tokenAlias: "color.brand" });
		const second = token("color.b", { tokenKind: "alias", tokenAlias: "color.a" });
		const findings = auditTokenMap([literal, first, second], [edge("color.brand", "color.a"), edge("color.a", "color.b")]);
		const chained = findings.find((finding) => finding.check === "alias-chain");
		expect(chained?.nodeIds).toContain("color.b");
	});

	it("flags an intermediate alias nothing points at", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary" });
		const findings = auditTokenMap([literal, alias], [edge("color.brand", "color.primary")]);
		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.primary"))).toBe(true);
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

	it("counts the literal a theme binds as usage", () => {		const light = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const dark = token("color.brand-dark", { tokenKind: "literal", tokenType: "color", tokenValue: "#60A5FA", tokenFormat: "hex" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary", tokenThemeLiterals: { dark: "color.brand-dark" } });

		const findings = auditTokenMap([light, dark, alias, variantUsing("button", "color.primary")], [edge("color.brand", "color.primary")]);

		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.brand-dark"))).toBe(false);
	});

	it("flags a theme value that points at a token that is gone", () => {
		const light = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary", tokenThemeLiterals: { dark: "deleted" } });

		const finding = auditTokenMap([light, alias], [edge("color.brand", "color.primary")]).find((candidate) => candidate.check === "theme-literal");

		expect(finding?.severity).toBe("warning");
		expect(finding?.message).toBe("color.primary's Dark value points at a token that no longer exists.");
	});

	it("flags a theme value that points at another alias", () => {
		const light = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const other = token("color.other", { tokenKind: "alias", tokenAlias: "color.other" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary", tokenThemeLiterals: { dark: "color.other" } });

		const finding = auditTokenMap([light, other, alias], [edge("color.brand", "color.primary"), edge("color.brand", "color.other")]).find((candidate) => candidate.check === "theme-literal");

		expect(finding?.message).toBe("color.primary's Dark value points at another alias (color.other). Point it at a literal token.");
	});

	it("names the theme when a variant's role points at a literal in that theme", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { label: "color.primary", tokenKind: "alias", tokenAlias: "color.primary" });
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

		const findings = auditTokenMap([literal, alias, variant], [edge("color.brand", "color.primary")]);
		const finding = findings.find((candidate) => candidate.check === "alias-preferred");

		expect(finding?.message).toBe("button's Background in the Dark theme maps to the literal color.brand. Map it to the alias color.primary instead.");
	});

	it("doesn't count the import group as usage", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const group: Node<ComponentNodeData> = { id: "group", type: "component", position: { x: 0, y: 0 }, data: { label: "CSS Import", componentType: "group", description: "" } };
		expect(checks([literal, group], [edge("group", "color.brand")])).toContain("unused-token");
	});

	it("counts a parentId reference as usage", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.alias", { tokenKind: "alias", tokenAlias: "color.brand", parentId: "color.brand" });
		const findings = auditTokenMap([literal, alias]);
		expect(findings.some((finding) => finding.check === "unused-token" && finding.nodeIds.includes("color.brand"))).toBe(false);
	});

	it("points a role bound to a literal at the alias that exists", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { label: "color.primary", tokenKind: "alias", tokenAlias: "color.primary" });
		const findings = auditTokenMap([literal, alias, variantUsing("button", "color.brand")], [edge("color.brand", "color.primary")]);
		const finding = findings.find((candidate) => candidate.check === "alias-preferred");

		expect(finding?.severity).toBe("info");
		expect(finding?.message).toBe("button's Background maps to the literal color.brand. Map it to the alias color.primary instead.");
	});

	it("asks for an alias when the literal has none to point at", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const findings = auditTokenMap([literal, variantUsing("button", "color.brand")]);
		const finding = findings.find((candidate) => candidate.check === "alias-preferred");

		expect(finding?.message).toContain("Add an alias for it");
	});

	it("says nothing when the role maps to an alias", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = token("color.primary", { tokenKind: "alias", tokenAlias: "color.primary" });
		const findings = auditTokenMap([literal, alias, variantUsing("button", "color.primary")], [edge("color.brand", "color.primary")]);

		expect(findings.some((candidate) => candidate.check === "alias-preferred")).toBe(false);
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

	it("offers a repoint fix for an alias chain, aimed at the literal ancestor", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6" });
		const first = token("color.a", { tokenKind: "alias" });
		const second = token("color.b", { tokenKind: "alias" });
		const edges = [edge("color.brand", "color.a"), edge("color.a", "color.b")];

		const finding = findingFor([literal, first, second], edges, "alias-chain");

		expect(finding?.fix?.operations).toEqual([{ op: "setParents", nodeId: "color.b", parentIds: ["color.brand"] }]);
	});

	it("offers no fix when the alias chain has no literal to point at", () => {
		const first = token("color.a", { tokenKind: "alias" });
		const second = token("color.b", { tokenKind: "alias" });
		const finding = findingFor([first, second], [edge("color.a", "color.b")], "alias-chain");

		expect(finding).toBeDefined();
		expect(finding?.fix).toBeUndefined();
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

	it("names both tokens in an alias chain", () => {
		const literal = token("color.brand", { tokenKind: "literal", tokenType: "color", tokenValue: "#3B82F6" });
		const first = token("color.a", { tokenKind: "alias", tokenAlias: "color.brand" });
		const second = token("color.b", { tokenKind: "alias", tokenAlias: "color.a" });

		expect(tokenNamesOf([literal, first, second], [edge("color.brand", "color.a"), edge("color.a", "color.b")], "alias-chain")).toEqual(["color.b", "color.a"]);
	});

	it("names no token when the message only reports a value or a type", () => {
		const first = token("spacing.a", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });
		const second = token("spacing.b", { tokenKind: "literal", tokenType: "spacing", tokenValue: "16", tokenFormat: "px" });

		expect(tokenNamesOf([first, second], [], "duplicate-value")).toEqual([]);
	});
});
