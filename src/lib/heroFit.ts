import { getViewportForBounds, type Rect, type Viewport } from "@xyflow/react";

import { MIN_ZOOM } from "@/lib/canvas";
import { getFramedViewport } from "@/lib/framedViewport";

/**
 * How the hero frames the plan in its canvas, kept here because it has to hold at
 * every width and height the page can be given: the plan keeps a margin on every
 * side of the box that shows it.
 *
 * The breakpoint matches the hero's CSS. Above it the canvas is a full-bleed
 * background behind the copy, so the plan is composed in the band to the right of
 * the headline rather than under it. At or below it the canvas is an in-flow block
 * under the copy, and the block's own box is the frame.
 */
export const WIDE_AREA_MIN_WIDTH = 1150;
const WIDE_AREA = { left: 0.4, right: 0.97, top: 0.1, bottom: 0.9 };

/**
 * The margin the portrait block keeps around the plan, in pixels, on every side.
 * It is also the band the block fades out over (see `.lp-hero-canvas` in
 * landing.css), so the plan has to stay clear of it rather than merely inside the
 * block: nearer the edge than this and the cards there dissolve into the page
 * instead of showing a margin.
 */
export const PORTRAIT_MARGIN = 16;

/**
 * A whole-plan fit in portrait lands near 0.3, where a card is a smudge. The floor
 * keeps the cards at a size a phone can read; where the plan is then wider than the
 * frame it runs past the right edge instead, which is what a canvas does.
 */
const PORTRAIT_MIN_ZOOM = 0.5;

/**
 * The hero renders the plan smaller than 1:1 — it is a backdrop beside the copy,
 * not a second copy of the app — so the fit is capped below 1 even where the plan
 * would fit at native size.
 */
const MAX_FIT_ZOOM = 0.75;
const AREA_PADDING = 0.03;

/**
 * The viewport that frames `bounds` in a canvas of `width` by `height`.
 *
 * The portrait block has no slack vertically: its height comes from the viewport,
 * not from the plan, so a plan taller than the block would be cropped at the top
 * and bottom edges — and those edges are the fade band, so the cards there would
 * read as sliced off. That is the framing `getFramedViewport` keeps, shared with
 * the chapter stages; the wide composition bands the plan beside the copy
 * instead, which is the hero's own rule.
 */
export const getHeroViewport = (bounds: Rect, width: number, height: number): Viewport => {
	if (width >= WIDE_AREA_MIN_WIDTH) {
		const areaWidth = width * (WIDE_AREA.right - WIDE_AREA.left);
		const areaHeight = height * (WIDE_AREA.bottom - WIDE_AREA.top);
		const { x, y, zoom } = getViewportForBounds(bounds, areaWidth, areaHeight, MIN_ZOOM, MAX_FIT_ZOOM, AREA_PADDING);
		return { x: x + width * WIDE_AREA.left, y: y + height * WIDE_AREA.top, zoom };
	}

	return getFramedViewport(bounds, width, height, { margin: PORTRAIT_MARGIN, minZoom: PORTRAIT_MIN_ZOOM, maxZoom: MAX_FIT_ZOOM });
};
