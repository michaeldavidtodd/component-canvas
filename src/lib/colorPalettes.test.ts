import { describe, expect, it } from "vitest";
import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { addPaletteColumn, addPaletteRow, createNewProjectDocument, createTailwindPalette, deletePalette, deletePaletteColumn, deletePaletteRow, hidePaletteNodes, isPaletteNode, listColorPalettes, listPaletteSwatchIds, paletteCellKey } from "@/lib/colorPalettes";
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

describe("createNewProjectDocument", () => {
	it("starts a new file with Tailwind's palette and nothing else", () => {
		const document = createNewProjectDocument();
		const palettes = listColorPalettes(document.nodes, document.edges);

		expect(palettes).toHaveLength(1);
		expect(palettes[0].rows).toEqual(TAILWIND_HUES.map((hue) => hue.label));
		expect(palettes[0].columns).toEqual([...TAILWIND_SHADES]);
		expect(document.nodes).toHaveLength(1 + TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(document.edges).toHaveLength(TAILWIND_HUES.length * TAILWIND_SHADES.length);
	});
});

describe("deletePaletteRow", () => {
	it("removes a hue's swatches and its label", () => {
		const result = seeded();
		const row = TAILWIND_HUES[0].label;
		const nextRow = TAILWIND_HUES[1].label;
		const firstColumn = TAILWIND_SHADES[0];
		const firstRowY = result.nodes.find((node) => node.data.paletteRow === row && node.data.paletteColumn === firstColumn)!.position.y;
		const removedIds = new Set(result.nodes.filter((node) => node.data.paletteRow === row).map((node) => node.id));
		const next = deletePaletteRow(result.nodes, result.edges, result.paletteId, row);
		const [palette] = listColorPalettes(next.nodes, next.edges);

		expect(palette.rows).toHaveLength(TAILWIND_HUES.length - 1);
		expect(palette.rows).not.toContain(row);
		expect(palette.cellByPosition.size).toBe((TAILWIND_HUES.length - 1) * TAILWIND_SHADES.length);
		expect(next.nodes.some((node) => removedIds.has(node.id))).toBe(false);
		expect(next.edges.some((edge) => removedIds.has(edge.source) || removedIds.has(edge.target))).toBe(false);
		// The next hue takes the deleted row's place on the canvas grid.
		expect(next.nodes.find((node) => node.data.paletteRow === nextRow && node.data.paletteColumn === firstColumn)?.position.y).toBe(firstRowY);
	});

	it("leaves another palette's same-named hue alone", () => {
		const first = seeded();
		const second = createTailwindPalette(first.nodes, first.edges);
		const next = deletePaletteRow(second.nodes, second.edges, first.paletteId, "Red");
		const palettes = listColorPalettes(next.nodes, next.edges);

		expect(palettes.find((palette) => palette.id === first.paletteId)?.rows).not.toContain("Red");
		expect(palettes.find((palette) => palette.id === second.paletteId)?.rows).toContain("Red");
		expect(palettes.find((palette) => palette.id === second.paletteId)?.cellByPosition.get(paletteCellKey("Red", "50"))).toBeTruthy();
	});

	it("keeps the last hue", () => {
		const nodes = [node("palette", { componentType: "group", paletteRows: ["Red"], paletteColumns: ["50", "100"] })];
		const edges: Edge[] = [];

		expect(deletePaletteRow(nodes, edges, "palette", "Red").nodes).toBe(nodes);
	});
});

describe("deletePaletteColumn", () => {
	it("removes a shade's swatches and its label", () => {
		const result = seeded();
		const column = TAILWIND_SHADES[0];
		const nextColumn = TAILWIND_SHADES[1];
		const firstRow = TAILWIND_HUES[0].label;
		const firstColumnX = result.nodes.find((node) => node.data.paletteColumn === column && node.data.paletteRow === firstRow)!.position.x;
		const next = deletePaletteColumn(result.nodes, result.edges, result.paletteId, column);
		const [palette] = listColorPalettes(next.nodes, next.edges);

		expect(palette.columns).toHaveLength(TAILWIND_SHADES.length - 1);
		expect(palette.columns).not.toContain(column);
		expect(palette.cellByPosition.size).toBe(TAILWIND_HUES.length * (TAILWIND_SHADES.length - 1));
		// The next shade takes the deleted column's place on the canvas grid.
		expect(next.nodes.find((node) => node.data.paletteColumn === nextColumn && node.data.paletteRow === firstRow)?.position.x).toBe(firstColumnX);
	});

	it("keeps the last shade", () => {
		const nodes = [node("palette", { componentType: "group", paletteRows: ["Red"], paletteColumns: ["50"] })];
		const edges: Edge[] = [];

		expect(deletePaletteColumn(nodes, edges, "palette", "50").nodes).toBe(nodes);
	});
});

describe("deletePalette", () => {
	it("removes the palette, its swatches, and their edges but keeps the rest", () => {
		const result = seeded();
		const freeA = node("free-a", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const freeB = node("free-b", { label: "Surface", tokenType: "color", tokenValue: "#E2E8F0", tokenFormat: "hex" });
		const keepEdge: Edge = { id: "keep", source: "free-a", target: "free-b" };

		const next = deletePalette([...result.nodes, freeA, freeB], [...result.edges, keepEdge], result.paletteId);

		expect(next.nodes).toEqual([freeA, freeB]);
		expect(next.edges).toEqual([keepEdge]);
	});

	it("leaves the document alone when the palette is gone", () => {
		const result = seeded();
		const next = deletePalette(result.nodes, result.edges, "missing");

		expect(next.nodes).toBe(result.nodes);
	});
});

describe("palette edits after a bulk delete", () => {
	it("does not reuse a surviving swatch id when a row is added back", () => {
		const result = seeded();
		const removed = deletePaletteRow(result.nodes, result.edges, result.paletteId, TAILWIND_HUES[2].label);
		const next = addPaletteRow(removed.nodes, removed.edges, result.paletteId);
		const ids = next.nodes.map((node) => node.id);

		expect(new Set(ids).size).toBe(ids.length);
	});

	it("does not reuse a surviving swatch id when a column is added back", () => {
		const result = seeded();
		const removed = deletePaletteColumn(result.nodes, result.edges, result.paletteId, TAILWIND_SHADES[2]);
		const next = addPaletteColumn(removed.nodes, removed.edges, result.paletteId);
		const ids = next.nodes.map((node) => node.id);

		expect(new Set(ids).size).toBe(ids.length);
	});
});

describe("hidePaletteNodes", () => {
	it("hides the palette and drops every edge that pointed at it", () => {
		const result = seeded();
		const free = node("free", { label: "Brand", tokenType: "color", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const aliasEdge: Edge = { id: "alias-edge", source: "free", target: result.nodes.find((node) => node.data.paletteRow)!.id };
		const hidden = hidePaletteNodes([...result.nodes, free], [...result.edges, aliasEdge]);

		expect(hidden.nodes.filter((node) => node.hidden)).toHaveLength(1 + TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(hidden.nodes.find((node) => node.id === "free")?.hidden).toBeUndefined();
		expect(hidden.edges).toEqual([]);
	});

	it("leaves a document without a palette untouched", () => {
		const nodes = [node("free", { label: "Brand", componentType: "token" })];

		expect(hidePaletteNodes(nodes, []).nodes).toBe(nodes);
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
