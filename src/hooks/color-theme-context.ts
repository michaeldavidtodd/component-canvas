import { createContext, useContext } from "react";

import { DEFAULT_COLOR_THEMES, type ColorTheme } from "@/lib/colorThemes";

/**
 * The themes the canvas resolves tokens in.
 *
 * The canvas shows every theme a plan carries at once, so a node needs the theme
 * list rather than one selection, and it renders far from where that list is
 * computed. The Structured Map is different: a chip has room for one swatch, so
 * it filters to one theme and takes it as a prop.
 *
 * Defaults to the built-in themes, so a canvas rendered outside the workspace
 * (the landing demo) still resolves colors.
 */
export const ColorThemesContext = createContext<readonly ColorTheme[]>(DEFAULT_COLOR_THEMES);

export const useColorThemes = (): readonly ColorTheme[] => useContext(ColorThemesContext);
