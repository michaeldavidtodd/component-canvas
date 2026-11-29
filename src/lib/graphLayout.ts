import type { Edge, Node } from "@xyflow/react";
import dagre from "@dagrejs/dagre";

import type { ComponentNodeData } from "@/types/component";
import { getNodeSize } from "@/lib/canvas";
import { isPaletteNode } from "@/lib/colorPalettes";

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

/** Whether a node belongs to a palette rather than to the document's tree. */
const isPalette = (node: Node): boolean => isPaletteNode(node.data as ComponentNodeData);

/**
 * Whether React Flow has measured every node the tree layout arranges.
 *
 * Dagre can only leave the right amount of room around a card it is told the real
 * size of, and a card has no size until it has rendered — so an arrangement
 * computed earlier is spaced for a nominal card and has to be corrected once the
 * measurements land. Callers that would rather not show that correction wait for
 * this to hold before they arrange.
 */
export const areTreeNodesMeasured = (nodes: Node[]): boolean =>
	nodes
		.filter((node) => !isPalette(node))
		.every((node) => {
			const width = node.measured?.width;
			const height = node.measured?.height;
			return typeof width === "number" && width > 0 && typeof height === "number" && height > 0;
		});

/**
 * Arrange a whole document: the tree is laid out, and the palettes keep the
 * places their own grid gives them, because a palette is an ordered block of
 * swatches rather than part of the hierarchy. Every arrange path goes through
 * here — Cmd+O, a new file's first open, and the hero — so they all produce the
 * same document.
 */
export const getLayoutedDocument = <N extends Node>(nodes: N[], edges: Edge[], direction: LayoutDirection = "TB"): N[] => {
	const treeNodes = nodes.filter((node) => !isPalette(node));
	if (treeNodes.length === 0) return nodes;

	const treeIds = new Set(treeNodes.map((node) => node.id));
	const treeEdges = edges.filter((edge) => treeIds.has(edge.source) && treeIds.has(edge.target));
	const { nodes: positioned } = getLayoutedElements(treeNodes, treeEdges, direction);
	const positionById = new Map(positioned.map((node) => [node.id, node.position]));

	return nodes.map((node) => {
		const position = positionById.get(node.id);
		return position ? { ...node, position } : node;
	});
};
