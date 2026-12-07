import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { ReactNode } from "react";
import { Position, type EdgeProps } from "@xyflow/react";

import SimpleDeleteEdge from "@/components/edges/SimpleDeleteEdge";
import { CanvasSimplificationContext } from "@/hooks/canvas-simplification-context";

const flow = vi.hoisted(() => ({ zoom: 1 }));

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		useStore: (selector: (state: { transform: number[] }) => unknown) => selector({ transform: [0, 0, flow.zoom] }),
		useReactFlow: () => ({ setEdges: () => {} }),
		// The renderer portals the button into the live canvas viewport; the
		// markup is what the assertions read, so render the children in place.
		EdgeLabelRenderer: ({ children }: { children?: ReactNode }) => <>{children}</>,
	};
});

const renderEdge = (zoom: number, selected = false, simplifies = true) => {
	flow.zoom = zoom;
	const props = {
		id: "edge-1",
		source: "a",
		target: "b",
		sourceX: 0,
		sourceY: 0,
		targetX: 120,
		targetY: 160,
		sourcePosition: Position.Bottom,
		targetPosition: Position.Top,
		selected,
		selectable: true,
		style: {},
	} as unknown as EdgeProps;
	const edge = <SimpleDeleteEdge {...props} />;
	// The app's canvases opt into simplification; without the context — the
	// landing page's situation — the connection keeps its full affordances.
	return renderToStaticMarkup(simplifies ? <CanvasSimplificationContext.Provider value={true}>{edge}</CanvasSimplificationContext.Provider> : edge);
};

describe("SimpleDeleteEdge detail levels", () => {
	it("draws the hover hit area and delete button at full zoom", () => {
		const html = renderEdge(1, true);
		expect(html).toContain("react-flow__edge-path");
		expect(html).toContain('stroke-width="40"');
		expect(html).toContain("Delete connection");
	});

	it("draws the stroke alone at compact zoom", () => {
		const html = renderEdge(0.6, true);
		expect(html).toContain("react-flow__edge-path");
		expect(html).not.toContain('stroke-width="40"');
		expect(html).not.toContain("Delete connection");
	});

	it("draws the stroke alone at the smallest zoom", () => {
		const html = renderEdge(0.2);
		expect(html).toContain("react-flow__edge-path");
		expect(html).not.toContain('stroke-width="40"');
		expect(html).not.toContain("Delete connection");
	});

	it("stays full at the smallest zoom without the context, like the landing canvases", () => {
		const html = renderEdge(0.2, false, false);
		expect(html).toContain('stroke-width="40"');
	});
});
