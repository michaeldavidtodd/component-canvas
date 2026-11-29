import { useEffect, useState } from 'react';
import { Background, getViewportForBounds, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, useStore, type Edge, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ComponentNode } from '@/components/nodes/ComponentNode';
import SimpleDeleteEdge from '@/components/edges/SimpleDeleteEdge';
import { MIN_ZOOM } from '@/lib/canvas';
import { hidePaletteNodes } from '@/lib/colorPalettes';
import { areTreeNodesMeasured, getLayoutedDocument } from '@/lib/graphLayout';
import { createStarterDocument } from '@/lib/initial-elements';
import type { ComponentNodeData } from '@/types/component';

/* The first viewport is the app's canvas rather than a drawing of it: the same
   React Flow surface, the same node and edge components, and the same starter
   document a new file opens with. Only the chrome is missing — no key, minimap,
   controls, properties panel, or dock — because the copy takes that space and
   nothing here is editable.

   The canvas is a background, so it never takes a pointer: page scroll, text
   selection, and the links over it behave as they would over any backdrop. */

const STARTER = createStarterDocument();
/**
 * The palette stays in the document so a leaf resolves through the swatches it
 * imports, but its 286 cells are hidden — the same view the canvas opens on.
 */
const DOCUMENT = hidePaletteNodes(
	[...STARTER.palette.nodes, ...STARTER.plan.nodes] as Node<ComponentNodeData>[],
	[...STARTER.palette.edges, ...STARTER.plan.edges] as Edge[],
);

const NODE_TYPES = { component: ComponentNode };
const EDGE_TYPES = { default: SimpleDeleteEdge };

/**
 * Where the plan is composed inside the canvas, as a fraction of it. The wide
 * hero keeps its left third for the copy, so the plan is framed in the space to
 * the right of it rather than under the headline; in portrait the block has no
 * copy beside it, so the plan may use all of it.
 *
 * The breakpoint matches the hero's CSS: below it the canvas stops being a
 * full-bleed background and becomes an in-flow block under the copy.
 */
const WIDE_AREA_MIN_WIDTH = 1150;
const WIDE_AREA = { left: 0.4, right: 0.97, top: 0.1, bottom: 0.9 };
const PORTRAIT_AREA = { left: 0.04, right: 0.96, top: 0.04, bottom: 0.96 };
/**
 * A whole-plan fit in portrait lands near 0.3, where a card is a smudge. The
 * floor keeps the cards at a size a phone can read; where the plan is then
 * wider than the block it runs past the right edge instead, which is what a
 * canvas does.
 */
const PORTRAIT_MIN_ZOOM = 0.5;
/**
 * The hero renders the plan smaller than 1:1 — it is a backdrop beside the copy,
 * not a second copy of the app — so the fit is capped below 1 even where the plan
 * would fit at native size. Doubling the band's margin alone cannot shrink it: the
 * cap pins the zoom.
 */
const MAX_FIT_ZOOM = 0.75;
const AREA_PADDING = 0.03;
/** The margin the plan keeps from the portrait block's left edge when it crops. */
const PORTRAIT_GUTTER = 16;

/**
 * Frames the plan in its area of the canvas. The copy's width is a layout fact,
 * not a document fact, so the fit is composed here instead of leaving the plan
 * centred under the headline; it re-frames whenever the canvas changes size.
 */
const FitToPlan = () => {
	const { setViewport, getNodesBounds } = useReactFlow();
	const nodes = useStore((state) => state.nodes);
	const width = useStore((state) => state.width);
	const height = useStore((state) => state.height);
	const nodesInitialized = useStore((state) => state.nodesInitialized);

	useEffect(() => {
		if (!nodesInitialized || width === 0 || height === 0) return;
		const visible = nodes.filter((node) => !node.hidden);
		if (visible.length === 0) return;

		const wide = width >= WIDE_AREA_MIN_WIDTH;
		const area = wide ? WIDE_AREA : PORTRAIT_AREA;
		const areaWidth = width * (area.right - area.left);
		const areaHeight = height * (area.bottom - area.top);
		const bounds = getNodesBounds(visible);
		const { x, y, zoom } = getViewportForBounds(bounds, areaWidth, areaHeight, wide ? MIN_ZOOM : PORTRAIT_MIN_ZOOM, MAX_FIT_ZOOM, AREA_PADDING);
		// A portrait plan that fits is centred. One that does not keeps its left edge
		// put and crops on the right, so the block reads as the same canvas scrolled
		// to its start rather than as a card sliced in half on both sides.
		const fits = bounds.width * zoom <= areaWidth - PORTRAIT_GUTTER * 2;
		const offsetX = wide || fits ? x : PORTRAIT_GUTTER - bounds.x * zoom;
		setViewport({ x: offsetX + width * area.left, y: y + height * area.top, zoom });
	}, [setViewport, getNodesBounds, nodes, nodesInitialized, width, height]);

	return null;
};

export function HeroCanvas() {
	// Measured sizes are what the fit frames, and they reach the canvas through
	// the change handler — the same controlled state the app's canvas keeps.
	const [nodes, setNodes, onNodesChange] = useNodesState<Node<ComponentNodeData>>(DOCUMENT.nodes);
	// The plan is arranged at the spacing of the real cards, exactly as the app
	// arranges a new file, and only then framed. The hero stays out of sight until
	// both have happened, so it never shows the plan move into its arrangement.
	const [arranged, setArranged] = useState(false);

	useEffect(() => {
		if (arranged || !areTreeNodesMeasured(nodes)) return;
		setNodes(getLayoutedDocument(nodes, DOCUMENT.edges));
		setArranged(true);
	}, [arranged, nodes, setNodes]);

	return (
		<div className="lp-hero-canvas dark" aria-hidden="true" style={{ visibility: arranged ? 'visible' : 'hidden' }}>
			<ReactFlowProvider>
				<ReactFlow
					nodes={nodes}
					edges={DOCUMENT.edges}
					onNodesChange={onNodesChange}
					nodeTypes={NODE_TYPES}
					edgeTypes={EDGE_TYPES}
					className="bg-canvas"
					nodesDraggable={false}
					nodesConnectable={false}
					elementsSelectable={false}
					panOnDrag={false}
					panOnScroll={false}
					zoomOnScroll={false}
					zoomOnPinch={false}
					zoomOnDoubleClick={false}
					preventScrolling={false}
				>
					<Background className="*:stroke-border!" gap={16} />
					<FitToPlan />
				</ReactFlow>
			</ReactFlowProvider>
		</div>
	);
}
