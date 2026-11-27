import type { Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { getDefaultTokenFormat, isAliasToken, isColorToken, isValidTokenValue } from "@/lib/tokenValues";
import { getVariantColorLabel } from "@/lib/variantColors";

export interface NodeValidationIssue {
	/** Field the issue belongs to, e.g. "Value". */
	field: string;
	/** Short explanation shown in the chip tooltip. */
	message: string;
}

/** Issues on a token's value: an unreadable literal in the format it declares. */
const getTokenIssues = (data: ComponentNodeData): NodeValidationIssue[] => {
	if (isAliasToken(data.tokenKind) || !data.tokenValue) return [];

	const format = data.tokenFormat ?? (data.tokenType ? getDefaultTokenFormat(data.tokenType) : undefined);
	if (isValidTokenValue(data.tokenValue, format)) return [];

	const expected = isColorToken(data.tokenType) ? (format ?? "color").toUpperCase() : (format ?? "number");
	return [{ field: "Value", message: `"${data.tokenValue}" isn't a valid ${expected} value` }];
};

/**
 * Issues on the tokens a variant's color roles map to. A role can dangle when
 * the token was deleted or changed to another type, so the caller passes the
 * tokens that exist; without them the mapping can't be checked.
 */
const getVariantColorIssues = (data: ComponentNodeData, colorTokenIds: ReadonlySet<string>): NodeValidationIssue[] =>
	(data.variantColors ?? [])
		.filter((color) => !colorTokenIds.has(color.tokenId))
		.map((color) => ({
			field: `${getVariantColorLabel(color)} color`,
			message: color.tokenId ? "The color token this role maps to no longer exists." : "Map a color token to this role.",
		}));

/**
 * Fields that can be saved in an invalid state. The properties panel validates
 * the same values, so the map can flag a node the user hasn't opened yet.
 *
 * `colorTokenIds` is the set of color tokens a variant role may map to; pass it
 * wherever the document is available so dangling mappings get flagged. Without
 * it a variant's mappings are left unchecked.
 */
export const getNodeValidationIssues = (node: Node<ComponentNodeData>, colorTokenIds?: ReadonlySet<string>): NodeValidationIssue[] => {
	const data = node.data;
	if (data.componentType === "token") return getTokenIssues(data);
	if (data.componentType === "variant" && colorTokenIds) return getVariantColorIssues(data, colorTokenIds);
	return [];
};
