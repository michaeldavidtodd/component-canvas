import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Edge, Node } from "@xyflow/react";

import { GridView } from "@/components/GridView";
import { COMPONENT_TYPES } from "@/lib/componentTypes";
import type { ComponentNodeData } from "@/types/component";

const ALL_TYPES = new Set(COMPONENT_TYPES.map((meta) => meta.type));
const noop = () => {};

const nodes: Node<ComponentNodeData>[] = [
	{ id: "palette", type: "component", position: { x: 0, y: 0 }, data: { label: "Tailwind", componentType: "group", description: "", paletteRows: ["Red"], paletteColumns: ["50"] } },
	{ id: "red-50", type: "component", position: { x: 0, y: 0 }, data: { label: "Red 50", componentType: "token", description: "", tokenKind: "literal", tokenType: "color", tokenValue: "#EF4444", tokenFormat: "hex", paletteRow: "Red", paletteColumn: "50" } },
];
const edges: Edge[] = [{ id: "palette-edge", source: "palette", target: "red-50" }];

const render = (currentNodes: Node<ComponentNodeData>[]) =>
	renderToStaticMarkup(<GridView nodes={currentNodes} edges={edges} selectedNodeId={null} onNodeSelect={noop} onSwitchToCanvas={noop} onUndo={noop} onRedo={noop} onReorder={noop} onDeleteEdge={noop} onReconnectEdge={noop} visibleTypes={ALL_TYPES} />);

describe("GridView", () => {
	it("reads a palette-only document as an empty plan, not a filtered one", () => {
		const html = render(nodes);

		expect(html).toContain("Nothing to map yet");
		expect(html).not.toContain("No nodes match the current filters");
	});

	it("lists the palette's swatches only in the palette view", () => {
		const html = render(nodes);

		expect(html).not.toContain("Red 50");
	});
});
