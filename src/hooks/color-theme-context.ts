import { createContext, useContext } from "react";

import { DEFAULT_COLOR_THEME_ID } from "@/lib/colorThemes";

/**
 * The color theme the canvas and the structured map resolve tokens in.
 *
 * Nodes render far from the controls that pick the theme, so it travels through
 * context instead of node data: which theme is being previewed is a view
 * preference, not part of the plan. Defaults to the default theme, so a canvas
 * rendered outside the workspace (the landing demo) still resolves colors.
 */
export const ColorThemeContext = createContext<string>(DEFAULT_COLOR_THEME_ID);

export const useColorTheme = (): string => useContext(ColorThemeContext);
