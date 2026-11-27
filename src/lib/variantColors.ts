import type { ComponentNodeData, VariantColor, VariantColorRole } from "@/types/component";
import type { Edge, Node } from "@xyflow/react";

import { DEFAULT_COLOR_THEME_ID, isDefaultColorTheme } from "@/lib/colorThemes";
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

/**
 * Identity of a role across themes, so an override can find the role it
 * overrides. Custom names take part, because several `other` roles can coexist.
 */
export const getVariantColorKey = (color: VariantColor): string => `${color.role}::${usesCustomRole(color) ? (color.customRole?.trim() ?? "") : ""}`;

/**
 * Whether the entry sets a role for one theme instead of defining it. Entries
 * that name the default theme define the role, like an unthemed entry does.
 */
export const isThemeOverride = (color: VariantColor): boolean => !isDefaultColorTheme(color.themeId);

/** The entries that define the variant's roles, for the default theme. */
export const getBaseVariantColors = (colors: readonly VariantColor[] = []): VariantColor[] => colors.filter((color) => !isThemeOverride(color));

/** The entries a theme overrides roles with. */
export const getThemeVariantColors = (colors: readonly VariantColor[] = [], themeId: string): VariantColor[] => colors.filter((color) => isThemeOverride(color) && color.themeId === themeId);

/**
 * The entry a theme resolves a role through: the theme's own override when it
 * sets one, otherwise the entry that defines the role.
 */
export const getVariantColorForTheme = (colors: readonly VariantColor[] = [], color: VariantColor, themeId: string): VariantColor => {
	if (isDefaultColorTheme(themeId)) return color;
	const key = getVariantColorKey(color);
	return colors.find((candidate) => isThemeOverride(candidate) && candidate.themeId === themeId && getVariantColorKey(candidate) === key) ?? color;
};

/** How a role's token mapping reads. */
export type VariantColorStatus =
	/** The role maps to a color token that exists. */
	| "ok"
	/** No token has been chosen for the role yet. */
	| "unmapped"
	/** The mapped token was deleted or is no longer a color token. */
	| "missing";

/** A role after resolving the token it maps to in one theme. */
export interface VariantColorRow {
	/** Role label, e.g. "Background" or the custom name. */
	label: string;
	/** Token the theme resolves the role to, after inheritance. */
	tokenId: string;
	/** Label of the mapped token, when it exists. */
	tokenLabel?: string;
	/** Whether the mapped token is an alias, which reads in the mono register. */
	isAlias: boolean;
	/** Color the token resolves to in this theme, including through an alias chain. */
	swatch: string | null;
	status: VariantColorStatus;
	/** True when this theme sets its own token for the role. */
	overridden: boolean;
}

/** Stable empty result so a node without colors doesn't re-render. */
export const EMPTY_VARIANT_COLOR_ROWS: VariantColorRow[] = [];

/**
 * Resolve each role to the token it maps to in one theme. A role inherits the
 * default theme's token until its own theme overrides it, and a reference can
 * dangle when the token was deleted or changed to another type, which reads as
 * `missing` rather than as a role that was never set up.
 */
export const resolveVariantColorRows = (colors: readonly VariantColor[], nodeLookup: ReadonlyMap<string, { data: Record<string, unknown> }>, edges: Edge[], themeId: string = DEFAULT_COLOR_THEME_ID): VariantColorRow[] => {
	const base = getBaseVariantColors(colors);
	if (base.length === 0) return EMPTY_VARIANT_COLOR_ROWS;

	const parentIdByNodeId = buildTokenParentMap(edges);

	return base.map((color) => {
		const effective = getVariantColorForTheme(colors, color, themeId);
		const token = effective.tokenId ? nodeLookup.get(effective.tokenId) : undefined;
		const data = token?.data as ComponentNodeData | undefined;
		const resolution = effective.tokenId ? resolveTokenColor(effective.tokenId, nodeLookup, parentIdByNodeId, themeId) : null;
		// A role counts as mapped when the token resolves to a color, which is what
		// lets an alias fill a role without carrying a token type of its own.
		const mapped = resolution && isColorToken(resolution.tokenType) ? resolution : null;

		return {
			label: getVariantColorLabel(color),
			tokenId: effective.tokenId,
			tokenLabel: data?.label,
			isAlias: isAliasToken(data?.tokenKind),
			swatch: mapped ? mapped.swatch : null,
			status: mapped ? "ok" : effective.tokenId ? "missing" : "unmapped",
			overridden: effective !== color,
		};
	});
};

/** Equality check so a canvas node only re-renders when its colors change. */
export const variantColorRowsEqual = (a: VariantColorRow[], b: VariantColorRow[]): boolean =>
	a.length === b.length &&
	a.every(
		(row, index) =>
			row.label === b[index].label &&
			row.tokenId === b[index].tokenId &&
			row.tokenLabel === b[index].tokenLabel &&
			row.isAlias === b[index].isAlias &&
			row.swatch === b[index].swatch &&
			row.status === b[index].status &&
			row.overridden === b[index].overridden,
	);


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
export const addVariantColor = (colors: readonly VariantColor[] = []): VariantColor[] => [...colors, { role: nextRole(getBaseVariantColors(colors)), tokenId: "" }];

/** Copy an entry's role onto another, dropping the name a fixed role doesn't use. */
const withRole = (color: VariantColor, role: VariantColorRole, customRole: string | undefined): VariantColor => {
	const next = { ...color, role };
	if (role !== "other" || customRole === undefined) delete next.customRole;
	else next.customRole = customRole;
	return next;
};

/**
 * Replace one role definition. A role change renames the overrides too, so a
 * theme keeps overriding the same role.
 */
export const updateVariantColor = (colors: readonly VariantColor[] = [], index: number, patch: Partial<Omit<VariantColor, "themeId">>): VariantColor[] => {
	const target = getBaseVariantColors(colors)[index];
	if (!target) return [...colors];

	const next = withRole({ ...target, ...patch }, patch.role ?? target.role, "customRole" in patch ? patch.customRole : target.customRole);
	const previousKey = getVariantColorKey(target);

	return colors.map((color) => {
		if (color === target) return next;
		if (!isThemeOverride(color) || getVariantColorKey(color) !== previousKey) return color;
		return withRole(color, next.role, next.customRole);
	});
};

/** Remove one role and every theme override of it. */
export const removeVariantColor = (colors: readonly VariantColor[] = [], index: number): VariantColor[] => {
	const target = getBaseVariantColors(colors)[index];
	if (!target) return [...colors];

	const key = getVariantColorKey(target);
	return colors.filter((color) => color !== target && !(isThemeOverride(color) && getVariantColorKey(color) === key));
};

/**
 * Set the token a role uses in one theme. The default theme edits the role
 * itself; every other theme gains an override, or updates the one it has.
 */
export const setVariantColorToken = (colors: readonly VariantColor[] = [], index: number, tokenId: string, themeId: string = DEFAULT_COLOR_THEME_ID): VariantColor[] => {
	if (isDefaultColorTheme(themeId)) return updateVariantColor(colors, index, { tokenId });

	const base = getBaseVariantColors(colors)[index];
	if (!base) return [...colors];

	const key = getVariantColorKey(base);
	const existing = colors.find((color) => isThemeOverride(color) && color.themeId === themeId && getVariantColorKey(color) === key);
	if (existing) return colors.map((color) => (color === existing ? { ...color, tokenId } : color));

	return [...colors, { role: base.role, ...(base.customRole !== undefined ? { customRole: base.customRole } : {}), themeId, tokenId }];
};

/** Drop a theme's override so the role follows the default theme again. */
export const clearVariantColorOverride = (colors: readonly VariantColor[] = [], index: number, themeId: string): VariantColor[] => {
	const base = getBaseVariantColors(colors)[index];
	if (!base) return [...colors];

	const key = getVariantColorKey(base);
	return colors.filter((color) => !(isThemeOverride(color) && color.themeId === themeId && getVariantColorKey(color) === key));
};
