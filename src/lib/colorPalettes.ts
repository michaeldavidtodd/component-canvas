import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { getEdgeColor } from "@/lib/connectionTypes";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";

/**
 * Color palettes.
 *
 * A palette is a group node holding one color literal per cell: the group's data
 * carries the axes (a hue per row, a shade per column) and each swatch token
 * carries its coordinates. Swatches are ordinary color tokens, so the properties
 * panel edits them with the same color fields as any other token.
 */

/** Canvas spacing for the swatch grid a palette is laid out in. */
const CELL_WIDTH = 220;
const CELL_HEIGHT = 96;
/** Distance from the palette node down to its first row of swatches. */
const CELLS_TOP = 140;
/** Gap between an existing graph and a new palette. */
const PALETTE_GAP = 120;

const DEFAULT_NODE_WIDTH = 200;

export interface ColorPaletteCell {
	row: string;
	column: string;
	tokenId: string;
}

/** A palette as the palette view renders it. */
export interface ColorPalette {
	/** Id of the group node that defines the palette. */
	id: string;
	label: string;
	rows: string[];
	columns: string[];
	/** Cells that exist, keyed by `paletteCellKey`. */
	cellByPosition: ReadonlyMap<string, string>;
}

/** Stable key for a cell's coordinates. */
export const paletteCellKey = (row: string, column: string): string => `${row}::${column}`;

/** Whether a token is a palette swatch rather than a free-standing color token. */
export const isPaletteSwatch = (data: ComponentNodeData): boolean => !!data.paletteRow && !!data.paletteColumn;

/**
 * Whether a node belongs to a palette: the group that defines one, or any of its
 * swatches. Palette nodes are document content, but they are a large, regular
 * block, so the canvas leaves them out unless asked for them.
 */
export const isPaletteNode = (data: ComponentNodeData): boolean => isPaletteSwatch(data) || (data.componentType === "group" && (data.paletteColumns?.length ?? 0) > 0);

/**
 * A canvas view of the document: palette nodes hidden, and the edges that would
 * point at them dropped. The palette view and the structured map read the full
 * document; the canvas (and a version preview) leaves the grid out unless asked.
 */
export const hidePaletteNodes = (nodes: Node<ComponentNodeData>[], edges: Edge[]): PaletteMutation => {
	const paletteNodeIds = new Set(nodes.filter((node) => isPaletteNode(node.data)).map((node) => node.id));
	if (paletteNodeIds.size === 0) return { nodes, edges };

	return {
		nodes: nodes.map((node) => (paletteNodeIds.has(node.id) ? { ...node, hidden: true } : node)),
		edges: edges.filter((edge) => !paletteNodeIds.has(edge.source) && !paletteNodeIds.has(edge.target)),
	};
};

/**
 * The palettes a document defines, in canvas order.
 *
 * Membership is read from the containment edges, so a swatch that a semantic token also
 * points at stays in its palette.
 */
export const listColorPalettes = (nodes: Node<ComponentNodeData>[], edges: Edge[]): ColorPalette[] => {
	const nodeById = new Map(nodes.map((node) => [node.id, node]));
	const childrenByParentId = new Map<string, string[]>();
	for (const edge of edges) {
		const children = childrenByParentId.get(edge.source);
		if (children) children.push(edge.target);
		else childrenByParentId.set(edge.source, [edge.target]);
	}

	return nodes
		.filter((node) => node.data.componentType === "group" && (node.data.paletteColumns?.length ?? 0) > 0)
		.map((node) => {
			const cellByPosition = new Map<string, string>();
			for (const childId of childrenByParentId.get(node.id) ?? []) {
				const child = nodeById.get(childId);
				if (!child || !isPaletteSwatch(child.data)) continue;
				cellByPosition.set(paletteCellKey(child.data.paletteRow as string, child.data.paletteColumn as string), child.id);
			}

			return {
				id: node.id,
				label: node.data.label,
				rows: [...(node.data.paletteRows ?? [])],
				columns: [...(node.data.paletteColumns ?? [])],
				cellByPosition,
			};
		});
};

/** Every token id that belongs to a palette, so the review can tell a definition from a reference. */
export const listPaletteSwatchIds = (nodes: Node<ComponentNodeData>[]): Set<string> => new Set(nodes.filter((node) => node.data.componentType === "token" && isPaletteSwatch(node.data)).map((node) => node.id));

/** Swatches a palette contains, read from its containment edges. */
const listPaletteSwatches = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string): Node<ComponentNodeData>[] => {
	const nodeById = new Map(nodes.map((node) => [node.id, node]));
	return edges
		.filter((edge) => edge.source === paletteId)
		.map((edge) => nodeById.get(edge.target))
		.filter((node): node is Node<ComponentNodeData> => !!node && isPaletteSwatch(node.data));
};

/** Place a new palette to the right of everything already on the canvas. */
const findPalettePosition = (nodes: Node<ComponentNodeData>[]): { x: number; y: number } => {
	if (nodes.length === 0) return { x: 0, y: 0 };
	let maxX = Number.NEGATIVE_INFINITY;
	let minY = Number.POSITIVE_INFINITY;
	for (const node of nodes) {
		const width = node.measured?.width ?? (typeof node.style?.width === "number" ? node.style.width : DEFAULT_NODE_WIDTH);
		maxX = Math.max(maxX, node.position.x + width);
		minY = Math.min(minY, node.position.y);
	}
	return { x: maxX + PALETTE_GAP, y: minY };
};

/** A swatch token for one cell, with the canvas position its row and column imply. */
const buildSwatch = (options: { id: string; label: string; description: string; value?: string; position: { x: number; y: number }; row: string; column: string }): Node<ComponentNodeData> => ({
	id: options.id,
	type: "component",
	position: options.position,
	data: {
		label: options.label,
		componentType: "token",
		description: options.description,
		tokenType: "color",
		tokenKind: "literal",
		tokenValue: options.value,
		tokenFormat: "oklch",
		paletteRow: options.row,
		paletteColumn: options.column,
	},
});

/** Containment edge from a palette to one of its swatches. */
const buildSwatchEdge = (paletteId: string, tokenId: string): Edge => ({
	id: `palette-edge-${paletteId}-${tokenId}`,
	source: paletteId,
	target: tokenId,
	type: "default",
	style: { stroke: getEdgeColor("group", "token") },
});

/**
 * A cell id derived from its row and column labels. Both labels are unique
 * within a palette, so an added row or column can't reuse a surviving cell's id
 * after another one was deleted.
 */
const cellId = (paletteId: string, row: string, column: string): string => `${paletteId}-${row.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${column.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

/** Position of the cell at `rowIndex` and `columnIndex`, relative to the palette. */
const cellPosition = (palette: Node<ComponentNodeData>, rowIndex: number, columnIndex: number): { x: number; y: number } => ({
	x: palette.position.x + columnIndex * CELL_WIDTH,
	y: palette.position.y + CELLS_TOP + rowIndex * CELL_HEIGHT,
});

export interface PaletteMutation {
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
}

const createPaletteId = (nodes: Node<ComponentNodeData>[]): string => {
	const existing = nodes.filter((node) => node.data.componentType === "group" && (node.data.paletteColumns?.length ?? 0) > 0).length;
	return `palette-${Date.now()}-${existing}`;
};

/**
 * Start a palette from Tailwind's default palette: one hue per row, one shade per
 * column, a color literal in every cell.
 */
export const createTailwindPalette = (nodes: Node<ComponentNodeData>[], edges: Edge[]): PaletteMutation & { paletteId: string } => {
	const paletteId = createPaletteId(nodes);
	const position = findPalettePosition(nodes);

	const palette: Node<ComponentNodeData> = {
		id: paletteId,
		type: "component",
		position,
		data: {
			label: "Tailwind",
			componentType: "group",
			description: "Tailwind's default color palette.",
			paletteRows: TAILWIND_HUES.map((hue) => hue.label),
			paletteColumns: [...TAILWIND_SHADES],
		},
	};

	const swatches: Node<ComponentNodeData>[] = [];
	const swatchEdges: Edge[] = [];
	TAILWIND_HUES.forEach((hue, rowIndex) => {
		TAILWIND_SHADES.forEach((shade, columnIndex) => {
			const id = cellId(paletteId, hue.label, shade);
			swatches.push(
				buildSwatch({
					id,
					label: `${hue.label} ${shade}`,
					description: `Tailwind ${hue.label.toLowerCase()}-${shade}.`,
					value: hue.values[columnIndex],
					position: cellPosition(palette, rowIndex, columnIndex),
					row: hue.label,
					column: shade,
				}),
			);
			swatchEdges.push(buildSwatchEdge(paletteId, id));
		});
	});

	return { nodes: [...nodes, palette, ...swatches], edges: [...edges, ...swatchEdges], paletteId };
};

/**
 * The document a new project starts with: Tailwind's default palette, laid out
 * on an otherwise empty canvas. A file opens with a usable set of color literals
 * instead of an empty grid, so the palette view is immediately meaningful.
 */
export const createNewProjectDocument = (): PaletteMutation => {
	const { nodes, edges } = createTailwindPalette([], []);
	return { nodes, edges };
};

/** A row name a palette isn't using yet. */
const nextRowLabel = (rows: readonly string[]): string => {
	const used = new Set(rows);
	let index = rows.length + 1;
	while (used.has(`Hue ${index}`)) index += 1;
	return `Hue ${index}`;
};

/** A shade name a palette isn't using yet: 50 above the highest shade when the scale is numeric. */
const nextColumnLabel = (columns: readonly string[]): string => {
	const used = new Set(columns);
	const numeric = columns.map(Number).filter((value) => Number.isFinite(value));
	const step = numeric.length > 0 ? Math.max(...numeric) + 50 : 100;
	let next = String(step);
	while (used.has(next)) next = String(Number(next) + 50);
	return next;
};

/** Append a hue row, with an empty swatch for every column. */
export const addPaletteRow = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string): PaletteMutation => {
	const palette = nodes.find((node) => node.id === paletteId && node.data.componentType === "group");
	if (!palette) return { nodes, edges };

	const rows = palette.data.paletteRows ?? [];
	const columns = palette.data.paletteColumns ?? [];
	const row = nextRowLabel(rows);
	const rowIndex = rows.length;

	const swatches = columns.map((column, columnIndex) =>
		buildSwatch({
			id: cellId(paletteId, row, column),
			label: `${row} ${column}`,
			description: `Added to the ${palette.data.label} palette.`,
			position: cellPosition(palette, rowIndex, columnIndex),
			row,
			column,
		}),
	);

	return {
		nodes: [...nodes.map((node) => (node.id === paletteId ? { ...node, data: { ...node.data, paletteRows: [...rows, row] } } : node)), ...swatches],
		edges: [...edges, ...swatches.map((swatch) => buildSwatchEdge(paletteId, swatch.id))],
	};
};

/** Append a shade column, with an empty swatch for every row. */
export const addPaletteColumn = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string): PaletteMutation => {
	const palette = nodes.find((node) => node.id === paletteId && node.data.componentType === "group");
	if (!palette) return { nodes, edges };

	const rows = palette.data.paletteRows ?? [];
	const columns = palette.data.paletteColumns ?? [];
	const column = nextColumnLabel(columns);
	const columnIndex = columns.length;

	const swatches = rows.map((row, rowIndex) =>
		buildSwatch({
			id: cellId(paletteId, row, column),
			label: `${row} ${column}`,
			description: `Added to the ${palette.data.label} palette.`,
			position: cellPosition(palette, rowIndex, columnIndex),
			row,
			column,
		}),
	);

	return {
		nodes: [...nodes.map((node) => (node.id === paletteId ? { ...node, data: { ...node.data, paletteColumns: [...columns, column] } } : node)), ...swatches],
		edges: [...edges, ...swatches.map((swatch) => buildSwatchEdge(paletteId, swatch.id))],
	};
};

/** Remove nodes and every edge touching them. */
const removePaletteContent = (nodes: Node<ComponentNodeData>[], edges: Edge[], removedIds: ReadonlySet<string>): PaletteMutation => ({
	nodes: nodes.filter((node) => !removedIds.has(node.id)),
	edges: edges.filter((edge) => !removedIds.has(edge.source) && !removedIds.has(edge.target)),
});

const findPalette = (nodes: Node<ComponentNodeData>[], paletteId: string): Node<ComponentNodeData> | undefined => nodes.find((node) => node.id === paletteId && node.data.componentType === "group" && (node.data.paletteColumns?.length ?? 0) > 0);

/** Write a palette's new axes and place its swatches on the grid those axes describe. */
const relayoutPalette = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string, data: Partial<ComponentNodeData>): PaletteMutation => {
	const palette = findPalette(nodes, paletteId);
	if (!palette) return { nodes, edges };

	const nextPalette = { ...palette, data: { ...palette.data, ...data } };
	const rows = nextPalette.data.paletteRows ?? [];
	const columns = nextPalette.data.paletteColumns ?? [];
	const containedIds = new Set(listPaletteSwatches(nodes, edges, paletteId).map((swatch) => swatch.id));

	return {
		nodes: nodes.map((node) => {
			if (node.id === paletteId) return nextPalette;
			if (!containedIds.has(node.id)) return node;

			const rowIndex = rows.indexOf(node.data.paletteRow as string);
			const columnIndex = columns.indexOf(node.data.paletteColumn as string);
			if (rowIndex === -1 || columnIndex === -1) return node;

			return { ...node, position: cellPosition(nextPalette, rowIndex, columnIndex) };
		}),
		edges,
	};
};

/**
 * Delete a hue row: its swatches and its label. A palette keeps at least one
 * hue, because a row of an empty grid would not describe anything. The remaining
 * swatches close the gap so their canvas positions still match their cells.
 */
export const deletePaletteRow = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string, row: string): PaletteMutation => {
	const palette = findPalette(nodes, paletteId);
	if (!palette) return { nodes, edges };

	const rows = palette.data.paletteRows ?? [];
	if (rows.length <= 1 || !rows.includes(row)) return { nodes, edges };

	const removedIds = new Set(listPaletteSwatches(nodes, edges, paletteId).filter((swatch) => swatch.data.paletteRow === row).map((swatch) => swatch.id));
	const remaining = removePaletteContent(nodes, edges, removedIds);
	return relayoutPalette(remaining.nodes, remaining.edges, paletteId, { paletteRows: rows.filter((candidate) => candidate !== row) });
};

/**
 * Delete a shade column: its swatches and its label. A palette keeps at least
 * one shade for the same reason it keeps a hue.
 */
export const deletePaletteColumn = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string, column: string): PaletteMutation => {
	const palette = findPalette(nodes, paletteId);
	if (!palette) return { nodes, edges };

	const columns = palette.data.paletteColumns ?? [];
	if (columns.length <= 1 || !columns.includes(column)) return { nodes, edges };

	const removedIds = new Set(listPaletteSwatches(nodes, edges, paletteId).filter((swatch) => swatch.data.paletteColumn === column).map((swatch) => swatch.id));
	const remaining = removePaletteContent(nodes, edges, removedIds);
	return relayoutPalette(remaining.nodes, remaining.edges, paletteId, { paletteColumns: columns.filter((candidate) => candidate !== column) });
};

/** Delete a palette and every swatch it contains. */
export const deletePalette = (nodes: Node<ComponentNodeData>[], edges: Edge[], paletteId: string): PaletteMutation => {
	const palette = findPalette(nodes, paletteId);
	if (!palette) return { nodes, edges };

	const removedIds = new Set([paletteId, ...listPaletteSwatches(nodes, edges, paletteId).map((swatch) => swatch.id)]);
	return removePaletteContent(nodes, edges, removedIds);
};
