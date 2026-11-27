import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData, TokenType } from "@/types/component";
import { DEFAULT_COLOR_THEME_ID, isDefaultColorTheme } from "@/lib/colorThemes";
import { getDefaultTokenFormat, isAliasToken, isColorToken, toCssColor } from "@/lib/tokenValues";

/** The minimum a node has to look like for the resolution helpers below. */
type NodeLookupLike = ReadonlyMap<string, { data: Record<string, unknown> }>;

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

/** The literal a token resolves to and the color that literal holds. */
export interface TokenColorResolution {
	/** Id of the literal token holding the value. */
	literalId: string;
	/** Type of that literal, e.g. "color". `undefined` when the token never set one. */
	tokenType?: TokenType;
	/** CSS color the literal holds, or null when it can't be read. */
	swatch: string | null;
}

/**
 * The token an alias follows in a theme: its own binding for that theme, or the
 * token its edge points at. The edge is the default theme's binding, so a theme
 * that sets nothing follows the graph.
 */
export const getAliasTargetId = (data: ComponentNodeData, tokenId: string, parentIdByNodeId: ReadonlyMap<string, string>, themeId: string = DEFAULT_COLOR_THEME_ID): string | undefined =>
	(isDefaultColorTheme(themeId) ? undefined : data.tokenThemeLiterals?.[themeId]) ?? parentIdByNodeId.get(tokenId);

/**
 * Follow a token down its alias chain to the literal that holds the value.
 * Alias tokens carry only a name, so this is what tells a caller whether a token
 * resolves to a color at all. Null when the chain dead-ends or loops.
 *
	 * A theme changes which token an alias follows; the rest of the walk is the
 * same, and the literal it reaches is where the value is read.
 */
export const resolveTokenColor = (tokenId: string, nodeLookup: NodeLookupLike, parentIdByNodeId: ReadonlyMap<string, string>, themeId: string = DEFAULT_COLOR_THEME_ID): TokenColorResolution | null => {
	const seen = new Set<string>();
	let currentId: string | undefined = tokenId;

	while (currentId && !seen.has(currentId)) {
		seen.add(currentId);

		const node = nodeLookup.get(currentId);
		if (!node) return null;

		const data = node.data as ComponentNodeData;
		if (data.componentType !== "token") return null;

		if (!isAliasToken(data.tokenKind)) {
			const format = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
			return { literalId: currentId, tokenType: data.tokenType, swatch: toCssColor(data.tokenValue, format) };
		}

		currentId = getAliasTargetId(data, currentId, parentIdByNodeId, themeId);
	}

	return null;
};

/** The CSS color a token stands for, or null when it doesn't resolve to one. */
export const resolveTokenSwatch = (tokenId: string, nodeLookup: NodeLookupLike, parentIdByNodeId: ReadonlyMap<string, string>, themeId: string = DEFAULT_COLOR_THEME_ID): string | null => {
	const resolution = resolveTokenColor(tokenId, nodeLookup, parentIdByNodeId, themeId);
	return resolution && isColorToken(resolution.tokenType) ? resolution.swatch : null;
};

/**
 * Resolve a swatch color for every token node.
 *
 * Literal color tokens use their own value; aliases follow what they reference
 * for the theme being shown, which lets the map show the color a token resolves
 * to in that theme.
 */
export const buildTokenSwatchMap = (nodes: Node<ComponentNodeData>[], edges: Edge[], themeId: string = DEFAULT_COLOR_THEME_ID): Map<string, string> => {
	const nodeLookup = new Map(nodes.map((node) => [node.id, node]));
	const parentIdByNodeId = buildTokenParentMap(edges);

	const swatches = new Map<string, string>();
	for (const node of nodes) {
		if (node.data.componentType !== "token") continue;
		const color = resolveTokenSwatch(node.id, nodeLookup, parentIdByNodeId, themeId);
		if (color) swatches.set(node.id, color);
	}

	return swatches;
};
