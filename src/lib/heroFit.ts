import { getViewportForBounds, type Rect, type Viewport } from "@xyflow/react";

import { MIN_ZOOM } from "@/lib/canvas";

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
 * read as sliced off. The height is therefore the ceiling on the zoom: the plan
 * shrinks to keep its margin rather than running past the frame.
 */
export const getHeroViewport = (bounds: Rect, width: number, height: number): Viewport => {
	if (width >= WIDE_AREA_MIN_WIDTH) {
		const areaWidth = width * (WIDE_AREA.right - WIDE_AREA.left);
		const areaHeight = height * (WIDE_AREA.bottom - WIDE_AREA.top);
		const { x, y, zoom } = getViewportForBounds(bounds, areaWidth, areaHeight, MIN_ZOOM, MAX_FIT_ZOOM, AREA_PADDING);
		return { x: x + width * WIDE_AREA.left, y: y + height * WIDE_AREA.top, zoom };
	}

	const frameWidth = Math.max(width - PORTRAIT_MARGIN * 2, 1);
	const frameHeight = Math.max(height - PORTRAIT_MARGIN * 2, 1);
	const heightFit = frameHeight / bounds.height;
	const fitZoom = Math.min(frameWidth / bounds.width, heightFit, MAX_FIT_ZOOM);
	// The readable floor wins sideways — a plan wider than the frame runs past its
	// right edge rather than shrinking to a smudge — but never vertically, so the
	// height caps whatever zoom the floor asks for.
	const zoom = Math.min(Math.max(fitZoom, PORTRAIT_MIN_ZOOM), heightFit);
	// A plan that fits is centred. One that does not keeps its left edge put and
	// crops on the right, so the block reads as the same canvas scrolled to its
	// start rather than as a card sliced in half on both sides.
	const fits = bounds.width * zoom <= frameWidth;
	const offsetX = fits ? (frameWidth - bounds.width * zoom) / 2 : 0;
	const offsetY = (frameHeight - bounds.height * zoom) / 2;
	// A viewport translates the plan's origin, so the bounds' own offset comes off.
	return { x: offsetX + PORTRAIT_MARGIN - bounds.x * zoom, y: offsetY + PORTRAIT_MARGIN - bounds.y * zoom, zoom };
};
