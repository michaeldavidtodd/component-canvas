import type { Edge } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { DEFAULT_COLOR_THEME_ID } from "@/lib/colorThemes";
import { isSemanticToken } from "@/lib/tokenValues";

/**
 * The semantic layer: segments chained by parent edges into one alias name.
 *
 * A semantic token contributes a single segment (`foreground`); the alias is
 * every segment from the root down (`brand.primary.foreground`), and each leaf
 * alias maps to one literal per theme. Keeping the name derived from the chain
 * means a token is renamed once, where the relationship is, and every screen
 * that shows the alias follows.
 */

/** The minimum a node has to look like for the helpers below. */
type NodeLookupLike = ReadonlyMap<string, { data: Record<string, unknown> }>;

/** The minimum a token list has to look like. */
type TokenLike = { id: string; data: ComponentNodeData };

/**
 * The parent each node resolves through: its first incoming edge, matching the
 * precedence the rest of the graph views use.
 */
export const buildTokenParentMap = (edges: Edge[]): Map<string, string> => {
	const parentIdByNodeId = new Map<string, string>();
	for (const edge of edges) {
		if (!parentIdByNodeId.has(edge.target)) parentIdByNodeId.set(edge.target, edge.source);
	}
	return parentIdByNodeId;
};

/**
 * The segment a token adds to its alias. An untouched or half-typed segment
 * falls back to the label, which mirrors it while the user edits.
 */
export const getTokenSegment = (data: ComponentNodeData): string => data.tokenSegment?.trim() || data.label;

/**
 * The alias a token resolves to: its own segment, preceded by the segments of
 * the semantic tokens above it. A literal is its own name, and a chain that
 * runs into a group (or a cycle) simply ends there.
 */
export const getTokenPath = (tokenId: string, nodeLookup: NodeLookupLike, parentIdByNodeId: ReadonlyMap<string, string>): string => {
	const segments: string[] = [];
	const seen = new Set<string>();
	let currentId: string | undefined = tokenId;

	while (currentId && !seen.has(currentId)) {
		seen.add(currentId);

		const node = nodeLookup.get(currentId);
		if (!node) break;

		const data = node.data as ComponentNodeData;
		if (data.componentType !== "token") break;
		if (!isSemanticToken(data.tokenKind)) {
			// A literal is the whole name, and it can't sit inside an alias.
			if (segments.length === 0) segments.unshift(data.label);
			break;
		}

		segments.unshift(getTokenSegment(data));
		currentId = parentIdByNodeId.get(currentId);
	}

	return segments.join(".");
};

/** Convenience wrapper for callers that hold the whole document's edges. */
export const getTokenPathFromEdges = (tokenId: string, nodeLookup: NodeLookupLike, edges: Edge[]): string => getTokenPath(tokenId, nodeLookup, buildTokenParentMap(edges));

/**
 * The names a card draws for a token: its own segment as the title, and the
 * full alias only when the chain above it makes that name longer than the
 * segment. A root segment and a literal are named by one line alone, and a
 * migrated segment that happens to contain dots is still one segment.
 */
export const getTokenNames = (data: ComponentNodeData, alias: string): { title: string; alias: string | undefined } => {
	const title = data.componentType === "token" && isSemanticToken(data.tokenKind) ? getTokenSegment(data) : data.label;
	return { title, alias: alias === title ? undefined : alias };
};

/**
 * The literal a semantic token maps to in a theme. A theme that sets nothing
 * follows the default theme, so a plan only names the themes that differ.
 */
export const getThemeLiteralId = (data: ComponentNodeData, themeId: string = DEFAULT_COLOR_THEME_ID): string | undefined =>
	data.tokenThemeLiterals?.[themeId] ?? data.tokenThemeLiterals?.[DEFAULT_COLOR_THEME_ID];

/**
 * Ids of the semantic tokens that have segments beneath them.
 *
 * A segment with children is a branch of the alias rather than an alias itself:
 * it contributes to the name, and its values live on the leaves. Callers that
 * offer aliases for assignment or report missing values use this to skip them.
 */
export const listBranchTokenIds = (nodes: readonly TokenLike[], edges: Edge[]): Set<string> => {
	const semanticIds = new Set(nodes.filter((node) => node.data.componentType === "token" && isSemanticToken(node.data.tokenKind)).map((node) => node.id));

	const branchIds = new Set<string>();
	for (const edge of edges) {
		if (semanticIds.has(edge.source) && semanticIds.has(edge.target)) branchIds.add(edge.source);
	}

	return branchIds;
};