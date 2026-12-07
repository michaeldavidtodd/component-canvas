import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Node, NodeProps } from "@xyflow/react";

import { ComponentNode } from "@/components/nodes/ComponentNode";
import { CanvasSimplificationContext } from "@/hooks/canvas-simplification-context";
import type { ComponentNodeData } from "@/types/component";

// The node reads the canvas store directly — for its zoom level and the detail
// rows it feeds — so the test supplies a minimal fake store. The level branches
// are what's under test; a live canvas would only add noise.
const flow = vi.hoisted(() => ({
	zoom: 1,
	edges: [] as { id: string; source: string; target: string; style?: { stroke?: string } }[],
	nodes: [] as unknown[],
	nodeLookup: new Map<string, unknown>(),
}));

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		// `transform` mirrors the zoom the test sets, the way the live store carries it.
		useStore: (selector: (state: typeof flow & { transform: number[] }) => unknown) => selector({ ...flow, transform: [0, 0, flow.zoom] }),
		useReactFlow: () => ({ setNodes: () => {}, setEdges: () => {}, getNodes: () => [], getEdges: () => [] }),
		// The real Handle registers with the live canvas; a stand-in marks which
		// handles are mounted, so the tests can check the simplified levels keep
		// them — React Flow drops a connection whose handle is missing.
		Handle: ({ type }: { type?: string }) => <div className={type === "target" ? "target" : "source"} />,
	};
});

const baseData: ComponentNodeData = {
	label: "Primary button",
	componentType: "main-component",
	description: "The main call to action.",
	url: "https://example.com",
};

const renderNode = (data: Partial<ComponentNodeData> = {}, zoom = 1, simplifies = true) => {
	flow.zoom = zoom;
	const props = {
		id: "node-1",
		data: { ...baseData, ...data },
		selected: false,
		selectable: true,
		isConnectable: true,
	} as unknown as NodeProps<Node<ComponentNodeData>>;
	const node = <ComponentNode {...props} />;
	// The app's canvases opt into simplification; without the context — the
	// landing page's situation — the node stays at full detail.
	return renderToStaticMarkup(simplifies ? <CanvasSimplificationContext.Provider value={true}>{node}</CanvasSimplificationContext.Provider> : node);
};

describe("ComponentNode detail levels", () => {
	it("draws the full card at full zoom", () => {
		const html = renderNode();
		expect(html).toContain("Primary button");
		expect(html).toContain("The main call to action.");
		expect(html).toContain("Open in Figma");
		expect(html).toContain('class="target"');
		expect(html).toContain('class="source"');
	});

	it("keeps the title and color bar but drops detail at compact zoom", () => {
		const html = renderNode({}, 0.6);
		expect(html).toContain("Primary button");
		expect(html).toContain("h-0.5");
		expect(html).not.toContain("The main call to action.");
		expect(html).not.toContain("Open in Figma");
	});

	it("drops the add buttons at compact zoom", () => {
		// A literal token always allows a parent above, so the full card offers
		// the button; the compact card must not.
		const token: Partial<ComponentNodeData> = { componentType: "token", tokenKind: "literal", description: "" };
		expect(renderNode(token, 1)).toContain("Add node above");
		expect(renderNode(token, 0.6)).not.toContain("Add node above");
	});

	it("keeps the handles mounted at compact zoom so connections stay visible", () => {
		const html = renderNode({}, 0.6);
		expect(html).toContain('class="target"');
		expect(html).toContain('class="source"');
	});

	it("keeps only the icon at the smallest zoom", () => {
		const html = renderNode({}, 0.2);
		expect(html).not.toContain("<h3");
		expect(html).not.toContain("The main call to action.");
		expect(html).not.toContain("Add node above");
		// The label survives as the icon tile's accessible name.
		expect(html).toContain("Primary button");
		// Handles stay mounted here too, invisible, for the same reason.
		expect(html).toContain('class="target"');
		expect(html).toContain('class="source"');
	});

	it("drops variant color rows at compact zoom", () => {
		const variant: Partial<ComponentNodeData> = {
			componentType: "variant",
			description: "",
			variantColors: [{ role: "background", tokenId: "brand" }],
		};
		expect(renderNode(variant, 1)).toContain("Colors");
		expect(renderNode(variant, 0.6)).not.toContain("Colors");
	});

	it("stays at full detail without the simplification context, like the landing canvases", () => {
		const html = renderNode({}, 0.2, false);
		expect(html).toContain("The main call to action.");
		expect(html).toContain("Open in Figma");
		expect(html).toContain("<h3");
	});
});
