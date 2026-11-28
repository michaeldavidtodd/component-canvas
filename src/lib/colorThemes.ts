import type { ComponentNodeData } from "@/types/component";

/**
 * Color themes a document can plan for.
 *
 * Light and dark are built in. The registry is not a fixed union: a theme is any
 * id the document refers to, so a user-defined theme needs no schema change — it
 * appears everywhere as soon as something is planned in it.
 */
export interface ColorTheme {
	id: string;
	/** Human-readable name, e.g. "Light". */
	label: string;
}

	/**
	 * The theme a token's graph parent stands for and the theme every other one
	 * inherits from. A semantic token without a mapping for a theme follows it, and
	 * values planned without naming a theme belong to it.
	 */
export const DEFAULT_COLOR_THEME_ID = "light";

const BUILT_IN_THEMES: readonly ColorTheme[] = [
	{ id: DEFAULT_COLOR_THEME_ID, label: "Light" },
	{ id: "dark", label: "Dark" },
];

export const DEFAULT_COLOR_THEMES: readonly ColorTheme[] = BUILT_IN_THEMES;

const labelById = new Map(BUILT_IN_THEMES.map((theme) => [theme.id, theme.label]));

/** Whether a theme id is the one the token graph itself represents. */
export const isDefaultColorTheme = (themeId: string | undefined): boolean => themeId === undefined || themeId === DEFAULT_COLOR_THEME_ID;

/** "brand-x" → "Brand X", for themes that were never given a name. */
const formatThemeLabel = (themeId: string): string =>
	themeId
		.split(/[\s._-]+/)
		.filter(Boolean)
		.map((word) => word.charAt(0).toUpperCase() + word.slice(1))
		.join(" ");

/** Display name for a theme id, falling back to a readable form of the id. */
export const getColorThemeLabel = (themeId: string): string => labelById.get(themeId) ?? formatThemeLabel(themeId);

/** Every theme id the document plans colors in. */
export const listDocumentThemeIds = (nodes: Iterable<ComponentNodeData>): string[] => {
	const ids = new Set<string>();

	for (const data of nodes) {
		if (data.componentType === "token") {
			if (data.tokenTheme) ids.add(data.tokenTheme);
			for (const themeId of Object.keys(data.tokenThemeLiterals ?? {})) ids.add(themeId);
		}
		for (const color of data.variantColors ?? []) {
			if (color.themeId) ids.add(color.themeId);
		}
	}

	return [...ids].filter(Boolean);
};

/**
 * The themes to show, built-ins first and then anything else the document uses,
 * so a planned theme is never hidden just because it isn't built in.
 */
export const listColorThemes = (nodes: Iterable<ComponentNodeData> = []): ColorTheme[] => {
	const known = new Set(BUILT_IN_THEMES.map((theme) => theme.id));
	const extraIds = listDocumentThemeIds(nodes)
		.filter((themeId) => !known.has(themeId))
		.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }));

	return [...BUILT_IN_THEMES, ...extraIds.map((id) => ({ id, label: getColorThemeLabel(id) }))];
};
