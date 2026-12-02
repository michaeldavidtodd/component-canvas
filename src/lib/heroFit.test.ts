import { describe, expect, it } from "vitest";
import type { Rect } from "@xyflow/react";

import { getHeroViewport, PORTRAIT_MARGIN, WIDE_AREA_MIN_WIDTH } from "@/lib/heroFit";

/** The sample structure the hero renders, at the size the layout arranges it to. */
const PLAN: Rect = { x: 50, y: 50, width: 848, height: 676 };

/** Where the plan lands in the canvas, as the gaps it leaves on each side. */
const gaps = (bounds: Rect, width: number, height: number) => {
	const { x, y, zoom } = getHeroViewport(bounds, width, height);
	return {
		left: x + bounds.x * zoom,
		top: y + bounds.y * zoom,
		right: width - (x + (bounds.x + bounds.width) * zoom),
		bottom: height - (y + (bounds.y + bounds.height) * zoom),
		zoom,
	};
};

/** Blocks the hero's own CSS can produce below the breakpoint. */
const portraitSizes = [[360, 380], [390, 380], [480, 380], [640, 380], [768, 380], [900, 380], [1024, 380], [1149, 380], [1149, 420], [1149, 440]];

/** Just under the hero's breakpoint. */
const belowBreakpoint = [1024, 900, 768, 640, 480, 390, 360, 320];

describe("hero framing", () => {
	it("keeps a margin above and below the plan at every portrait width and height", () => {
		for (const [width, height] of portraitSizes) {
			const { top, bottom } = gaps(PLAN, width, height);
			expect(top, `${width}x${height} top`).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
			expect(bottom, `${width}x${height} bottom`).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
		}
	});

	it("keeps a margin above and below even where the block is shorter than the plan needs", () => {
		// The CSS floor makes this block unlikely, but the framing must not crop the
		// plan if it ever happens: it shrinks the plan instead.
		const short = gaps(PLAN, 1149, 294);
		expect(short.top).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
		expect(short.bottom).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
		expect(short.zoom).toBeLessThan(0.5);
	});

	it("keeps a margin on the left at every portrait width", () => {
		for (const width of belowBreakpoint) {
			const { left } = gaps(PLAN, width, 380);
			expect(left, `${width} left`).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
		}
	});

	it("keeps a margin on the right wherever the plan fits", () => {
		// Narrower blocks still run the plan past the right edge on purpose: the
		// readable zoom wins there, and the block fades that edge out.
		for (const width of belowBreakpoint.filter((candidate) => candidate >= 520)) {
			const { right } = gaps(PLAN, width, 380);
			expect(right, `${width} right`).toBeGreaterThanOrEqual(PORTRAIT_MARGIN - 0.01);
		}
		const narrow = gaps(PLAN, 390, 380);
		expect(narrow.right).toBeLessThan(0);
		expect(narrow.zoom).toBe(0.5);
	});

	it("leaves the plan readable where the block is tall enough for it", () => {
		const { zoom } = gaps(PLAN, 1024, 380);
		expect(zoom).toBeGreaterThanOrEqual(0.5);
	});

	it("frames the plan inside the copy's band above the breakpoint", () => {
		const width = WIDE_AREA_MIN_WIDTH + 250;
		const height = 900;
		const { left, right, top, bottom } = gaps(PLAN, width, height);
		// The copy owns the left 40% of the canvas, and the band keeps a little room
		// at its right and on both of its sides.
		expect(left).toBeGreaterThanOrEqual(width * 0.4);
		expect(right).toBeGreaterThan(width * 0.03 - 1);
		expect(top).toBeGreaterThanOrEqual(height * 0.1 - 1);
		expect(bottom).toBeGreaterThanOrEqual(height * 0.1 - 1);
	});
});
