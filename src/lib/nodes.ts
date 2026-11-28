import { Node, Edge } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { normalizeEdges } from "@/lib/edges";
import { migrateTokenModel } from "@/lib/tokenModelMigration";

/**
 * React Flow caches each node's rendered size in `measured` and uses that cache
 * for hit-testing (box selection, drag bounds). Saved projects persist the
 * cache, so a node whose content changed since the save can carry a stale size
 * and be missed by a selection rectangle that visually covers it. Dropping the
 * cache on load makes React Flow re-measure from the DOM, so selection geometry
 * always matches what's on screen.
 *
 * Older projects also stored the node size in `style.width`/`style.height`, and
 * versions after the first resize fix stored an explicit `width`/`height` on the
 * node. Both pinned React Flow's wrapper, which is what the minimap and
 * selection use, independently of the card inside it. Sizing is now
 * content-driven with a `data.maxWidth` cap, so those fields are dropped and an
 * explicit width is carried over as the cap.
 */
export const normalizeNodes = <N extends Node>(nodes: N[]): N[] =>
	nodes.map((node) => {
		const { measured: _measured, dragging: _dragging, width, height: _height, style, ...rest } = node as Node<Record<string, unknown>>;
		const normalized: Node<Record<string, unknown>> = { ...rest };

		if (style) {
			const { width: _styleWidth, height: _styleHeight, ...layoutStyle } = style;
			normalized.style = layoutStyle;
		}

		// A width picked before the card became content-sized becomes the cap.
		if (typeof width === "number") {
			normalized.data = { ...rest.data, maxWidth: rest.data?.maxWidth ?? width };
		}

		return normalized as N;
	});

/**
 * Prepare a saved document for the canvas: drop React Flow's cached state, give
 * edges their rendered shape, and bring the token model up to date.
 *
 * Every load path goes through here, so a project saved under an older model is
 * repaired once on open instead of drifting into an invalid state.
 */
export const normalizeDocument = (nodes: Node<ComponentNodeData>[], edges: Edge[]): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } => {
	const migrated = migrateTokenModel({ nodes, edges });
	return { nodes: normalizeNodes(migrated.nodes), edges: normalizeEdges(migrated.edges) };
};
