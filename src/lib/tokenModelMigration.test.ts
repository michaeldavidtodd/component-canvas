import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { migrateTokenModel } from "@/lib/tokenModelMigration";

/** A node as an older build saved it: `tokenAlias` is not in the type any more. */
type LegacyData = ComponentNodeData & { tokenAlias?: string };

const token = (id: string, data: Partial<LegacyData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", ...data } as ComponentNodeData,
});

const legacyAlias = (id: string, alias: string, data: Partial<LegacyData> = {}) => token(id, { tokenKind: "alias" as ComponentNodeData["tokenKind"], tokenAlias: alias, ...data });
const literal = (id: string, value: string) => token(id, { tokenKind: "literal", tokenType: "color", tokenValue: value, tokenFormat: "hex" });
const edge = (source: string, target: string): Edge => ({ id: `${source}->${target}`, source, target });

describe("migrateTokenModel", () => {
	it("leaves a current document alone", () => {
		const nodes = [literal("value", "#3B82F6")];
		const edges = [edge("a", "b")];
		const result = migrateTokenModel({ nodes, edges });

		expect(result.nodes).toBe(nodes);
		expect(result.edges).toBe(edges);
	});

	it("turns an alias into a semantic token named by its segment", () => {
		const result = migrateTokenModel({ nodes: [legacyAlias("primary", "brand.primary")], edges: [] });

		expect(result.nodes[0].data.tokenKind).toBe("semantic");
		expect(result.nodes[0].data.tokenSegment).toBe("brand.primary");
		expect("tokenAlias" in result.nodes[0].data).toBe(false);
	});

	it("falls back to the label when the old alias had no name", () => {
		const result = migrateTokenModel({ nodes: [token("colour", { label: "colour", tokenKind: "alias" as ComponentNodeData["tokenKind"] })], edges: [] });

		expect(result.nodes[0].data.tokenSegment).toBe("colour");
	});

	it("turns the literal edge into the default theme's mapping", () => {
		const result = migrateTokenModel({ nodes: [literal("value", "#3B82F6"), legacyAlias("primary", "brand.primary")], edges: [edge("value", "primary")] });

		expect(result.nodes[1].data.tokenThemeLiterals).toEqual({ light: "value" });
		expect(result.edges).toEqual([]);
	});

	it("keeps the values stored for other themes", () => {
		const result = migrateTokenModel({
			nodes: [literal("light", "#3B82F6"), literal("dark", "#60A5FA"), legacyAlias("primary", "brand.primary", { tokenThemeLiterals: { dark: "dark" } })],
			edges: [edge("light", "primary")],
		});

		expect(result.nodes[2].data.tokenThemeLiterals).toEqual({ light: "light", dark: "dark" });
	});

	it("resolves an old alias chain to the literal at the end of it", () => {
		// The old model let an alias point at another alias, so both used to end at
		// the same literal; the migration flattens that instead of keeping an edge.
		const result = migrateTokenModel({
			nodes: [literal("value", "#3B82F6"), legacyAlias("a", "brand"), legacyAlias("b", "brand.primary")],
			edges: [edge("value", "a"), edge("a", "b")],
		});

		expect(result.nodes[1].data.tokenThemeLiterals).toEqual({ light: "value" });
		expect(result.nodes[2].data.tokenThemeLiterals).toEqual({ light: "value" });
		expect(result.edges).toEqual([]);
	});

	it("keeps the group a token was imported into", () => {
		const group: Node<ComponentNodeData> = { id: "group", type: "component", position: { x: 0, y: 0 }, data: { label: "CSS Import", componentType: "group", description: "" } };
		const result = migrateTokenModel({ nodes: [group, literal("value", "#3B82F6"), legacyAlias("primary", "brand.primary")], edges: [edge("group", "primary"), edge("value", "primary")] });

		expect(result.edges).toEqual([edge("group", "primary")]);
	});

	it("drops a parentId that pointed at the old literal", () => {
		const result = migrateTokenModel({ nodes: [literal("value", "#3B82F6"), legacyAlias("primary", "brand.primary", { parentId: "value" })], edges: [edge("value", "primary")] });

		expect(result.nodes[1].data.parentId).toBeNull();
	});

	it("writes down the kind of a token that never had one", () => {
		// Every token saved before kinds existed held a value, so it is a literal;
		// semantic is the default only for tokens created from now on.
		const bare = token("value", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const result = migrateTokenModel({ nodes: [bare], edges: [] });

		expect(result.nodes[0].data.tokenKind).toBe("literal");
		expect(result.nodes[0].data.tokenValue).toBe("#3B82F6");
	});

	it("leaves a semantic token that already has a kind alone", () => {
		const semanticNode = token("primary", { tokenKind: "semantic", tokenSegment: "primary" });
		const result = migrateTokenModel({ nodes: [semanticNode], edges: [] });

		expect(result.nodes[0]).toBe(semanticNode);
	});

	it("is a no-op the second time", () => {
		const once = migrateTokenModel({ nodes: [literal("value", "#3B82F6"), legacyAlias("primary", "brand.primary")], edges: [edge("value", "primary")] });
		const twice = migrateTokenModel(once);

		expect(twice.nodes[1].data).toEqual(once.nodes[1].data);
		expect(twice.edges).toEqual(once.edges);
	});
});