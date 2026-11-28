export type ComponentType = "main-component" | "variant" | "sub-component" | "token" | "instance" | "group";

export type TokenType = "color" | "spacing" | "corner-radius" | "size" | "shadow" | "font" | "ratio";
export type TokenSubType =
	| "padding"
	| "margin"
	| "gap" // for spacing
	| "font-size"
	| "line-height"
	| "dimensions" // for size
	| "font-family"
	| "font-weight" // for font
	| "elevation" // for shadow
	| "aspect-ratio"; // for ratio

/** Accepted notations for color token values. */
export type ColorFormat = "hex" | "rgb" | "rgba" | "hsl" | "hsla" | "oklch";

/** Accepted units for spacing, corner radius, and size token values. */
export type DimensionUnit = "px" | "rem" | "em" | "pt" | "%" | "vw" | "vh" | "ch" | "ms" | "s";

/**
 * Formats for values that aren't a single color or dimension: unitless
 * numbers, composite shadows, font stacks, aspect ratios, and easing curves.
 */
export type CompositeFormat = "number" | "shadow" | "font" | "ratio" | "easing";

/** The notation a token value is expressed in. */
export type TokenValueFormat = ColorFormat | DimensionUnit | CompositeFormat;

/** Whether a token holds a concrete value or names one in the semantic layer. */
export type TokenKind = "literal" | "semantic";

/** The color roles a variant can set. `other` carries a custom name. */
export type VariantColorRole = "background" | "foreground" | "border" | "other";

/**
 * A color role a variant fills with a token.
 *
	 * The variant maps the role to a color token rather than copying a value, so the
	 * plan says which token the role uses and the token stays the source of truth.
	 * That token is a semantic alias whenever one exists, which is what makes the
	 * role follow a theme.
	 */
export interface VariantColor {
	role: VariantColorRole;
	/** Role name when `role` is "other", e.g. "accent". Unused for the fixed roles. */
	customRole?: string;
	/**
	 * Theme this entry overrides, e.g. "dark". Absent means the entry defines the
	 * role itself, for the default theme; a theme without an entry inherits that
	 * mapping.
	 */
	themeId?: string;
	/** Id of the color token this role maps to. */
	tokenId: string;
}

export interface ComponentNodeData extends Record<string, unknown> {
	label: string;
	componentType: ComponentType;
	description: string;
	url?: string; // URL to Figma component or other external link
	// Token-specific fields
	tokenType?: TokenType;
	tokenSubType?: TokenSubType;
	/** Literal tokens carry a value + format; semantic tokens carry a segment. */
	tokenKind?: TokenKind;
	/** Raw value as entered, e.g. "#3B82F6", "59 130 246", or "16". */
	tokenValue?: string;
	/** Notation/unit the value is expressed in, e.g. "hex" or "rem". */
	tokenFormat?: TokenValueFormat;
	/**
	 * The one name this semantic token adds to its alias, e.g. `foreground`.
	 * Segments chain through parent edges into the full alias
	 * (`brand.primary.foreground`), so a token never repeats its ancestors' names.
	 * Mirrors `label`, which is what search, ordering, and the canvas title use.
	 */
	tokenSegment?: string;
	  /**
	   * Explicit parent relationship, independent of canvas edges.
	   * `undefined` falls back to the first incoming edge; `null` means detached.
	   */
	  parentId?: string | null;
	  /**
	   * Manual row order within the token map's sibling order. The user
	   * re-orders rows; the canvas layout ignores it.
	   */
	  order?: number;
	  /** Raw CSS selector/at-rule context a token was imported from. */
	  tokenScope?: string;
	  /** Color mode detected from the scope, e.g. `light` or `dark`. */
	  tokenTheme?: string;
	  /** Source stylesheet name or `pasted` for imported tokens. */
	  tokenSource?: string;
	  /** Original CSS custom property name, without the leading `--`. */
	  tokenName?: string;
	  /** Colors the variant sets, one entry per role. Variant nodes only. */
	  variantColors?: VariantColor[];
	  /**
	   * The literal a semantic token maps to per theme, keyed by theme id. Only a
	   * leaf segment carries values; a theme without an entry follows the default
	   * theme (`light`). Literal tokens hold their own value and never use this.
	   */
	  tokenThemeLiterals?: Record<string, string>;
	  /**
	   * Palette cell coordinates: the hue row and shade column a color literal sits
	   * in. Both are set only for swatches inside a palette.
	   */
	  paletteRow?: string;
	  paletteColumn?: string;
	  /**
	   * A palette's axes. Group nodes hold the color literals that make up the
	   * palette, so the group is where the rows and columns are defined.
	   */
	  paletteRows?: string[];
	  paletteColumns?: string[];
	  /**
	   * Width cap chosen with the resize handle. The card still fits its content
	   * below this cap, so it can never be squashed past what the content needs.
	   */
	  maxWidth?: number;
	}
