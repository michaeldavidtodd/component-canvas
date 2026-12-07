import { describe, expect, it } from "vitest";
import type { Node } from "@xyflow/react";

import { getNodeSize, getCanvasDetailLevel, MIN_ZOOM } from "@/lib/canvas";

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

describe("getCanvasDetailLevel", () => {
	it("keeps full detail while the card's text stays legible", () => {
		expect(getCanvasDetailLevel(2)).toBe("full");
		expect(getCanvasDetailLevel(1)).toBe("full");
		expect(getCanvasDetailLevel(0.8)).toBe("full");
	});

	it("drops to compact detail once the detail rows stop reading", () => {
		expect(getCanvasDetailLevel(0.79)).toBe("compact");
		expect(getCanvasDetailLevel(0.5)).toBe("compact");
		expect(getCanvasDetailLevel(0.4)).toBe("compact");
	});

	it("keeps only the icon at the smallest zoom", () => {
		expect(getCanvasDetailLevel(0.39)).toBe("icon");
		expect(getCanvasDetailLevel(MIN_ZOOM)).toBe("icon");
	});
});
