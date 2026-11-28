import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import { getNodeSize } from "@/lib/canvas";
import { MIN_EDGE_LENGTH, MIN_NODE_GAP, getLayoutedElements } from "@/lib/graphLayout";

/** A node with the size React Flow would report for it after rendering. */
const node = (id: string, measured: { width: number; height: number } = { width: 200, height: 80 }): Node => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	measured,
	data: { label: id },
});

const edge = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target });

const box = (n: Node) => {
	const { width, height } = getNodeSize(n);
	return { left: n.position.x, top: n.position.y, right: n.position.x + width, bottom: n.position.y + height, width, height };
};

const byId = (nodes: Node[], id: string): Node => {
	const found = nodes.find((candidate) => candidate.id === id);
	if (!found) throw new Error(`missing node ${id}`);
	return found;
};

/** Vertical gap between a parent's bottom edge and its child's top edge. */
const edgeLength = (nodes: Node[], source: string, target: string): number => box(byId(nodes, target)).top - box(byId(nodes, source)).bottom;

const overlaps = (a: Node, b: Node): boolean => {
	const first = box(a);
	const second = box(b);
	return first.left < second.right && second.left < first.right && first.top < second.bottom && second.top < first.bottom;
};

describe("getLayoutedElements", () => {
	it("leaves at least the minimum edge length between a node and its children", () => {
		const nodes = [node("main", { width: 320, height: 200 }), node("variant", { width: 320, height: 200 })];

		const { nodes: layouted } = getLayoutedElements(nodes, [edge("main", "variant")]);

		expect(edgeLength(layouted, "main", "variant")).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("keeps tall nodes from swallowing the edge gap", () => {
		const short = [node("main", { width: 200, height: 80 }), node("variant", { width: 200, height: 80 })];
		const tall = [node("main", { width: 200, height: 320 }), node("variant", { width: 200, height: 320 })];
		const edges = [edge("main", "variant")];

		const shortGap = edgeLength(getLayoutedElements(short, edges).nodes, "main", "variant");
		const tallGap = edgeLength(getLayoutedElements(tall, edges).nodes, "main", "variant");

		// The gap is measured from the rendered box, so a taller parent pushes the
		// child down by exactly that much instead of overlapping it.
		expect(tallGap).toBeCloseTo(shortGap, 5);
		expect(tallGap).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("separates wide siblings horizontally", () => {
		const nodes = [node("main", { width: 200, height: 80 }), node("left", { width: 360, height: 200 }), node("right", { width: 360, height: 200 })];

		const { nodes: layouted } = getLayoutedElements(nodes, [edge("main", "left"), edge("main", "right")]);

		const left = box(byId(layouted, "left"));
		const right = box(byId(layouted, "right"));
		const gap = left.left < right.left ? right.left - left.right : left.left - right.right;

		expect(gap).toBeGreaterThanOrEqual(MIN_NODE_GAP - 0.001);
		expect(overlaps(byId(layouted, "left"), byId(layouted, "right"))).toBe(false);
	});

	it("lays out a branching tree without overlapping any pair of nodes", () => {
		const nodes = [
			node("main", { width: 320, height: 200 }),
			node("variant-a", { width: 280, height: 160 }),
			node("variant-b", { width: 280, height: 160 }),
			node("sub-a", { width: 240, height: 120 }),
			node("token", { width: 200, height: 100 }),
			node("instance", { width: 200, height: 80 }),
		];
		const edges = [edge("main", "variant-a"), edge("main", "variant-b"), edge("variant-a", "sub-a"), edge("variant-a", "token"), edge("variant-b", "instance")];

		const { nodes: layouted } = getLayoutedElements(nodes, edges);

		for (let i = 0; i < layouted.length; i++) {
			for (let j = i + 1; j < layouted.length; j++) {
				expect(overlaps(layouted[i], layouted[j]), `${layouted[i].id} overlaps ${layouted[j].id}`).toBe(false);
			}
		}

		for (const { source, target } of edges) {
			expect(edgeLength(layouted, source, target)).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
		}
	});

	it("falls back to a default box for nodes that have not been measured", () => {
		const unmeasured: Node[] = [
			{ id: "main", type: "component", position: { x: 0, y: 0 }, data: { label: "main" } },
			{ id: "variant", type: "component", position: { x: 0, y: 0 }, data: { label: "variant" } },
		];

		const { nodes: layouted } = getLayoutedElements(unmeasured, [edge("main", "variant")]);

		expect(getNodeSize(byId(layouted, "main"))).toEqual({ width: 200, height: 80 });
		expect(edgeLength(layouted, "main", "variant")).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("honours a size the user set by resizing", () => {
		const resized: Node = { id: "main", type: "component", position: { x: 0, y: 0 }, style: { width: 400, height: 240 }, data: { label: "main" } };
		const nodes = [resized, node("variant", { width: 200, height: 80 })];

		const { nodes: layouted } = getLayoutedElements(nodes, [edge("main", "variant")]);

		expect(edgeLength(layouted, "main", "variant")).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("skips edges whose endpoints are not on the canvas", () => {
		const nodes = [node("main"), node("variant")];

		const { nodes: layouted } = getLayoutedElements(nodes, [edge("main", "variant"), edge("main", "missing")]);

		expect(layouted.map((candidate) => candidate.id).sort()).toEqual(["main", "variant"]);
		expect(edgeLength(layouted, "main", "variant")).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("returns the nodes it was given, with their data intact", () => {
		const nodes = [node("main"), node("variant")];
		const edges = [edge("main", "variant")];

		const layouted = getLayoutedElements(nodes, edges);

		expect(layouted.edges).toBe(edges);
		expect(layouted.nodes).toHaveLength(2);
		expect(layouted.nodes.map((candidate) => candidate.id).sort()).toEqual(["main", "variant"]);
		expect(byId(layouted.nodes, "main").measured).toEqual({ width: 200, height: 80 });
	});
});
