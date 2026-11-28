import type { Edge, Node } from "@xyflow/react";
import dagre from "@dagrejs/dagre";

import { getNodeSize } from "@/lib/canvas";

/**
 * Minimum vertical gap between a node and its children. Dagre separates ranks by
 * this value, so it is also the shortest an edge can be drawn. Much below ~100
 * the connector handles of two stacked nodes touch and the edge has no room to
 * read as a connection rather than a seam.
 */
export const MIN_EDGE_LENGTH = 120;

/** Minimum horizontal gap between nodes that share a rank. */
export const MIN_NODE_GAP = 80;

/** Breathing room around the whole graph so nothing sits on the canvas origin. */
export const LAYOUT_MARGIN = 50;

/** Separation between edges that are routed through the same rank. */
const EDGE_SEPARATION = 20;

export type LayoutDirection = "TB" | "BT" | "LR" | "RL";

export interface LayoutedElements<N extends Node> {
	nodes: N[];
	edges: Edge[];
}

/**
 * Arrange nodes into a layered tree.
 *
 * Dagre positions node *centres* and spaces ranks by the size it is told each
 * node has, so the sizes handed to it have to match what React Flow renders.
 * Giving it one fixed size for every node makes it believe each one is a small
 * chip: wider nodes then overlap sideways, and taller nodes eat the gap that was
 * meant for the edge between them. Measuring each node fixes both, and
 * `MIN_EDGE_LENGTH` keeps the remaining vertical gap from collapsing.
 */
export const getLayoutedElements = <N extends Node>(nodes: N[], edges: Edge[], direction: LayoutDirection = "TB"): LayoutedElements<N> => {
	const graph = new dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));

	graph.setGraph({
		rankdir: direction,
		ranksep: MIN_EDGE_LENGTH,
		nodesep: MIN_NODE_GAP,
		edgesep: EDGE_SEPARATION,
		marginx: LAYOUT_MARGIN,
		marginy: LAYOUT_MARGIN,
	});

	const sizes = new Map<string, { width: number; height: number }>();
	for (const node of nodes) {
		const size = getNodeSize(node);
		sizes.set(node.id, size);
		graph.setNode(node.id, size);
	}

	for (const edge of edges) {
		// Dagre would invent a zero-sized node for an endpoint the canvas can't
		// draw and route the edge against that, so skip edges with a missing end.
		if (!sizes.has(edge.source) || !sizes.has(edge.target)) continue;
		graph.setEdge(edge.source, edge.target);
	}

	dagre.layout(graph);

	return {
		nodes: nodes.map((node) => {
			const centre = graph.node(node.id);
			const size = sizes.get(node.id);
			if (!centre || !size) return node;

			// Dagre reports centres; React Flow positions from the top-left corner.
			return { ...node, position: { x: centre.x - size.width / 2, y: centre.y - size.height / 2 } };
		}),
		edges,
	};
};
