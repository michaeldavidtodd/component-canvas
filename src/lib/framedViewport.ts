import type { Rect, Viewport } from "@xyflow/react";

/**
 * How a landing canvas frames a block of nodes in the box it is given.
 *
 * The hero's portrait block and the chapter stages share one rule: the content
 * keeps `margin` pixels on every side, never renders larger than `maxZoom`
 * (it is a view of the canvas, not a second copy of the app), and never shrinks
 * below `minZoom` either — below that a card is a smudge, so a block wider than
 * the box runs past its right edge instead, having first been moved to the left
 * one. Only the horizontal axis is allowed to crop that way: the vertical is
 * capped by the fit, because a card sliced at the top or bottom reads as broken
 * rather than as continuing off-screen.
 */
export interface FramedViewportOptions {
	/** Space kept around the content, in pixels, on every side. */
	margin: number;
	minZoom: number;
	maxZoom: number;
}

export const getFramedViewport = (bounds: Rect, width: number, height: number, { margin, minZoom, maxZoom }: FramedViewportOptions): Viewport => {
	const frameWidth = Math.max(width - margin * 2, 1);
	const frameHeight = Math.max(height - margin * 2, 1);
	const heightFit = frameHeight / bounds.height;
	const fitZoom = Math.min(frameWidth / bounds.width, heightFit, maxZoom);
	// The readable floor wins sideways — content wider than the frame runs past its
	// right edge rather than shrinking to a smudge — but never vertically, so the
	// height caps whatever zoom the floor asks for.
	const zoom = Math.min(Math.max(fitZoom, minZoom), heightFit);
	// Content that fits is centred. Content that does not keeps its left edge put
	// and crops on the right, so the box reads as the same canvas scrolled to its
	// start rather than as a composition sliced on both sides.
	const fits = bounds.width * zoom <= frameWidth;
	const offsetX = fits ? (frameWidth - bounds.width * zoom) / 2 : 0;
	const offsetY = (frameHeight - bounds.height * zoom) / 2;
	// A viewport translates the content's origin, so the bounds' own offset comes off.
	return { x: offsetX + margin - bounds.x * zoom, y: offsetY + margin - bounds.y * zoom, zoom };
};
