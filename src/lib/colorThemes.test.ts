import { describe, expect, it } from "vitest";

import type { ComponentNodeData } from "@/types/component";
import { DEFAULT_COLOR_THEME_ID, getColorThemeLabel, isDefaultColorTheme, listColorThemes, listDocumentThemeIds } from "@/lib/colorThemes";

const data = (overrides: Partial<ComponentNodeData> = {}): ComponentNodeData => ({ label: "node", componentType: "token", description: "", ...overrides });

describe("isDefaultColorTheme", () => {
	it("treats the light theme and an unthemed entry as the default", () => {
		expect(DEFAULT_COLOR_THEME_ID).toBe("light");
		expect(isDefaultColorTheme("light")).toBe(true);
		expect(isDefaultColorTheme(undefined)).toBe(true);
	});

	it("treats every other theme as its own", () => {
		expect(isDefaultColorTheme("dark")).toBe(false);
		expect(isDefaultColorTheme("brand")).toBe(false);
	});
});

describe("getColorThemeLabel", () => {
	it("names the built-in themes", () => {
		expect(getColorThemeLabel("light")).toBe("Light");
		expect(getColorThemeLabel("dark")).toBe("Dark");
	});

	it("reads a user-defined theme id as a name", () => {
		expect(getColorThemeLabel("brand-x")).toBe("Brand X");
	});
});

describe("listColorThemes", () => {
	it("starts with light then dark", () => {
		expect(listColorThemes().map((theme) => theme.id)).toEqual(["light", "dark"]);
	});

	it("keeps built-in themes first and adds the rest by name", () => {
		const nodes = [data({ tokenThemeLiterals: { sepia: "literal-1", dark: "literal-2" } }), data({ variantColors: [{ role: "background", themeId: "brand", tokenId: "literal-1" }] })];

		expect(listColorThemes(nodes).map((theme) => theme.id)).toEqual(["light", "dark", "brand", "sepia"]);
	});

	it("counts an imported token's theme as a document theme", () => {
		expect(listDocumentThemeIds([data({ tokenTheme: "dark" })])).toEqual(["dark"]);
	});
});
