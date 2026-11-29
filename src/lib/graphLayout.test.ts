import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import { getNodeSize } from "@/lib/canvas";
import { createTailwindPalette, isPaletteNode } from "@/lib/colorPalettes";
import { MIN_EDGE_LENGTH, MIN_NODE_GAP, areTreeNodesMeasured, getLayoutedDocument, getLayoutedElements } from "@/lib/graphLayout";
import type { ComponentNodeData } from "@/types/component";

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

/** A component node as the canvas holds it before anything has measured it. */
const unmeasured = (id: string): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "main-component", description: "" },
});

describe("areTreeNodesMeasured", () => {
	it("holds until every node of the tree has reported a size", () => {
		expect(areTreeNodesMeasured([unmeasured("main")])).toBe(false);
		expect(areTreeNodesMeasured([node("main"), node("variant")])).toBe(true);
	});

	it("ignores a palette, whose swatches are hidden rather than laid out", () => {
		// A palette owns its grid, so its nodes come with the group and its swatches.
		const palette = createTailwindPalette([unmeasured("main")], []).nodes.filter((candidate) => isPaletteNode(candidate.data));

		// The swatches have never rendered, so they have no size — but the tree is ready.
		expect(palette.length).toBeGreaterThan(0);
		expect(areTreeNodesMeasured([node("main"), ...palette])).toBe(true);
	});
});

describe("getLayoutedDocument", () => {
	const planNodes = [unmeasured("main"), unmeasured("variant")];
	const planEdges = [edge("main", "variant")];

	it("arranges the tree and leaves the palette's own grid alone", () => {
		const created = createTailwindPalette(planNodes, planEdges);
		// The helper returns the document it was handed plus the grid it made.
		const paletteNodes = created.nodes.slice(planNodes.length);
		const nodes = [
			{ ...planNodes[0], measured: { width: 320, height: 200 } },
			{ ...planNodes[1], measured: { width: 320, height: 200 } },
			...paletteNodes,
		];

		const arranged = getLayoutedDocument(nodes, [...planEdges, ...created.edges]);

		// Hundreds of swatches folded into the tree would be unreadable, so every
		// palette node keeps the place the grid gives it.
		for (const paletteNode of paletteNodes) {
			expect(byId(arranged, paletteNode.id).position).toEqual(paletteNode.position);
		}
		expect(edgeLength(arranged, "main", "variant")).toBeGreaterThanOrEqual(MIN_EDGE_LENGTH - 0.001);
	});

	it("leaves a document that has no tree at all where it is", () => {
		const paletteOnly = createTailwindPalette([], []).nodes;

		expect(getLayoutedDocument(paletteOnly, [])).toBe(paletteOnly);
	});
});
