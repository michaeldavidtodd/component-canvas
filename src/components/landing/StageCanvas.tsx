import { useEffect, useState } from 'react';
import { Background, BaseEdge, getBezierPath, ReactFlow, ReactFlowProvider, useNodesState, useReactFlow, useStore, type Edge, type EdgeProps, type Node } from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ComponentNode } from '@/components/nodes/ComponentNode';
import { getFramedViewport, type FramedViewportOptions } from '@/lib/framedViewport';
import { areTreeNodesMeasured, getLayoutedDocument } from '@/lib/graphLayout';
import type { ComponentNodeData } from '@/types/component';

/* A chapter stage's live canvas: the app's own React Flow surface, node card and
   edge, framed into the stage. Two things make it a demonstration rather than an
   editor — no chrome, and no pointer, so page scroll and text selection behave as
   they would over any other drawing. */

const NODE_TYPES = { component: ComponentNode };

/** The delay a stage stamped on an edge (see revealPlan). */
interface StageEdgeData {
	delay?: number;
}

/**
 * The app's edge, minus the delete chrome a read-only canvas must not have, plus
 * the light that travels it once the stage has assembled. pathLength={1} turns
 * the dash into a fraction of each edge however long it is.
 */
const StageEdge = (props: EdgeProps) => {
	const [edgePath] = getBezierPath(props);
	const delay = (props.data as StageEdgeData | undefined)?.delay ?? 0;
	return (
		<>
			<BaseEdge path={edgePath} pathLength={1} className="lp-edge-base" style={{ ...props.style, animationDelay: `${delay}ms` }} />
			<path d={edgePath} pathLength={1} fill="none" className="lp-edge-pulse" style={{ animationDelay: `${delay + 700}ms` }} />
		</>
	);
};
const EDGE_TYPES = { default: StageEdge };

/**
 * Frames the stage's cards in its box, and again whenever the box changes size.
 * The framing rule is getFramedViewport's; the numbers arrive from the stage.
 */
const FitToFrame = ({ frame }: { frame: FramedViewportOptions }) => {
	const { setViewport, getNodesBounds } = useReactFlow();
	const nodes = useStore((state) => state.nodes);
	const width = useStore((state) => state.width);
	const height = useStore((state) => state.height);
	const nodesInitialized = useStore((state) => state.nodesInitialized);
	const { margin, minZoom, maxZoom } = frame;

	useEffect(() => {
		if (!nodesInitialized || width === 0 || height === 0) return;
		const visible = nodes.filter((node) => !node.hidden);
		if (visible.length === 0) return;

		setViewport(getFramedViewport(getNodesBounds(visible), width, height, { margin, minZoom, maxZoom }));
	}, [setViewport, getNodesBounds, nodes, nodesInitialized, width, height, margin, minZoom, maxZoom]);

	return null;
};

/**
 * A stage's canvas. The cards are arranged at the spacing of the real cards
 * before the stage shows anything: dagre can only leave the right room around a
 * card it is told the size of, and a layout spaced for a nominal card leaves the
 * edges longer and the plan smaller than it needs to be. The hero waits for the
 * same measurement before it composes; here the well stays hidden for the one
 * frame the arrangement takes.
 */
export function StageCanvas({ nodes, edges, frame }: {
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	frame: FramedViewportOptions;
}) {
	const [plan, setPlan, onNodesChange] = useNodesState<Node<ComponentNodeData>>(nodes);
	const [arranged, setArranged] = useState(false);

	useEffect(() => {
		if (arranged || !areTreeNodesMeasured(plan)) return;
		setPlan(getLayoutedDocument(plan, edges));
		setArranged(true);
	}, [arranged, plan, edges, setPlan]);

	return (
		<div className="lp-stage-canvas dark" style={{ visibility: arranged ? 'visible' : 'hidden' }}>
			<ReactFlowProvider>
				<ReactFlow
					nodes={plan}
					edges={edges}
					onNodesChange={onNodesChange}
					nodeTypes={NODE_TYPES}
					edgeTypes={EDGE_TYPES}
					nodesDraggable={false}
					nodesConnectable={false}
					elementsSelectable={false}
					/* A drawing takes no keyboard stops: the stage is read as one image. */
					nodesFocusable={false}
					edgesFocusable={false}
					panOnDrag={false}
					panOnScroll={false}
					zoomOnScroll={false}
					zoomOnPinch={false}
					zoomOnDoubleClick={false}
					preventScrolling={false}
				>
					<Background className="*:stroke-border!" gap={16} />
					<FitToFrame frame={frame} />
				</ReactFlow>
			</ReactFlowProvider>
		</div>
	);
}
