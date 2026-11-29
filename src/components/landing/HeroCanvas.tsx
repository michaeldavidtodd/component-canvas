import { useEffect, useState } from 'react';
import { BaseEdge, Background, getBezierPath, getViewportForBounds, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, useStore, type Edge, type EdgeProps, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ComponentNode } from '@/components/nodes/ComponentNode';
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

/* The plan arrives tree by tree, card by card: a root fades in, then the edge that
   grows its child, then the child — the same reading order the arrangement gives it.
   The sequence is computed from the document once, here; delays are stamped onto the
   nodes and read back by the edges, and the animations themselves start only once the
   canvas is composed (see the is-arranged class), so the reveal never plays behind a
   hidden canvas. */
const VISIBLE_IDS = new Set(DOCUMENT.nodes.filter((node) => !node.hidden).map((node) => node.id));
const PLAN_EDGES = DOCUMENT.edges.filter((edge) => VISIBLE_IDS.has(edge.source) && VISIBLE_IDS.has(edge.target));
const CHILDREN_BY_SOURCE = new Map<string, Edge[]>();
for (const edge of PLAN_EDGES) {
	const siblings = CHILDREN_BY_SOURCE.get(edge.source) ?? [];
	siblings.push(edge);
	CHILDREN_BY_SOURCE.set(edge.source, siblings);
}
const APPEARANCE = (() => {
	const sequence: { kind: 'node' | 'edge'; id: string }[] = [];
	const visit = (id: string) => {
		sequence.push({ kind: 'node', id });
		for (const edge of CHILDREN_BY_SOURCE.get(id) ?? []) {
			sequence.push({ kind: 'edge', id: edge.id });
			visit(edge.target);
		}
	};
	DOCUMENT.nodes
		.filter((node) => !node.hidden && !PLAN_EDGES.some((edge) => edge.target === node.id))
		.forEach((root) => visit(root.id));
	return sequence;
})();
const STAGGER_START_MS = 350;
const STAGGER_STEP_MS = 150;
const NODE_DELAYS = new Map<string, number>();
const EDGE_DELAYS = new Map<string, number>();
APPEARANCE.forEach((item, index) => {
	const delay = STAGGER_START_MS + index * STAGGER_STEP_MS;
	(item.kind === 'node' ? NODE_DELAYS : EDGE_DELAYS).set(item.id, delay);
});
const STAGGERED_NODES = DOCUMENT.nodes.map((node) => {
	const delay = NODE_DELAYS.get(node.id);
	return delay === undefined ? node : { ...node, style: { ...node.style, '--stagger-delay': `${delay}ms` } };
});

/**
 * The hero's edges carry pathLength={1} so a light can travel along them after the
 * canvas arrives — the same normalization the chapter traces use. They render the
 * same static path as the app's edge, minus the delete chrome, which a non-interactive
 * backdrop must not have. The base path draws itself in as its tree branch grows; the
 * travelling light starts just after.
 */
const HeroEdge = (props: EdgeProps) => {
	const [edgePath] = getBezierPath(props);
	const delay = EDGE_DELAYS.get(props.id) ?? 0;
	return (
		<>
			<BaseEdge path={edgePath} pathLength={1} className="lp-hero-edge-base" style={{ ...props.style, animationDelay: `${delay}ms` }} />
			<path d={edgePath} pathLength={1} fill="none" className="lp-hero-edge-pulse" style={{ animationDelay: `${delay + 700}ms` }} />
		</>
	);
};
const EDGE_TYPES = { default: HeroEdge };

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
	const [nodes, setNodes, onNodesChange] = useNodesState<Node<ComponentNodeData>>(STAGGERED_NODES);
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
		<div
			className={`lp-hero-canvas dark${arranged ? ' is-arranged' : ''}`}
			aria-hidden="true"
			style={{ visibility: arranged ? 'visible' : 'hidden' }}
		>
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
