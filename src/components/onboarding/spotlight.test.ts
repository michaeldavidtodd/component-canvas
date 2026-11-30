import { describe, expect, it } from "vitest";

import { inflateRect, placePanel, unionRects, type Rect, type Size } from "@/components/onboarding/spotlight";

const viewport: Size = { width: 1440, height: 900 };
const panel: Size = { width: 380, height: 240 };

const insideViewport = (position: { top: number; left: number }, size: Size, screen: Size) =>
	position.top >= 0 && position.left >= 0 && position.top + size.height <= screen.height && position.left + size.width <= screen.width;

describe("unionRects", () => {
	it("frames every match at once", () => {
		const union = unionRects([
			{ top: 100, left: 100, width: 50, height: 50 },
			{ top: 300, left: 400, width: 100, height: 20 },
		]);

		expect(union).toEqual({ top: 100, left: 100, width: 400, height: 220 });
	});

	it("has no box when nothing matched", () => {
		expect(unionRects([])).toBeNull();
	});
});

describe("inflateRect", () => {
	it("pads each side by its own amount", () => {
		const padded = inflateRect({ top: 100, left: 100, width: 40, height: 40 }, { top: 20, right: 0, bottom: 20, left: 0 });

		expect(padded).toEqual({ top: 80, left: 100, width: 40, height: 80 });
	});

	it("falls back to the default pad", () => {
		const padded = inflateRect({ top: 100, left: 100, width: 40, height: 40 });

		expect(padded).toEqual({ top: 88, left: 88, width: 64, height: 64 });
	});
});

describe("placePanel", () => {
	it("centres when there is nothing to point at", () => {
		expect(placePanel(null, panel, viewport)).toEqual({ top: 330, left: 530 });
	});

	it("sits above a hole in the bottom band", () => {
		const hole: Rect = { top: 700, left: 500, width: 440, height: 48 };

		expect(placePanel(hole, panel, viewport)).toEqual({ top: 444, left: 530 });
	});

	it("sits below a hole in the top band", () => {
		const hole: Rect = { top: 48, left: 0, width: 1440, height: 40 };

		expect(placePanel(hole, panel, viewport)).toEqual({ top: 104, left: 530 });
	});

	it("moves beside a tall spotlight when neither band fits", () => {
		const hole: Rect = { top: 180, left: 120, width: 300, height: 500 };
		const position = placePanel(hole, panel, viewport);

		expect(position.left).toBe(436);
		expect(insideViewport(position, panel, viewport)).toBe(true);
	});

	it("stays on screen on a phone where nothing fits", () => {
		const screen: Size = { width: 390, height: 780 };
		const size: Size = { width: 358, height: 240 };
		const hole: Rect = { top: 60, left: 0, width: 390, height: 560 };
		const position = placePanel(hole, size, screen);

		expect(position).toEqual({ top: 524, left: 16 });
		expect(insideViewport(position, size, screen)).toBe(true);
	});

	it("never overflows when the panel is taller than the viewport allows", () => {
		const size: Size = { width: 358, height: 700 };
		const screen: Size = { width: 390, height: 780 };
		const position = placePanel(null, size, screen);

		expect(position.top).toBe(40);
		expect(insideViewport(position, size, screen)).toBe(true);
	});
});
