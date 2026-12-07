import type { Node } from "@xyflow/react";

import type { ComponentNodeData, TokenType } from "@/types/component";
import { isPaletteSwatch } from "@/lib/colorPalettes";
import { DEFAULT_COLOR_THEME_ID } from "@/lib/colorThemes";
import { getThemeLiteralId } from "@/lib/semanticTokens";
import { getDefaultTokenFormat, isColorToken, isSemanticToken, toCssColor } from "@/lib/tokenValues";

/** The minimum a node has to look like for the resolution helpers below. */
type NodeLookupLike = ReadonlyMap<string, { data: Record<string, unknown> }>;

/** The literal a token resolves to and the color that literal holds. */
export interface TokenColorResolution {
	/** Id of the literal token holding the value. */
	literalId: string;
	/** Type of that literal, e.g. "color". `undefined` when the token never set one. */
	tokenType?: TokenType;
	/** CSS color the literal holds, or null when it can't be read. */
	swatch: string | null;
	/**
	 * The name of the palette cell the literal imports (`Indigo 50`), so a read-out
	 * can name the color instead of printing its notation. Absent for a literal
	 * that holds a value of its own — there is no name to give, only the value.
	 */
	swatchLabel?: string;
}

/** A literal's own value, read in the notation it declares. */
const resolveLiteral = (literalId: string, data: ComponentNodeData): TokenColorResolution => {
	const format = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
	return {
		literalId,
		tokenType: data.tokenType,
		swatch: toCssColor(data.tokenValue, format),
		swatchLabel: isPaletteSwatch(data) ? data.label : undefined,
	};
};

/**
 * Resolve a token to the literal holding its value.
 *
 * A literal holds its own value. A semantic token holds none: it names the
 * literal its theme maps it to, which is what lets one alias follow light and
 * dark without a second mapping. Null when the token has no value in that
 * theme, or when its mapping points at something other than a literal.
 */
export const resolveTokenColor = (tokenId: string, nodeLookup: NodeLookupLike, themeId: string = DEFAULT_COLOR_THEME_ID): TokenColorResolution | null => {
	const node = nodeLookup.get(tokenId);
	if (!node) return null;

	const data = node.data as ComponentNodeData;
	if (data.componentType !== "token") return null;
	if (!isSemanticToken(data.tokenKind)) return resolveLiteral(tokenId, data);

	const literalId = getThemeLiteralId(data, themeId);
	if (!literalId) return null;

	const literal = nodeLookup.get(literalId);
	if (!literal) return null;

	const literalData = literal.data as ComponentNodeData;
	if (literalData.componentType !== "token" || isSemanticToken(literalData.tokenKind)) return null;

	return resolveLiteral(literalId, literalData);
};

/** The CSS color a token stands for, or null when it doesn't resolve to one. */
export const resolveTokenSwatch = (tokenId: string, nodeLookup: NodeLookupLike, themeId: string = DEFAULT_COLOR_THEME_ID): string | null => {
	const resolution = resolveTokenColor(tokenId, nodeLookup, themeId);
	return resolution && isColorToken(resolution.tokenType) ? resolution.swatch : null;
};

/**
 * Resolve a swatch color for every token node.
 *
 * Literal color tokens use their own value; semantic tokens follow the literal
 * their theme maps them to, which lets the grid show the color an alias stands
 * for in the theme being previewed.
 */
export const buildTokenSwatchMap = (nodes: Node<ComponentNodeData>[], themeId: string = DEFAULT_COLOR_THEME_ID): Map<string, string> => {
	const nodeLookup = new Map(nodes.map((node) => [node.id, node]));

	const swatches = new Map<string, string>();
	for (const node of nodes) {
		if (node.data.componentType !== "token") continue;
		const color = resolveTokenSwatch(node.id, nodeLookup, themeId);
		if (color) swatches.set(node.id, color);
	}

	return swatches;
};
