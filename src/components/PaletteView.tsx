import { memo, useMemo } from "react";
import type { Edge, Node } from "@xyflow/react";
import { Palette, Plus } from "lucide-react";

import type { ComponentNodeData } from "@/types/component";
import { listColorPalettes, paletteCellKey, type ColorPalette } from "@/lib/colorPalettes";
import { getDefaultTokenFormat, toCssColor } from "@/lib/tokenValues";
import { getNodeValidationIssues } from "@/lib/nodeValidation";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";
import { Button } from "@/components/ui/button";
import { Card } from "./ui/card";

interface PaletteViewProps {
	nodes: Node<ComponentNodeData>[];
	edges: Edge[];
	selectedNodeId: string | null;
	onNodeSelect: (node: Node<ComponentNodeData> | null) => void;
	/** Start a palette from Tailwind's default colors. */
	onStartTailwind: () => void;
	onAddRow: (paletteId: string) => void;
	onAddColumn: (paletteId: string) => void;
	/** Locked editing or a read-only shared project: the grid is a preview. */
	readOnly?: boolean;
}

/** Shown while a swatch has no token, which only happens for stale data. */
const EMPTY_CELL_CLASS = "mx-auto h-9 w-16 rounded-sm border border-dashed border-border bg-muted/30";

interface PaletteSwatchProps {
	label: string;
	node?: Node<ComponentNodeData>;
	selected: boolean;
	onSelect: (node: Node<ComponentNodeData>) => void;
}

/**
 * One cell of a palette: the color the token holds, with its value and any
 * validation issue in the tooltip. Selecting it points the properties panel at
 * the token, which is where the color fields live.
 */
const PaletteSwatch = memo(({ label, node, selected, onSelect }: PaletteSwatchProps) => {
	if (!node) return <div className={EMPTY_CELL_CLASS} aria-hidden="true" />;

	const data = node.data;
	const format = data.tokenFormat ?? getDefaultTokenFormat("color");
	const value = data.tokenValue?.trim() ?? "";
	const color = toCssColor(data.tokenValue, format);
	const issues = getNodeValidationIssues(node);
	const summary = `${label}: ${value || "no value"}${issues.length > 0 ? ` — ${issues[0].message}` : ""}`;

	// `block` keeps the swatch from sitting on the cell's text baseline, which would
	// add descender space under it and make the cell look bottom-heavy.
	return <button type="button" aria-label={summary} aria-pressed={selected} title={summary} onClick={() => onSelect(node)} className={`mx-auto block h-9 w-16 shrink-0 rounded-sm border transition-shadow focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring ${selected ? "border-primary ring-2 ring-primary ring-offset-1 ring-offset-workspace" : issues.length > 0 ? "border-destructive/60" : "border-border hover:ring-2 hover:ring-border"}`} style={{ backgroundColor: color ?? "transparent" }} />;
});
PaletteSwatch.displayName = "PaletteSwatch";

interface PaletteSectionProps {
	palette: ColorPalette;
	nodeById: ReadonlyMap<string, Node<ComponentNodeData>>;
	selectedNodeId: string | null;
	onNodeSelect: (node: Node<ComponentNodeData> | null) => void;
	onAddRow: (paletteId: string) => void;
	onAddColumn: (paletteId: string) => void;
	readOnly: boolean;
}

/** One palette as a hue × shade table. Rows are hues, columns are shades. */
const PaletteSection = ({ palette, nodeById, selectedNodeId, onNodeSelect, onAddRow, onAddColumn, readOnly }: PaletteSectionProps) => (
	<section className="" onClick={(event) => event.stopPropagation()}>
		<div className="flex flex-wrap items-end justify-between gap-3 py-3">
			<div className="min-w-0">
				<h2 className="text-sm font-semibold text-foreground">{palette.label}</h2>
				<p className="text-xs text-muted-foreground">
					{palette.rows.length} hues × {palette.columns.length} shades · Select a swatch to edit its value in the properties panel.
				</p>
			</div>
			{!readOnly && (
				<div className="flex items-center gap-1">
					<Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => onAddRow(palette.id)}>
						<Plus className="size-4" />
						Add hue
					</Button>
					<Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => onAddColumn(palette.id)}>
						<Plus className="size-4" />
						Add shade
					</Button>
				</div>
			)}
		</div>

		{/* The page itself scrolls, so the table's sticky header and hue column stick
		    to the viewport scroller rather than to a nested one. */}

		<table className="bg-card border border-separate border-spacing-0 rounded-xl overflow-hidden">
			<caption className="sr-only">{palette.label} color palette</caption>
			<thead className="sticky -top-1">
				<tr>
					<th scope="col" className="border-r border-b border-border bg-workspace px-3 py-2 text-left text-xs font-medium text-muted-foreground">
						Hue
					</th>
					{palette.columns.map((column) => (
						<th key={column} scope="col" className="border-r border-b border-border bg-workspace px-2 py-3 text-center text-xs font-medium text-muted-foreground last:border-r-0">
							{column}
						</th>
					))}
				</tr>
			</thead>
			<tbody>
				{palette.rows.map((row) => (
					<tr key={row} className="last:[&_td]:border-b-0">
						<th scope="row" className="border-r border-b border-border bg-workspace px-3 py-1 text-left text-xs font-medium text-foreground">
							<span>{row}</span>
						</th>
						{palette.columns.map((column) => {
							const tokenId = palette.cellByPosition.get(paletteCellKey(row, column));
							const node = tokenId ? nodeById.get(tokenId) : undefined;
							return (
								<td key={column} className="border-r border-b border-border p-1 last:border-r-0">
									<PaletteSwatch label={`${row} ${column}`} node={node} selected={!!node && node.id === selectedNodeId} onSelect={onNodeSelect} />
								</td>
							);
						})}
					</tr>
				))}
			</tbody>
		</table>
	</section>
);

/**
 * Color palettes: the literal colors a system is built from.
 *
 * A palette is a hue per row and a shade per column, and every cell is an
 * ordinary color token, so a swatch is edited with the same color fields as any
 * other token. An empty document offers Tailwind's default palette as a start.
 */
export const PaletteView = ({ nodes, edges, selectedNodeId, onNodeSelect, onStartTailwind, onAddRow, onAddColumn, readOnly = false }: PaletteViewProps) => {
	const palettes = useMemo(() => listColorPalettes(nodes, edges), [nodes, edges]);
	const nodeById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

	if (palettes.length === 0) {
		return (
			<div className="flex h-full items-center justify-center bg-canvas p-8">
				<div className="max-w-md text-center">
					<div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
						<Palette className="size-6" />
					</div>
					<h3 className="text-sm font-medium text-foreground">No color palettes yet</h3>
					<p className="mx-auto mt-1 max-w-sm text-xs text-muted-foreground">A palette is the literal colors the system is built from: one hue per row, one shade per column. Every swatch is a color token you can edit in the properties panel.</p>
					<Button type="button" size="sm" className="mt-4 gap-1.5" onClick={onStartTailwind} disabled={readOnly}>
						<Palette className="size-4" />
						Start with Tailwind's palette
					</Button>
					<p className="mt-2 text-xs text-muted-foreground">
						Adds {TAILWIND_HUES.length} hues × {TAILWIND_SHADES.length} shades ({TAILWIND_SHADES[0]}–{TAILWIND_SHADES[TAILWIND_SHADES.length - 1]}).
					</p>
				</div>
			</div>
		);
	}

	return (
		<div className="h-full overflow-auto bg-canvas px-6 pb-24" onClick={() => onNodeSelect(null)}>
			{palettes.map((palette) => (
				<PaletteSection key={palette.id} palette={palette} nodeById={nodeById} selectedNodeId={selectedNodeId} onNodeSelect={onNodeSelect} onAddRow={onAddRow} onAddColumn={onAddColumn} readOnly={readOnly} />
			))}
		</div>
	);
};
