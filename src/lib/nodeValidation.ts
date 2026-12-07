import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { getDefaultTokenFormat, isColorToken, isSemanticToken, isValidTokenValue } from "@/lib/tokenValues";
import { DEFAULT_COLOR_THEME_ID, getColorThemeLabel } from "@/lib/colorThemes";
import { getBaseVariantColors, getVariantColorKey, getVariantColorLabel, isThemeOverride } from "@/lib/variantColors";

export interface NodeValidationIssue {
	/** Field the issue belongs to, e.g. "Value". */
	field: string;
	/** Short explanation shown in the chip tooltip. */
	message: string;
}

/**
 * What the checks need from the rest of the document.
 *
 * Nothing here is required: a caller without the document still gets the checks
 * that only read the node itself, and passes the rest when it can so dangling
 * references across nodes get flagged too.
 */
export interface NodeValidationContext {
	/** Tokens a variant role may map to, so a deleted token reads as missing. */
	colorTokenIds?: ReadonlySet<string>;
	/** Every token by id, so a semantic token's theme values can be checked. */
	tokenLookup?: ReadonlyMap<string, { data: Record<string, unknown> }>;
	/** Segment ids that have segments beneath them, which hold the values. */
	branchTokenIds?: ReadonlySet<string>;
}

/** Issues on a literal's value: an unreadable literal in the format it declares. */
const getLiteralIssues = (data: ComponentNodeData): NodeValidationIssue[] => {
	if (!data.tokenValue) return [];

	const format = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
	if (isValidTokenValue(data.tokenValue, format)) return [];

	const expected = isColorToken(data.tokenType) ? (format ?? "color").toUpperCase() : (format ?? "number");
	return [{ field: "Value", message: `"${data.tokenValue}" isn't a valid ${expected} value` }];
};

/**
 * Issues on a semantic token's theme values.
 *
 * A leaf semantic token holds no value of its own: each theme maps it to a
 * literal, and a theme without a mapping follows the default one. So a missing
 * default mapping leaves the whole alias without a value, while any other theme
 * can be left alone until it needs to differ. A segment with children is a
 * branch of the alias rather than an alias: it needs no value of its own.
 */
const getSemanticIssues = (node: { id: string; data: ComponentNodeData }, context: NodeValidationContext): NodeValidationIssue[] => {
	const { data } = node;
	const mappings = data.tokenThemeLiterals ?? {};
	const issues: NodeValidationIssue[] = [];

	if (!mappings[DEFAULT_COLOR_THEME_ID] && !context.branchTokenIds?.has(node.id)) {
		issues.push({ field: getColorThemeLabel(DEFAULT_COLOR_THEME_ID), message: "Map this alias to a literal; every other theme follows it." });
	}

	const tokenLookup = context.tokenLookup;
	if (!tokenLookup) return issues;

	for (const [themeId, literalId] of Object.entries(mappings)) {
		const literal = tokenLookup.get(literalId);
		const literalData = literal?.data as ComponentNodeData | undefined;
		if (literalData?.componentType === "token" && !isSemanticToken(literalData.tokenKind)) continue;

		issues.push({
			field: getColorThemeLabel(themeId),
			message: literalData?.componentType === "token" ? "Points at a semantic token; map an alias to a literal." : "Points at a token that no longer exists.",
		});
	}

	return issues;
};

/**
 * Issues on the tokens a variant's color roles map to.
 *
 * A role can dangle when the token was deleted or changed to another type, so the
 * caller passes the tokens that exist; without them the mapping can't be checked.
 * A theme value is checked the same way, and is also wrong when it overrides a
 * role the variant no longer sets.
 */
const getVariantColorIssues = (data: ComponentNodeData, colorTokenIds: ReadonlySet<string>): NodeValidationIssue[] => {
	const colors = data.variantColors ?? [];
	const baseKeys = new Set(getBaseVariantColors(colors).map(getVariantColorKey));
	const issues: NodeValidationIssue[] = [];

	for (const color of colors) {
		const isOverride = isThemeOverride(color);
		const themeLabel = isOverride ? getColorThemeLabel(color.themeId ?? "") : "";
		const field = isOverride ? `${getVariantColorLabel(color)} color (${themeLabel})` : `${getVariantColorLabel(color)} color`;

		if (isOverride && !baseKeys.has(getVariantColorKey(color))) {
			issues.push({ field, message: "This theme value overrides a role the variant doesn't set." });
			continue;
		}

		if (colorTokenIds.has(color.tokenId)) continue;

		issues.push({
			field,
			message: color.tokenId ? (isOverride ? `The ${themeLabel} value maps to a color token that no longer exists.` : "The color token this role maps to no longer exists.") : "Map a color token to this role.",
		});
	}

	return issues;
};

/**
 * Fields that can be saved in an invalid state. The properties panel validates
 * the same values, so the grid can flag a node the user hasn't opened yet.
 *
 * Pass the document's tokens wherever they are available so a variant's mapping
 * or an alias's theme value is checked against what actually exists; without
 * them only the node's own fields are checked.
 */
export const getNodeValidationIssues = (node: Node<ComponentNodeData>, context: NodeValidationContext = {}): NodeValidationIssue[] => {
	const data = node.data;
	if (data.componentType === "token") {
		return isSemanticToken(data.tokenKind) ? getSemanticIssues(node, context) : getLiteralIssues(data);
	}
	if (data.componentType === "variant" && context.colorTokenIds) return getVariantColorIssues(data, context.colorTokenIds);
	return [];
};
