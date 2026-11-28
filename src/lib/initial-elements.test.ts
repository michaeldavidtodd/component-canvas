import { describe, expect, it } from "vitest";

import { createInitialDocument, createStarterDocument } from "@/lib/initial-elements";
import { listColorPalettes, listPaletteSwatchIds, paletteCellKey } from "@/lib/colorPalettes";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";
import { getTokenPathFromEdges } from "@/lib/semanticTokens";
import { resolveTokenSwatch } from "@/lib/tokenColors";
import { mergeVariantColorThemes, resolveVariantColorRows } from "@/lib/variantColors";

const indigo = TAILWIND_HUES.find((hue) => hue.label === "Indigo");
/** The value of one of Tailwind's indigo shades, as the palette holds it. */
const indigoValue = (shade: string): string | undefined => indigo?.values[TAILWIND_SHADES.indexOf(shade)];

describe("the starter document", () => {
	const planAndPalette = () => {
		const starter = createStarterDocument();
		const nodes = [...starter.palette.nodes, ...starter.plan.nodes];
		return { ...starter, nodes, lookup: new Map(nodes.map((entry) => [entry.id, entry])) };
	};

	it("opens on the starter plan with Tailwind's palette beside it", () => {
		const { plan, palette } = createStarterDocument();
		const document = createInitialDocument();
		const [grid] = listColorPalettes(document.nodes, document.edges);

		expect(grid?.label).toBe("Tailwind");
		expect(grid?.rows).toEqual(TAILWIND_HUES.map((hue) => hue.label));
		expect(document.nodes).toHaveLength(plan.nodes.length + palette.nodes.length);
		expect(document.edges).toHaveLength(plan.edges.length + palette.edges.length);
	});

	it("plans Button → Primary Button → Button Icon and the brand.primary chain", () => {
		const { plan } = createStarterDocument();

		expect(plan.nodes.map((entry) => entry.data.label)).toEqual(["Button", "Primary Button", "Button Icon", "brand", "primary", "foreground", "background"]);
	});

	it("holds every node once, and every leaf's mapped swatch", () => {
		const document = createInitialDocument();
		const ids = document.nodes.map((entry) => entry.id);
		const mappedIds = document.nodes.flatMap((entry) => Object.values(entry.data.tokenThemeLiterals ?? {}));

		// A duplicated node would shadow the copy carrying the mapping, which is how a
		// leaf silently stops resolving its value.
		expect(new Set(ids).size).toBe(ids.length);
		expect(mappedIds).toHaveLength(4);
		for (const mappedId of mappedIds) expect(ids).toContain(mappedId);
	});

	it("chains each semantic segment into its alias", () => {
		const { plan, lookup } = planAndPalette();
		const aliasOf = (label: string) => {
			const token = plan.nodes.find((entry) => entry.data.label === label);
			return token ? getTokenPathFromEdges(token.id, lookup, plan.edges) : undefined;
		};

		expect(aliasOf("brand")).toBe("brand");
		expect(aliasOf("primary")).toBe("brand.primary");
		expect(aliasOf("foreground")).toBe("brand.primary.foreground");
		expect(aliasOf("background")).toBe("brand.primary.background");
	});

	it("imports each leaf's theme value from a Tailwind indigo swatch", () => {
		const { plan, palette, nodes, lookup } = planAndPalette();
		const [grid] = listColorPalettes(palette.nodes, palette.edges);
		const swatchIds = listPaletteSwatchIds(nodes);
		const leaf = (label: string) => plan.nodes.find((entry) => entry.data.label === label);
		const mappedId = (label: string, themeId: string) => leaf(label)?.data.tokenThemeLiterals?.[themeId];

		// The mapping points at the palette's own swatches, not at copies of their values.
		for (const [label, themeId] of [["foreground", "light"], ["foreground", "dark"], ["background", "light"], ["background", "dark"]] as const) {
			expect(swatchIds.has(mappedId(label, themeId) as string)).toBe(true);
		}
		expect(mappedId("foreground", "light")).toBe(grid?.cellByPosition.get(paletteCellKey("Indigo", "50")));
		expect(mappedId("foreground", "dark")).toBe(grid?.cellByPosition.get(paletteCellKey("Indigo", "950")));
		expect(mappedId("background", "light")).toBe(grid?.cellByPosition.get(paletteCellKey("Indigo", "600")));
		expect(mappedId("background", "dark")).toBe(grid?.cellByPosition.get(paletteCellKey("Indigo", "400")));

		// So a leaf reads as the theme's value: indigo-50 text on indigo-600, and
		// indigo-950 on indigo-400 in the dark theme.
		expect(resolveTokenSwatch(leaf("foreground")?.id as string, lookup, "light")).toBe(indigoValue("50"));
		expect(resolveTokenSwatch(leaf("foreground")?.id as string, lookup, "dark")).toBe(indigoValue("950"));
		expect(resolveTokenSwatch(leaf("background")?.id as string, lookup, "light")).toBe(indigoValue("600"));
		expect(resolveTokenSwatch(leaf("background")?.id as string, lookup, "dark")).toBe(indigoValue("400"));
	});

	it("maps the variant's two roles to the aliases", () => {
		const { plan, lookup } = planAndPalette();
		const variant = plan.nodes.find((entry) => entry.data.componentType === "variant");
		const rows = mergeVariantColorThemes(["light", "dark"].map((themeId) => resolveVariantColorRows(variant?.data.variantColors ?? [], lookup, plan.edges, themeId)));

		expect(rows.map((row) => [row.label, row.tokenLabel])).toEqual([
			["Background", "brand.primary.background"],
			["Foreground", "brand.primary.foreground"],
		]);
		expect(rows.every((row) => row.cells.every((cell) => cell.status === "ok"))).toBe(true);
	});

	it("builds fresh nodes per document, so one file's edits can't reach another's", () => {
		const first = createStarterDocument();
		const second = createStarterDocument();

		expect(first.plan.nodes[0]).not.toBe(second.plan.nodes[0]);
		expect(first.plan.nodes.map((entry) => entry.id)).toEqual(second.plan.nodes.map((entry) => entry.id));
	});
});
