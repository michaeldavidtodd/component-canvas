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

	it("goes to the side a step asked for even when another band has room", () => {
		// The same bottom-band hole the panel would sit above on its own; the step
		// asked for the side, so the panel goes beside the hole instead.
		const hole: Rect = { top: 700, left: 500, width: 440, height: 48 };
		const position = placePanel(hole, panel, viewport, "right");

		expect(position).toEqual({ top: 604, left: 956 });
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

	it("pushes into the viewport on the asked-for side when it has no room", () => {
		// A full-width dock leaves no room beside the hole: the panel still goes
		// to the asked-for side, pushed against the viewport edge.
		const screen: Size = { width: 390, height: 780 };
		const size: Size = { width: 358, height: 240 };
		const hole: Rect = { top: 60, left: 0, width: 390, height: 560 };

		expect(placePanel(hole, size, screen, "right")).toEqual({ top: 220, left: 16 });
	});

	it("keeps the dock band clear when the asked-for side has no room", () => {
		// A menu card nearly as wide as the window leaves no room beside the hole:
		// the panel is pushed to the right edge instead of falling to the bottom,
		// so the dock nav under the card stays in view.
		const hole: Rect = { top: 100, left: 40, width: 1220, height: 776 };
		const size: Size = { width: 380, height: 430 };
		const dockTop = 828;
		const position = placePanel(hole, size, viewport, "right");

		expect(position).toEqual({ top: 273, left: 1044 });
		expect(position.top + size.height).toBeLessThan(dockTop);
		expect(insideViewport(position, size, viewport)).toBe(true);
	});

	it("sits to the left a step asked for when the target stays clear", () => {
		// The menu's view rows sit on the left of the card, so a step anchors its panel
		// to the left of the dock. With room to spare the panel lands there and the row
		// it points at stays uncovered.
		const hole: Rect = { top: 600, left: 500, width: 440, height: 48 };
		const ring: Rect = { top: 608, left: 520, width: 200, height: 32 };
		const position = placePanel(hole, panel, viewport, "left", ring);

		expect(position).toEqual({ top: 504, left: 104 });
		expect(insideViewport(position, panel, viewport)).toBe(true);
	});

	it("crosses to the right when the left placement would cover the target", () => {
		// A menu card nearly as wide as the window leaves no room on the left: the panel
		// is pushed against the left edge, which would cover the row the step points at,
		// so it crosses to the right instead.
		const hole: Rect = { top: 600, left: 200, width: 1000, height: 48 };
		const ring: Rect = { top: 608, left: 250, width: 200, height: 32 };
		const position = placePanel(hole, panel, viewport, "left", ring);

		expect(position).toEqual({ top: 504, left: 1044 });
		expect(insideViewport(position, panel, viewport)).toBe(true);
	});

	it("never overflows when the panel is taller than the viewport allows", () => {
		const size: Size = { width: 358, height: 700 };
		const screen: Size = { width: 390, height: 780 };
		const position = placePanel(null, size, screen);

		expect(position.top).toBe(40);
		expect(insideViewport(position, size, screen)).toBe(true);
	});
});
