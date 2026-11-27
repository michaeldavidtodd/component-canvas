import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import { getNodeSize } from "@/lib/canvas";

const node = (overrides: Partial<Node> = {}): Node =>
	({
		id: "a",
		type: "component",
		position: { x: 0, y: 0 },
		data: { label: "A" },
		...overrides,
	}) as Node;

describe("getNodeSize", () => {
	it("uses the rendered size", () => {
		expect(getNodeSize(node({ measured: { width: 180, height: 60 }, width: 240, height: 120 }))).toEqual({ width: 180, height: 60 });
	});

	it("falls back to an explicit resize before measurement", () => {
		expect(getNodeSize(node({ width: 240, height: 120 }))).toEqual({ width: 240, height: 120 });
	});

	it("falls back to the legacy style size and then the defaults", () => {
		expect(getNodeSize(node({ style: { width: 220, height: 90 } }))).toEqual({ width: 220, height: 90 });
		expect(getNodeSize(node())).toEqual({ width: 200, height: 80 });
	});
});
