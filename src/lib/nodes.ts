import { Node } from "@xyflow/react";

/**
 * React Flow caches each node's rendered size in `measured` and uses that cache
 * for hit-testing (box selection, drag bounds). Saved projects persist the
 * cache, so a node whose content changed since the save can carry a stale size
 * and be missed by a selection rectangle that visually covers it. Dropping the
 * cache on load makes React Flow re-measure from the DOM, so selection geometry
 * always matches what's on screen.
 *
 * Older projects also stored the node size in `style.width`/`style.height`. That
 * makes React Flow size the wrapper independently of the card inside it, which
 * is what the minimap and selection use. Node components now drive their own
 * size (an explicit `width`/`height` after a resize, content otherwise), so the
 * legacy style dimensions are dropped and only the real size remains.
 */
export const normalizeNodes = <N extends Node>(nodes: N[]): N[] =>
	nodes.map(({ measured: _measured, dragging: _dragging, style, ...node }) => {
		if (!style) return node as N;
		const { width: _width, height: _height, ...layoutStyle } = style;
		return { ...node, style: layoutStyle } as N;
	});
