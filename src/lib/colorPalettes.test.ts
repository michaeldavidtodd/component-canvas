import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { addPaletteColumn, addPaletteRow, createTailwindPalette, isPaletteNode, listColorPalettes, listPaletteSwatchIds, paletteCellKey } from "@/lib/colorPalettes";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";

const node = (id: string, data: Partial<ComponentNodeData>): Node<ComponentNodeData> => ({ id, type: "component", position: { x: 0, y: 0 }, data: { label: id, componentType: "token", description: "", ...data } });

const seeded = () => createTailwindPalette([], []);

describe("createTailwindPalette", () => {
	it("fills one swatch per hue and shade", () => {
		const result = seeded();
		const [palette] = listColorPalettes(result.nodes, result.edges);

		expect(palette.rows).toEqual(TAILWIND_HUES.map((hue) => hue.label));
		expect(palette.columns).toEqual([...TAILWIND_SHADES]);
		expect(palette.cellByPosition.size).toBe(TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(result.nodes.filter((entry) => entry.data.componentType === "token")).toHaveLength(TAILWIND_HUES.length * TAILWIND_SHADES.length);
	});

	it("makes every cell a color literal holding a palette value", () => {
		const result = seeded();
		const swatches = result.nodes.filter((entry) => entry.data.componentType === "token");

		for (const swatch of swatches) {
			expect(swatch.data.tokenType).toBe("color");
			expect(swatch.data.tokenKind).toBe("literal");
			expect(swatch.data.tokenValue).toMatch(/^oklch\(/);
			expect(swatch.data.paletteRow).toBeTruthy();
			expect(swatch.data.paletteColumn).toBeTruthy();
		}
		expect(swatches[0].data.label).toBe(`${TAILWIND_HUES[0].label} ${TAILWIND_SHADES[0]}`);
	});

	it("connects every swatch to the palette that defines it", () => {
		const result = seeded();
		const swatchIds = new Set(result.nodes.filter((entry) => entry.data.componentType === "token").map((entry) => entry.id));
		const paletteEdges = result.edges.filter((edge) => edge.source === result.paletteId);

		expect(paletteEdges).toHaveLength(swatchIds.size);
		expect(paletteEdges.every((edge) => swatchIds.has(edge.target))).toBe(true);
	});

	it("places the palette beside what is already on the canvas", () => {
		const existing = node("existing", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		existing.position = { x: 100, y: 40 };

		const result = createTailwindPalette([existing], []);
		const palette = result.nodes.find((entry) => entry.id === result.paletteId);

		expect(result.nodes[0]).toBe(existing);
		expect(palette?.position.x).toBeGreaterThan(300);
	});
});

describe("listColorPalettes", () => {
	it("ignores groups that aren't palettes", () => {
		const group = node("group", { label: "CSS Import", componentType: "group" });

		expect(listColorPalettes([group], [])).toEqual([]);
	});

	it("keeps a swatch in its palette when something else points at it", () => {
		const result = seeded();
		const [firstSwatch] = result.nodes.filter((entry) => entry.data.componentType === "token");
		const alias = node("alias", { label: "brand.primary", componentType: "token", tokenKind: "semantic", tokenSegment: "brand.primary", tokenThemeLiterals: { light: firstSwatch.id } });
		const aliasEdge: Edge = { id: "alias-edge", source: "alias", target: firstSwatch.id };

		const [palette] = listColorPalettes([...result.nodes, alias], [...result.edges, aliasEdge]);

		expect(palette.cellByPosition.get(paletteCellKey(firstSwatch.data.paletteRow as string, firstSwatch.data.paletteColumn as string))).toBe(firstSwatch.id);
	});
});

describe("addPaletteRow", () => {
	it("appends a hue with an empty swatch per shade", () => {
		const result = seeded();
		const before = result.nodes.length;
		const next = addPaletteRow(result.nodes, result.edges, result.paletteId);
		const [palette] = listColorPalettes(next.nodes, next.edges);
		const added = next.nodes.slice(before);

		expect(palette.rows).toHaveLength(TAILWIND_HUES.length + 1);
		expect(palette.rows[palette.rows.length - 1]).toBe(`Hue ${TAILWIND_HUES.length + 1}`);
		expect(added).toHaveLength(TAILWIND_SHADES.length);
		expect(added.every((entry) => entry.data.tokenValue === undefined)).toBe(true);
		expect(next.edges.length).toBe(result.edges.length + TAILWIND_SHADES.length);
	});

	it("offers a cell for every new row and column", () => {
		const result = seeded();
		const withRow = addPaletteRow(result.nodes, result.edges, result.paletteId);
		const withColumn = addPaletteColumn(withRow.nodes, withRow.edges, result.paletteId);
		const [palette] = listColorPalettes(withColumn.nodes, withColumn.edges);
		const row = palette.rows[palette.rows.length - 1];
		const column = palette.columns[palette.columns.length - 1];

		expect(palette.cellByPosition.get(paletteCellKey(row, column))).toBeTruthy();
	});

	it("leaves the document alone when the palette is gone", () => {
		const result = seeded();
		const next = addPaletteRow(result.nodes, result.edges, "missing");

		expect(next.nodes).toBe(result.nodes);
	});
});

describe("addPaletteColumn", () => {
	it("appends the next shade with an empty swatch per hue", () => {
		const result = seeded();
		const before = result.nodes.length;
		const next = addPaletteColumn(result.nodes, result.edges, result.paletteId);
		const [palette] = listColorPalettes(next.nodes, next.edges);
		const added = next.nodes.slice(before);

		expect(palette.columns[palette.columns.length - 1]).toBe("1000");
		expect(added).toHaveLength(TAILWIND_HUES.length);
		expect(added.every((entry) => entry.data.paletteColumn === "1000")).toBe(true);
	});
});

describe("listPaletteSwatchIds", () => {
	it("names every token that sits in a palette cell", () => {
		const result = seeded();
		const free = node("free", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const ids = listPaletteSwatchIds([...result.nodes, free]);

		expect(ids.size).toBe(TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(ids.has("free")).toBe(false);
	});
});

describe("isPaletteNode", () => {
	it("recognises the palette group and its swatches", () => {
		const result = seeded();
		const group = result.nodes.find((entry) => entry.id === result.paletteId);
		const swatch = result.nodes.find((entry) => entry.data.paletteRow);
		const free = node("free", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const importGroup = node("import", { label: "CSS Import", componentType: "group" });

		expect(group && isPaletteNode(group.data)).toBe(true);
		expect(swatch && isPaletteNode(swatch.data)).toBe(true);
		expect(isPaletteNode(free.data)).toBe(false);
		expect(isPaletteNode(importGroup.data)).toBe(false);
	});
});
