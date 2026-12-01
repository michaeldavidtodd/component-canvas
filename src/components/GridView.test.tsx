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

const render = (currentNodes: Node<ComponentNodeData>[], selectedNodeId: string | null = null) =>
	renderToStaticMarkup(<GridView nodes={currentNodes} edges={edges} selectedNodeId={selectedNodeId} onNodeSelect={noop} onSwitchToCanvas={noop} onUndo={noop} onRedo={noop} onReorder={noop} onDeleteEdge={noop} onReconnectEdge={noop} visibleTypes={ALL_TYPES} />);

/** A real, non-palette chain so the structured map actually renders. */
const chainDocument = () => ({
        nodes: [
                { id: "main", type: "component", position: { x: 0, y: 0 }, data: { label: "Button", componentType: "main-component", description: "" } },
                { id: "variant-a", type: "component", position: { x: 0, y: 0 }, data: { label: "Primary variant", componentType: "variant", description: "" } },
        ] as Node<ComponentNodeData>[],
        edges: [{ id: "main-edge", source: "main", target: "variant-a" }] as Edge[],
});

const renderChain = (chainNodes: Node<ComponentNodeData>[], chainEdges: Edge[], selectedNodeId: string | null) =>
        renderToStaticMarkup(<GridView nodes={chainNodes} edges={chainEdges} selectedNodeId={selectedNodeId} onNodeSelect={noop} onSwitchToCanvas={noop} onUndo={noop} onRedo={noop} onReorder={noop} onDeleteEdge={noop} onReconnectEdge={noop} visibleTypes={ALL_TYPES} />);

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

	it("reveals both reconnect handles with source and target named when an endpoint chip is selected", () => {
		const { nodes: chainNodes, edges: chainEdges } = chainDocument();
		const html = renderChain(chainNodes, chainEdges, "variant-a");

		expect(html).toContain("Reconnect the parent end of Button → Primary variant");
		expect(html).toContain("Reconnect the child end of Button → Primary variant");
	});

	it("keeps reconnect handles out of the tab order when no endpoint is selected", () => {
		const { nodes: chainNodes, edges: chainEdges } = chainDocument();
		const html = renderChain(chainNodes, chainEdges, null);

		expect(html).not.toContain("Reconnect the");
	});
});
