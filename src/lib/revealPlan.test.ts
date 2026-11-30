import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import { ASSEMBLY_START_MS, ASSEMBLY_STEP_MS, getAssemblyOrder, getRevealDelays, withRevealDelays } from "@/lib/revealPlan";

const node = (id: string): Node => ({ id, type: "component", position: { x: 0, y: 0 }, data: { label: id } });
const edge = (source: string, target: string): Edge => ({ id: `${source}-${target}`, source, target });

const names = (order: ReturnType<typeof getAssemblyOrder>) => order.map((step) => `${step.kind}:${step.id}`);

describe("getAssemblyOrder", () => {
	it("grows each child from the edge that reaches it", () => {
		const order = getAssemblyOrder([node("root"), node("left"), node("right")], [edge("root", "left"), edge("root", "right")]);
		expect(names(order)).toEqual(["node:root", "edge:root-left", "node:left", "edge:root-right", "node:right"]);
	});

	it("reads depth first, so a grandchild follows its own branch", () => {
		const order = getAssemblyOrder([node("root"), node("child"), node("grandchild")], [edge("root", "child"), edge("child", "grandchild")]);
		expect(names(order)).toEqual(["node:root", "edge:root-child", "node:child", "edge:child-grandchild", "node:grandchild"]);
	});

	it("leaves out a card the caller did not list, and the edges it would have carried", () => {
		// The hero hides its palette this way: the visible plan is listed on its own.
		const order = getAssemblyOrder([node("root"), node("child")], [edge("root", "child")]);
		expect(names(order)).toEqual(["node:root", "edge:root-child", "node:child"]);
		expect(names(getAssemblyOrder([node("root")], []))).toEqual(["node:root"]);
	});
});

describe("getRevealDelays", () => {
	it("starts each step one beat after the last", () => {
		const delays = getRevealDelays(getAssemblyOrder([node("a"), node("b")], [edge("a", "b")]));
		expect(delays.node.get("a")).toBe(ASSEMBLY_START_MS);
		expect(delays.edge.get("a-b")).toBe(ASSEMBLY_START_MS + ASSEMBLY_STEP_MS);
		expect(delays.node.get("b")).toBe(ASSEMBLY_START_MS + ASSEMBLY_STEP_MS * 2);
	});
});

describe("withRevealDelays", () => {
	it("stamps the delay where the CSS and the edge read it, leaving the rest of the document alone", () => {
		const nodes = [node("a"), node("b"), { ...node("hidden"), hidden: true }];
		const edges = [edge("a", "b")];
		const stamped = withRevealDelays(nodes, edges, getRevealDelays(getAssemblyOrder([nodes[0], nodes[1]], edges)));

		expect(stamped.nodes[0].style).toEqual({ "--stagger-delay": `${ASSEMBLY_START_MS}ms` });
		expect(stamped.edges[0].data).toEqual({ delay: ASSEMBLY_START_MS + ASSEMBLY_STEP_MS });
		// A card outside the order keeps the node it was given.
		expect(stamped.nodes[2]).toBe(nodes[2]);
	});
});
