import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Edge, Node } from "@xyflow/react";

import { PaletteView } from "@/components/PaletteView";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";
import type { ComponentNodeData } from "@/types/component";

const noop = () => {};

const paletteNode: Node<ComponentNodeData> = {
	id: "palette",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "Tailwind", componentType: "group", description: "", paletteRows: ["Red", "Blue"], paletteColumns: ["50", "100"] },
};

const swatch = (id: string, row: string, column: string, value?: string): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: `${row} ${column}`, componentType: "token", description: "", tokenType: "color", tokenKind: "literal", tokenValue: value, tokenFormat: "oklch", paletteRow: row, paletteColumn: column },
});

const swatches = [swatch("red-50", "Red", "50", "oklch(97.1% 0.013 17.38)"), swatch("blue-100", "Blue", "100", "oklch(93.2% 0.032 255.585)")];
const edges: Edge[] = swatches.map((entry) => ({ id: `e-${entry.id}`, source: "palette", target: entry.id }));

const render = (props: Partial<Parameters<typeof PaletteView>[0]> = {}) =>
	renderToStaticMarkup(<PaletteView nodes={[paletteNode, ...swatches]} edges={edges} selectedNodeId={null} onNodeSelect={noop} onStartTailwind={noop} onAddRow={noop} onAddColumn={noop} onDeleteRow={noop} onDeleteColumn={noop} onDeletePalette={noop} {...props} />);

describe("PaletteView", () => {
	it("offers Tailwind's palette in the blank state", () => {
		const html = render({ nodes: [], edges: [] });

		expect(html).toContain("No color palettes yet");
		expect(html).toMatch(/Start with Tailwind(?:&#x27;|')s palette/);
		expect(html).toContain(`Adds ${TAILWIND_HUES.length} hues × ${TAILWIND_SHADES.length} shades (${TAILWIND_SHADES[0]}–${TAILWIND_SHADES[TAILWIND_SHADES.length - 1]})`);
	});

	it("reads as a hue per row and a shade per column", () => {
		const html = render();

		expect(html).toContain("Tailwind");
		expect(html).toContain(">Red<");
		expect(html).toContain(">Blue<");
		expect(html).toContain(">50<");
		expect(html).toContain(">100<");
		expect(html).toContain("2 hues × 2 shades");
	});

	it("describes each swatch by its cell and value", () => {
		const html = render();

		expect(html).toContain("Red 50: oklch(97.1% 0.013 17.38)");
		expect(html).toContain("Blue 100: oklch(93.2% 0.032 255.585)");
	});

	it("draws a swatch as a block so the cell stays evenly padded", () => {
		// An inline swatch sits on the cell's text baseline, which adds descender
		// space under it and leaves a visibly deeper gap below the color.
		const html = render();

		expect(html).toMatch(/<button type="button" aria-label="Red 50:[^>]*\bblock\b/);
	});

	it("says when a cell has no value yet", () => {
		const html = render({ nodes: [paletteNode, ...swatches, swatch("red-100", "Red", "100")], edges: [...edges, { id: "e-red-100", source: "palette", target: "red-100" }] });

		expect(html).toContain("Red 100: no value");
	});

	it("offers adding a hue and a shade", () => {
		const html = render();

		expect(html).toContain("Add hue");
		expect(html).toContain("Add shade");
	});

	it("offers removing a hue, a shade, and the palette in bulk", () => {
		const html = render();

		expect(html).toContain("Delete the Red hue and its 2 colors");
		expect(html).toContain("Delete the 50 shade and its 2 colors");
		expect(html).toContain("Delete the Tailwind palette and its 2 colors");
		expect(html).toContain("Delete palette");
	});

	it("keeps the last hue and shade, since a palette needs both axes", () => {
		const single = swatch("red-50", "Red", "50", "oklch(97.1% 0.013 17.38)");
		const html = render({
			nodes: [{ ...paletteNode, data: { ...paletteNode.data, paletteRows: ["Red"], paletteColumns: ["50"] } }, single],
			edges: [{ id: "e-red-50", source: "palette", target: "red-50" }],
		});

		expect(html).toMatch(new RegExp('<button(?=[^>]*aria-label="Delete the Red hue and its 1 color")(?=[^>]*disabled)[^>]*>'));
		expect(html).toMatch(new RegExp('<button(?=[^>]*aria-label="Delete the 50 shade and its 1 color")(?=[^>]*disabled)[^>]*>'));
		expect(html).toContain("1 hue × 1 shade");
	});

	it("drops the editing actions when the view is read-only", () => {
		const html = render({ readOnly: true });

		expect(html).not.toMatch(/Start with Tailwind(?:&#x27;|')s palette/);
		expect(html).not.toContain("Add shade");
		expect(html).not.toContain("Delete palette");
		expect(html).not.toContain("Delete the Red hue");
		expect(html).not.toContain("Delete the 50 shade");
	});
});
