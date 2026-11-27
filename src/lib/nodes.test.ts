import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import { normalizeNodes } from "@/lib/nodes";

const node = (overrides: Partial<Node> = {}): Node =>
	({
		id: "a",
		type: "component",
		position: { x: 0, y: 0 },
		data: { label: "A" },
		...overrides,
	}) as Node;

describe("normalizeNodes", () => {
	it("drops the cached measurement and drag state", () => {
		const [normalized] = normalizeNodes([node({ measured: { width: 180, height: 60 }, dragging: true })]);
		expect(normalized).not.toHaveProperty("measured");
		expect(normalized).not.toHaveProperty("dragging");
	});

	it("drops legacy style dimensions but keeps other style entries", () => {
		const [normalized] = normalizeNodes([node({ style: { width: 200, height: 80, stroke: "#000" } })]);
		expect(normalized.style).toEqual({ stroke: "#000" });
	});

	it("keeps the size chosen with the resizer", () => {
		const [normalized] = normalizeNodes([node({ width: 240, height: 120 })]);
		expect(normalized.width).toBe(240);
		expect(normalized.height).toBe(120);
	});
});
