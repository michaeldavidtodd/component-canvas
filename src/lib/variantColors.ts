import type { ComponentNodeData, VariantColor, VariantColorRole } from "@/types/component";
import type { Edge, Node } from "@xyflow/react";

import { isAliasToken, isColorToken } from "@/lib/tokenValues";
import { buildTokenParentMap, resolveTokenColor } from "@/lib/tokenColors";

/**
 * Single source of truth for the color roles a variant fills with tokens.
 *
 * A role maps to a color token, never to a copied value, so the properties
 * panel, the canvas node, and the structured map all resolve the same token and
 * read the same role labels from here.
 */
export interface VariantColorRoleOption {
	value: VariantColorRole;
	label: string;
}

const OTHER_ROLE_LABEL = "Other";

const ROLE_LABELS = new Map<VariantColorRole, string>([
	["background", "Background"],
	["foreground", "Foreground"],
	["border", "Border"],
	["other", OTHER_ROLE_LABEL],
]);

/** Roles the properties panel offers, in the order it lists them. */
export const VARIANT_COLOR_ROLE_OPTIONS: readonly VariantColorRoleOption[] = [...ROLE_LABELS].map(([value, label]) => ({ value, label }));

/** Whether the entry names its own role instead of using a fixed one. */
export const usesCustomRole = (color: VariantColor): boolean => color.role === "other";

/**
 * Display label for an entry: the fixed role, or the custom name when the role
 * is `other`. Falls back to "Other" while that name is still empty.
 */
export const getVariantColorLabel = (color: VariantColor): string => (usesCustomRole(color) ? color.customRole?.trim() || OTHER_ROLE_LABEL : (ROLE_LABELS.get(color.role) ?? color.role));

/** How a role's token mapping reads. */
export type VariantColorStatus =
	/** The role maps to a color token that exists. */
	| "ok"
	/** No token has been chosen for the role yet. */
	| "unmapped"
	/** The mapped token was deleted or is no longer a color token. */
	| "missing";

/** A role after resolving the token it maps to. */
export interface VariantColorRow {
	/** Role label, e.g. "Background" or the custom name. */
	label: string;
	/** Label of the mapped token, when it exists. */
	tokenLabel?: string;
	/** Whether the mapped token is an alias, which reads in the mono register. */
	isAlias: boolean;
	/** Color the token resolves to, including through an alias chain. */
	swatch: string | null;
	status: VariantColorStatus;
}

/** Stable empty result so a node without colors doesn't re-render. */
export const EMPTY_VARIANT_COLOR_ROWS: VariantColorRow[] = [];

/**
 * Resolve each role to the token it maps to. A reference can dangle when the
 * token was deleted or changed to another type, which reads as `missing` rather
 * than as a role that was never set up.
 */
export const resolveVariantColorRows = (colors: readonly VariantColor[], nodeLookup: ReadonlyMap<string, { data: Record<string, unknown> }>, edges: Edge[]): VariantColorRow[] => {
	const parentIdByNodeId = buildTokenParentMap(edges);

	return colors.map((color) => {
		const token = color.tokenId ? nodeLookup.get(color.tokenId) : undefined;
		const data = token?.data as ComponentNodeData | undefined;
		const resolution = color.tokenId ? resolveTokenColor(color.tokenId, nodeLookup, parentIdByNodeId) : null;
		// A role counts as mapped when the token resolves to a color, which is what
		// lets an alias fill a role without carrying a token type of its own.
		const mapped = resolution && isColorToken(resolution.tokenType) ? resolution : null;

		return {
			label: getVariantColorLabel(color),
			tokenLabel: data?.label,
			isAlias: isAliasToken(data?.tokenKind),
			swatch: mapped ? mapped.swatch : null,
			status: mapped ? "ok" : color.tokenId ? "missing" : "unmapped",
		};
	});
};

/** Equality check so a canvas node only re-renders when its colors change. */
export const variantColorRowsEqual = (a: VariantColorRow[], b: VariantColorRow[]): boolean =>
	a.length === b.length &&
	a.every((row, index) => row.label === b[index].label && row.tokenLabel === b[index].tokenLabel && row.isAlias === b[index].isAlias && row.swatch === b[index].swatch && row.status === b[index].status);

/** A token a color role can map to. */
export interface AssignableColorToken {
	id: string;
	/** Name the canvas shows: the alias name for an alias token. */
	label: string;
	isAlias: boolean;
	/** Literal this entry resolves to, so callers can group or recommend by it. */
	literalId: string;
	/** Color the token resolves to. */
	swatch: string | null;
}

/**
 * Every token a color role can map to: a color literal, or an alias whose chain
 * lands on one.
 *
 * Aliases come first and are labelled as such, because a role should point at
 * the semantic layer whenever one exists: an alias keeps the role meaningful
 * when the value behind it changes.
 */
export const listAssignableColorTokens = (nodes: Node<ComponentNodeData>[], edges: Edge[]): AssignableColorToken[] => {
	const nodeLookup = new Map(nodes.map((node) => [node.id, node]));
	const parentIdByNodeId = buildTokenParentMap(edges);

	const tokens: AssignableColorToken[] = [];
	for (const node of nodes) {
		if (node.data.componentType !== "token") continue;

		const resolution = resolveTokenColor(node.id, nodeLookup, parentIdByNodeId);
		if (!resolution || !isColorToken(resolution.tokenType)) continue;

		const isAlias = isAliasToken(node.data.tokenKind);
		tokens.push({
			id: node.id,
			label: isAlias && node.data.tokenAlias ? node.data.tokenAlias : node.data.label,
			isAlias,
			literalId: resolution.literalId,
			swatch: resolution.swatch,
		});
	}

	return tokens.sort((a, b) => Number(b.isAlias) - Number(a.isAlias) || a.label.localeCompare(b.label, undefined, { numeric: true, sensitivity: "base" }));
};

/** The first fixed role the variant doesn't set yet, or `other` once all are taken. */
const nextRole = (colors: readonly VariantColor[]): VariantColorRole =>
	VARIANT_COLOR_ROLE_OPTIONS.map((option) => option.value).find((role) => role !== "other" && !colors.some((color) => color.role === role)) ?? "other";

/** Append a role, defaulting to one the variant doesn't set yet. */
export const addVariantColor = (colors: readonly VariantColor[] = []): VariantColor[] => [...colors, { role: nextRole(colors), tokenId: "" }];

/**
 * Replace one entry. Moving off `other` drops the custom name it carried, so the
 * stored data only ever names a role that is in use.
 */
export const updateVariantColor = (colors: readonly VariantColor[] = [], index: number, patch: Partial<VariantColor>): VariantColor[] =>
	colors.map((color, position) => {
		if (position !== index) return color;
		const next = { ...color, ...patch };
		if (next.role !== "other") delete next.customRole;
		return next;
	});

/** Remove one entry. */
export const removeVariantColor = (colors: readonly VariantColor[] = [], index: number): VariantColor[] => colors.filter((_, position) => position !== index);
