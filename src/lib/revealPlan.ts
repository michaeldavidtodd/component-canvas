import type { Edge, Node } from "@xyflow/react";

/**
 * How a plan assembles on screen.
 *
 * Every landing canvas — the hero and each chapter stage — reveals its document
 * in reading order: a card appears, then the edge that grows its child, then the
 * child. The order is derived from the document rather than kept by hand, so a
 * stage that changes shape still reveals root first, and no card waits on a
 * delay that belongs to a different set of nodes.
 */

export interface AssemblyStep {
	kind: "node" | "edge";
	id: string;
}

/** Delay before the first step, and the gap between consecutive steps. */
export const ASSEMBLY_START_MS = 350;
export const ASSEMBLY_STEP_MS = 150;

/**
 * The order a document assembles in: each root card, then — depth first — the
 * edge that grows a child and the child itself. Every card and connector is
 * visited once.
 *
 * `nodes` should be the ones on screen; a node that is not listed never enters
 * the order, so a caller hiding part of a document (the hero hides its palette)
 * gives the visible set together with the edges between them.
 */
export const getAssemblyOrder = (nodes: readonly Node[], edges: readonly Edge[]): AssemblyStep[] => {
	const childrenBySource = new Map<string, Edge[]>();
	for (const edge of edges) {
		const siblings = childrenBySource.get(edge.source) ?? [];
		siblings.push(edge);
		childrenBySource.set(edge.source, siblings);
	}

	const childIds = new Set(edges.map((edge) => edge.target));
	const order: AssemblyStep[] = [];
	const visit = (id: string) => {
		order.push({ kind: "node", id });
		for (const edge of childrenBySource.get(id) ?? []) {
			order.push({ kind: "edge", id: edge.id });
			visit(edge.target);
		}
	};
	for (const node of nodes) {
		if (!childIds.has(node.id)) visit(node.id);
	}
	return order;
};

/** When each card and connector of an order starts, keyed by id. */
export interface RevealDelays {
	node: ReadonlyMap<string, number>;
	edge: ReadonlyMap<string, number>;
}

export const getRevealDelays = (order: readonly AssemblyStep[]): RevealDelays => {
	const node = new Map<string, number>();
	const edge = new Map<string, number>();
	order.forEach((step, index) => {
		(step.kind === "node" ? node : edge).set(step.id, ASSEMBLY_START_MS + index * ASSEMBLY_STEP_MS);
	});
	return { node, edge };
};

/**
 * The document plus what its reveal needs: each card stamped with the delay its
 * CSS animation reads (as the `--stagger-delay` custom property), and each
 * connector carrying its own in `data.delay`, which the reveal edge renders.
 */
export const withRevealDelays = <N extends Node, E extends Edge>(nodes: readonly N[], edges: readonly E[], delays: RevealDelays): { nodes: N[]; edges: E[] } => ({
	nodes: nodes.map((node) => {
		const delay = delays.node.get(node.id);
		return delay === undefined ? node : ({ ...node, style: { ...node.style, "--stagger-delay": `${delay}ms` } } as N);
	}),
	edges: edges.map((edge) => {
		const delay = delays.edge.get(edge.id);
		return delay === undefined ? edge : ({ ...edge, data: { ...edge.data, delay } } as E);
	}),
});
