import { describe, expect, it } from "vitest";

import type { Edge, Node } from "@xyflow/react";

import { COMPONENT_TYPES } from "@/lib/componentTypes";
import { buildTokenLayout } from "@/lib/tokenLayout";
import type { ComponentNodeData } from "@/types/component";

const ALL_TYPES: ReadonlySet<ComponentNodeData["componentType"]> = new Set(COMPONENT_TYPES.map((meta) => meta.type));

const node = (id: string, data: Partial<ComponentNodeData>): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", ...data },
});

describe("buildTokenLayout", () => {
	it("leaves a palette out of the grid, where it would be a block of swatch rows", () => {
		const palette = node("palette", { label: "Tailwind", componentType: "group", paletteRows: ["Red"], paletteColumns: ["50"] });
		const swatch = node("red-50", { label: "Red 50", componentType: "token", tokenKind: "literal", tokenType: "color", tokenValue: "#EF4444", tokenFormat: "hex", paletteRow: "Red", paletteColumn: "50" });
		const button = node("button", { label: "Button", componentType: "main-component" });
		const edges: Edge[] = [{ id: "palette-edge", source: "palette", target: "red-50" }];

		const layout = buildTokenLayout([palette, swatch, button], edges, ALL_TYPES);

		expect(layout.items.map((item) => item.node.id)).toEqual(["button"]);
		expect(layout.rowCount).toBe(1);
	});

	it("keeps other groups and their children in the grid", () => {
		const group = node("import", { label: "CSS Import", componentType: "group" });
		const token = node("space", { label: "space/4", componentType: "token", tokenValue: "16", tokenFormat: "px" });
		const edges: Edge[] = [{ id: "import-edge", source: "import", target: "space" }];

		const layout = buildTokenLayout([group, token], edges, ALL_TYPES);

		expect(layout.items.map((item) => item.node.id).sort()).toEqual(["import", "space"]);
	});
});
