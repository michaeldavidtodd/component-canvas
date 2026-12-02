import { useRef, useState, type ReactNode } from 'react';
import type { Edge, Node } from '@xyflow/react';

import { getEdgeColor } from '@/lib/connectionTypes';
import { hidePaletteNodes, isPaletteSwatch, listColorPalettes, paletteCellKey } from '@/lib/colorPalettes';
import { getLayoutedElements } from '@/lib/graphLayout';
import { createStarterDocument } from '@/lib/initial-elements';
import { getAssemblyOrder, getRevealDelays, withRevealDelays } from '@/lib/revealPlan';
import type { FramedViewportOptions } from '@/lib/framedViewport';
import type { ComponentNodeData } from '@/types/component';

import { StageCanvas } from './StageCanvas';
import { useInViewOnce } from './useInViewOnce';
import { useTrace, type TraceApi } from './useTrace';

/* The chapters' four stage examples. Two mount the app's own canvas — the
   component tree, and the starter plan's token chain — because a product that
   draws its own map should show that map rather than an illustration of it. The
   other drawings are drawn for their own reasons: the structured map is a
   re-sorting of the plan rather than another surface, so it keeps a chip per row
   and a rule per column; the palette crop shows the whole grid at once, which the
   app's scrolling palette table cannot; and the share card is one panel with no
   canvas behind it at all.

   Every stage assembles the way the hero does: a card, the edge that grows its
   child, then the child (see revealPlan), played the first time the stage itself
   crosses into view. */

/**
 * A chapter stage: the caption pill above, the well below. The well is an image of
 * the product, so it carries one description for the whole drawing — except where
 * the drawing holds something focusable (the share card), which must stay
 * reachable.
 *
 * The stage owns its own reveal, rather than the chapter telling it when: the
 * chapter's box also holds the copy, so a chapter threshold would fire while the
 * well was still under the fold and play the assembly where nobody could see it.
 */
function Stage({ label, description, wellLabel, className, wellRef, children }: {
	label: string;
	/** What the drawing shows, for readers who cannot see it. Omit if it has controls. */
	description?: string;
	/** Label for a drawing with controls — the well stays a group, not an image. */
	wellLabel?: string;
	className?: string;
	/** Receives the well element, so a sibling (the trace) can watch it. */
	wellRef?: { current: HTMLDivElement | null };
	children: ReactNode;
}) {
	const { ref, on } = useInViewOnce<HTMLDivElement>(0.25, wellRef);

	return (
		<div className="lp-stage-wrap">
			<div className="lp-stage-label lp-mono">{label}</div>
			<div
				ref={ref}
				className={`lp-stage${className ? ` ${className}` : ''}${on ? ' is-revealed' : ''}`}
				role={description ? 'img' : wellLabel ? 'group' : undefined}
				aria-label={description ?? wellLabel}
			>
				{children}
			</div>
		</div>
	);
}

/**
 * How the canvas stage frames its own content: cards never larger than in the app,
 * a margin all round, and a floor below which a card stops reading — under it the
 * content runs past the stage's right edge rather than shrinking to a smudge
 * (see getFramedViewport).
 *
 * The margin is wider than a fit needs: a three-card tree is tall and narrow, so a
 * close fit presses it against the well's top and bottom while most of the width
 * stays empty. Room on every side is what makes the well read as a canvas the plan
 * sits in rather than a frame the plan fills.
 */
const STAGE_FRAME: FramedViewportOptions = { margin: 44, minZoom: 0.55, maxZoom: 1 };

/** A document a stage shows: arranged, then stamped with its reveal delays. */
function arrangeWithReveal(nodes: Node<ComponentNodeData>[], edges: Edge[]): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } {
	const arranged = getLayoutedElements(nodes, edges, 'TB');
	return withRevealDelays(arranged.nodes, arranged.edges, getRevealDelays(getAssemblyOrder(arranged.nodes, arranged.edges)));
}

/* ---------- map the system: three cards on the canvas ---------- */

/** The skeleton a system starts from: one main component, the variants under it. */
const SYSTEM_NODES: Node<ComponentNodeData>[] = [
	{ id: 'dialog', type: 'component', position: { x: 0, y: 0 }, data: { label: 'Dialog', componentType: 'main-component', description: 'Blocking surface for focused tasks' } },
	{ id: 'fullscreen', type: 'component', position: { x: 0, y: 0 }, data: { label: 'Fullscreen', componentType: 'variant', description: 'Fills the viewport', parentId: 'dialog' } },
	{ id: 'alert', type: 'component', position: { x: 0, y: 0 }, data: { label: 'Alert', componentType: 'variant', description: 'Interrupts with a decision', parentId: 'dialog' } },
];

/** A variant hangs off its main component, which is the edge the app draws violet. */
const SYSTEM_EDGES: Edge[] = [
	['dialog', 'fullscreen'],
	['dialog', 'alert'],
].map(([source, target]) => ({
	id: `${source}-${target}`,
	source,
	target,
	type: 'default',
	style: { stroke: getEdgeColor('main-component', 'variant') },
}));

const SYSTEM = arrangeWithReveal(SYSTEM_NODES, SYSTEM_EDGES);

export function SystemStage() {
	return (
		<Stage label="Canvas" description="A Dialog component with the Fullscreen and Alert variants hanging beneath it">
			<StageCanvas nodes={SYSTEM.nodes} edges={SYSTEM.edges} frame={STAGE_FRAME} />
		</Stage>
	);
}

/* ---------- read it as a table: the starter plan, drawn as its structured map ---------- */

type ChipKind = 'main' | 'variant' | 'sub' | 'token';

const NODE_COLORS: Record<ChipKind, string> = {
	main: '#8D5CFF',
	variant: '#29C2FF',
	sub: '#00E67A',
	token: '#F5B800',
};

const CHIP_H = 40;

/* The starter plan a new project opens with — the same data the hero renders
   live: Button → Primary Button → Button Icon beside the alias chain brand →
   primary → foreground | background, leaf tokens mapped to Tailwind's indigo
   (light theme: indigo-50 text, indigo-600 surface). The structured stage
   draws exactly this, three mixed columns over leaf rows. */
interface StarterChip {
	id: string;
	kind: ChipKind;
	/** Column the leaf belongs to: an index into STARTER_COLUMNS. */
	col: number;
	y: number;
	/** Dimmed breadcrumb prefix; the bold segment follows it. Tokens carry no prefix. */
	prefix?: string;
	/** Bold last segment (components) or the full mono alias (tokens). */
	name: string;
	mono?: boolean;
	/** Resolved swatch shown at the chip's right edge, when the node resolves one. */
	swatch?: string;
}

/* The structured stage's grid. A column's vertical rule is its left edge, and
   the column runs COL_PAD wider than its chip on each side: the header, the
   count pill and every chip sit inside the column rather than on its divider.
   Chips and edges are placed from these columns, so they cannot drift from the
   rules. */
const COL_PAD = 12;

const STARTER_COLUMNS = [
	{ x: 24, w: 380, label: 'Mixed', count: 2 },
	{ x: 424, w: 380, label: 'Mixed', count: 2 },
	{ x: 824, w: 402, label: 'Mixed', count: 3 },
];

/* A chip fills its column's content box: COL_PAD in from the rule, COL_PAD in
   from the column's right boundary. */
const chipBox = (col: number) => {
	const column = STARTER_COLUMNS[col];
	return { x: column.x + COL_PAD, w: column.w - COL_PAD * 2 };
};
const chipEnd = (box: { x: number; w: number }) => box.x + box.w;

const [mainChip, variantChip, subChip] = [0, 1, 2].map(chipBox);

const STARTER_CHIPS: StarterChip[] = [
	{ id: 'btn', kind: 'main', col: 0, y: 64, name: 'Button' },
	{ id: 'brand', kind: 'token', col: 0, y: 152, name: 'brand', mono: true },
	{ id: 'primary', kind: 'variant', col: 1, y: 64, prefix: 'Button / ', name: 'Primary Button', swatch: '#4f46e5' },
	{ id: 'primary-tok', kind: 'token', col: 1, y: 152, name: 'brand.primary', mono: true },
	{ id: 'icon', kind: 'sub', col: 2, y: 64, prefix: 'Button / Primary Button / ', name: 'Button Icon' },
	{ id: 'fg', kind: 'token', col: 2, y: 152, name: 'brand.primary.foreground', mono: true, swatch: '#eef2ff' },
	{ id: 'bg', kind: 'token', col: 2, y: 212, name: 'brand.primary.background', mono: true, swatch: '#4f46e5' },
];

/* Edges between chip centres, resolved by the app's own colour rule: main↔variant
   violet, anything touching a token gold, everything else grey. */
const lastTurn = (chipEnd(variantChip) + subChip.x) / 2;

const STARTER_EDGES: { d: string; k: 'violet' | 'gold' | 'grey' }[] = [
	{ d: `M ${chipEnd(mainChip)} 84 L ${variantChip.x} 84`, k: 'violet' },
	{ d: `M ${chipEnd(variantChip)} 84 L ${subChip.x} 84`, k: 'grey' },
	{ d: `M ${chipEnd(mainChip)} 172 L ${variantChip.x} 172`, k: 'gold' },
	{ d: `M ${chipEnd(variantChip)} 172 L ${subChip.x} 172`, k: 'gold' },
	{ d: `M ${chipEnd(variantChip)} 172 C ${lastTurn} 172 ${lastTurn} 232 ${subChip.x} 232`, k: 'gold' },
];

/* Chip reveal: the chips fill their rows in reading order, each a beat after the
   last, with the connectors following once the rows above them have landed. */
const chipDelay = (index: number) => `${250 + index * 90}ms`;
const edgeDelay = (index: number) => `${600 + index * 60}ms`;

/* Icon-tile glyphs, drawn dark on the type-colour tile (as in-app). */
function TileGlyph({ glyph }: { glyph: ChipKind }) {
	const p = { stroke: '#0B1220', strokeWidth: 1.7, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
	switch (glyph) {
		case 'main':
			return (
				<g {...p}>
					<rect x="2" y="2" width="3.6" height="3.6" rx="0.8" />
					<rect x="8.4" y="2" width="3.6" height="3.6" rx="0.8" />
					<rect x="2" y="8.4" width="3.6" height="3.6" rx="0.8" />
					<rect x="8.4" y="8.4" width="3.6" height="3.6" rx="0.8" />
				</g>
			);
		case 'variant':
			return (
				<g {...p}>
					<path d="M7 2.2 12.2 5 7 7.8 1.8 5 7 2.2z" />
					<path d="M2 8.4 7 11.2 12 8.4" />
				</g>
			);
		case 'sub':
			return <rect x="2.4" y="2.4" width="9.2" height="9.2" rx="1.6" {...p} />;
		case 'token':
			return (
				<g {...p}>
					<circle cx="7" cy="7" r="5" />
					<circle cx="7" cy="4.6" r="0.4" fill="#0B1220" />
					<circle cx="4.8" cy="8.4" r="0.4" fill="#0B1220" />
					<circle cx="9.2" cy="8.4" r="0.4" fill="#0B1220" />
				</g>
			);
	}
}

function NodeTile({ kind, x = 0, y = 0 }: { kind: ChipKind; x?: number; y?: number }) {
	return (
		<g transform={`translate(${x}, ${y})`}>
			<rect width={20} height={20} rx={5} fill={NODE_COLORS[kind]} />
			<g transform="translate(3, 3)">
				<TileGlyph glyph={kind} />
			</g>
		</g>
	);
}

export function StructuredStage() {
	return (
		<Stage
			label="Structured map"
			description="The starter plan sorted into three columns: the component hierarchy on top, its token aliases beneath"
			className="lp-stage-drawn"
		>
			<svg className="lp-evo" viewBox="0 0 1250 640" aria-hidden="true">
				<g className="lp-starter">
					{/* Column rules are the bottom layer: a connector that crosses a
					    divider stays whole. */}
					<g className="lp-starter-rules">
						{STARTER_COLUMNS.map((c) => (
							<g key={c.x}>
								<text x={c.x + COL_PAD} y={31} className="lp-colhead">{c.label}</text>
								<g transform={`translate(${c.x + c.w - COL_PAD - 26}, 19)`}>
									<rect width={26} height={16} rx={8} className="lp-colpill" />
									<text x={13} y={11.5} textAnchor="middle" className="lp-colpill-t">{c.count}</text>
								</g>
								<line x1={c.x} y1={46} x2={c.x} y2={600} className="lp-colrule" />
							</g>
						))}
						<line x1={STARTER_COLUMNS[0].x} x2={chipEnd(subChip) + COL_PAD} y1={46} y2={46} className="lp-colrule lp-colrule-top" />
					</g>
					{STARTER_EDGES.map((e, i) => (
						<path key={i} pathLength={1} d={e.d} className={`lp-ede lp-ede-${e.k}`} style={{ animationDelay: edgeDelay(i) }} />
					))}
					{STARTER_CHIPS.map((chip, index) => {
						const box = chipBox(chip.col);
						return (
							<g key={chip.id} className="lp-chip" transform={`translate(${box.x}, ${chip.y})`} style={{ animationDelay: chipDelay(index) }}>
								<rect width={box.w} height={CHIP_H} rx={8} className="lp-ncard" />
								<NodeTile kind={chip.kind} x={10} y={10} />
								{chip.mono ? (
									<text x={38} y={25} className="lp-cname lp-mono-name">{chip.name}</text>
								) : (
									<text x={38} y={25} className="lp-cname">
										{chip.prefix && <tspan className="lp-cprefix">{chip.prefix}</tspan>}
										<tspan>{chip.name}</tspan>
									</text>
								)}
								{chip.swatch && (
									<rect x={box.w - 40} y={13} width={14} height={14} rx={3} fill={chip.swatch} stroke="#2a3750" strokeWidth={1} />
								)}
								<g className="lp-grip" transform={`translate(${box.w - 15}, 0)`}>
									{[12, 19, 26].map((cy) => (
										<g key={cy}>
											<circle cx={0} cy={cy} r={1.2} />
											<circle cx={5} cy={cy} r={1.2} />
										</g>
									))}
								</g>
							</g>
						);
					})}
				</g>
			</svg>
		</Stage>
	);
}

/* ---------- trace every token: the alias chain beside the palette it resolves to ---------- */

const STARTER = createStarterDocument();

/* The plan's semantic chain — brand → primary → foreground | background — and the
   palette it imports from. Both halves read the same document the hero renders. */
const TOKEN_NODES = STARTER.plan.nodes.filter((node) => node.data.componentType === 'token');
const TOKEN_IDS = new Set(TOKEN_NODES.map((node) => node.id));
const TOKEN_CHAIN = arrangeWithReveal(
	TOKEN_NODES,
	STARTER.plan.edges.filter((edge) => TOKEN_IDS.has(edge.source) && TOKEN_IDS.has(edge.target)),
);

/**
 * The palette stays in the canvas' document — hidden — so each leaf still
 * resolves the swatch it imports, exactly as on the app's canvas.
 */
const TOKEN_CANVAS = hidePaletteNodes([...STARTER.palette.nodes, ...TOKEN_CHAIN.nodes], [...STARTER.palette.edges, ...TOKEN_CHAIN.edges]);

/** The stage half is one column of the canvas, so it keeps a smaller margin. */
const TOKEN_FRAME: FramedViewportOptions = { ...STAGE_FRAME, margin: 14, minZoom: 0.5 };

const [PALETTE] = listColorPalettes(STARTER.palette.nodes, STARTER.palette.edges);
if (!PALETTE) throw new Error('The starter palette did not come out as a grid.');

const SWATCHES_BY_ID = new Map(STARTER.palette.nodes.filter((node) => isPaletteSwatch(node.data)).map((node) => [node.id, node]));

/* The two leaves the alias chain bottoms out in, with the trace step each one
   lights at. The trace is a walk along the chain, so each segment lights once,
   in flow order — see useTrace. */
const LEAF_CHIPS = [
	{ leafId: '22', step: 2, name: 'foreground' },
	{ leafId: '23', step: 3, name: 'background' },
] as const;

/** Each leaf's swatch colors, per theme, read straight from the document. */
const LEAF_SWATCHES: Record<string, string[]> = {};
/** Reverse map: swatch cell id → the trace step that lights it. */
const SWATCH_STEP = new Map<string, number>();

for (const { leafId, step } of LEAF_CHIPS) {
	const leaf = STARTER.plan.nodes.find((node) => node.id === leafId);
	const swatchIds = Object.values(leaf?.data.tokenThemeLiterals ?? {});
	LEAF_SWATCHES[leafId] = swatchIds
		.map((id) => SWATCHES_BY_ID.get(id)?.data.tokenValue)
		.filter((v): v is string => Boolean(v));
	for (const id of swatchIds) SWATCH_STEP.set(id, step);
}

/**
 * The hue rows the crop shows: Tailwind's palette is 26 hues, and a stage half
 * draws readable cells only for the 17 chromatic ones. The neutrals are what the
 * crop leaves out, and it says so.
 */
const NEUTRAL_HUES = ['Slate', 'Gray', 'Zinc', 'Neutral', 'Stone', 'Mauve', 'Olive', 'Mist', 'Taupe'];
const CROP_ROWS = PALETTE.rows.filter((row) => !NEUTRAL_HUES.includes(row));
const HIDDEN_ROWS = PALETTE.rows.length - CROP_ROWS.length;

/* Crop geometry: shade labels over the columns, one hue per row, and the marked
   cells ringed in the action cyan. The box is one stage half — the heading, the
   grid and its two footnotes — so it fills the well rather than floating in it. */
const HUE_COLUMN = 50;
const CELL_W = 21;
const CELL_H = 20;
const CELL_GAP = 3;
const GRID_LEFT = 16 + HUE_COLUMN;
const GRID_TOP = 70;
const GRID_BOTTOM = GRID_TOP + CROP_ROWS.length * (CELL_H + CELL_GAP) - CELL_GAP;
const RULE_Y = GRID_BOTTOM + 12;
const META_Y = GRID_BOTTOM + 30;
const CAPTION_Y = GRID_BOTTOM + 46;
const PALETTE_VIEW = { width: 344, height: CAPTION_Y + 10 };

/**
 * A crop of the palette view: hue rows × shade columns, drawn from the palette's
 * own cells, with a ring around the swatches the token leaves resolve to. It is
 * the app's palette grid, not a second colour scheme.
 */
function PaletteCrop({ trace }: { trace: TraceApi }) {
	return (
		<svg
			className="lp-palette"
			viewBox={`0 0 ${PALETTE_VIEW.width} ${PALETTE_VIEW.height}`}
			preserveAspectRatio="xMidYMid meet"
			aria-hidden="true"
		>
			<text x={16} y={26} className="lp-pal-title">Tailwind</text>
			<text x={16} y={44} className="lp-pal-meta">{`${PALETTE.columns.length} shades × ${CROP_ROWS.length} of ${PALETTE.rows.length} hues`}</text>
			{PALETTE.columns.map((column, columnIndex) => (
				<text
					key={column}
					x={GRID_LEFT + columnIndex * (CELL_W + CELL_GAP) + CELL_W / 2}
					y={GRID_TOP - 10}
					textAnchor="middle"
					className="lp-pal-shade"
				>
					{column}
				</text>
			))}
			{CROP_ROWS.map((row, rowIndex) => (
				<text key={row} x={16} y={GRID_TOP + rowIndex * (CELL_H + CELL_GAP) + CELL_H / 2 + 3.5} className="lp-pal-hue">{row}</text>
			                        ))}
			                        {CROP_ROWS.map((row, rowIndex) =>
			                                PALETTE.columns.map((column, columnIndex) => {
					const cellId = PALETTE.cellByPosition.get(paletteCellKey(row, column));
					const value = cellId ? SWATCHES_BY_ID.get(cellId)?.data.tokenValue : undefined;
					const ringStep = cellId ? SWATCH_STEP.get(cellId) : undefined;
					const x = GRID_LEFT + columnIndex * (CELL_W + CELL_GAP);
					const y = GRID_TOP + rowIndex * (CELL_H + CELL_GAP);
					return (
						<g key={`${row}-${column}`}>
							<rect x={x} y={y} width={CELL_W} height={CELL_H} rx={2} fill={value ?? 'transparent'} stroke="#2a3750" strokeWidth={1} />
							{ringStep !== undefined && (
								<g data-step={ringStep}>
									<rect x={x - 2} y={y - 2} width={CELL_W + 4} height={CELL_H + 4} rx={4} fill="none" className="lp-pal-ring" />
									<rect
										x={x - 2}
										y={y - 2}
										width={CELL_W + 4}
										height={CELL_H + 4}
										className="lp-pal-hit"
										fill="transparent"
										onMouseEnter={() => trace.hover(ringStep)}
										onMouseLeave={() => trace.hover(null)}
										onClick={() => trace.pin(ringStep)}
									/>
								</g>
							)}
						</g>
					);
				}),
			)}
			<line x1={16} x2={GRID_LEFT + PALETTE.columns.length * (CELL_W + CELL_GAP) - CELL_GAP} y1={RULE_Y} y2={RULE_Y} className="lp-pal-rule" />
			{HIDDEN_ROWS > 0 && (
				<text x={16} y={META_Y} className="lp-pal-meta">{`+ ${HIDDEN_ROWS} neutral hues`}</text>
			)}
			<text x={16} y={CAPTION_Y} className="lp-pal-caption">Ringed: the swatches these tokens resolve to.</text>
		</svg>
	);
}

/* ---------- the token trace rail  ---------- */

/**
 * The alias chain made explicit as a walk — brand → primary → foreground |
 * background — with the leaf chips carrying the swatches they resolve to. It is
 * the mechanism the chapter copy describes, drawn as a strip under the two halves:
 * the same document, lit in the order the value flows. Every segment and traced
 * swatch jumps the walk there on hover; clicking pins it.
 */
function TraceStrip({ trace }: { trace: TraceApi }) {
	return (
		<div className="lp-trace" role="group" aria-label="Trace the token alias chain">
			<button
				type="button"
				className="lp-trace-chip"
				data-step="0"
				onMouseEnter={() => trace.hover(0)}
				onMouseLeave={() => trace.hover(null)}
				onClick={() => trace.pin(0)}
			>
				brand
			</button>
			<span className="lp-trace-link" data-step="1" aria-hidden="true" />
			<button
				type="button"
				className="lp-trace-chip"
				data-step="1"
				onMouseEnter={() => trace.hover(1)}
				onMouseLeave={() => trace.hover(null)}
				onClick={() => trace.pin(1)}
			>
				primary
			</button>
			<svg className="lp-trace-fork" viewBox="0 0 26 44" aria-hidden="true">
				<path className="lp-trace-fork-line" data-step="1" d="M1 22 H9" />
				<path className="lp-trace-fork-line" data-step="2" d="M9 22 V10 H25" />
				<path className="lp-trace-fork-line" data-step="3" d="M9 22 V34 H25" />
			</svg>
			<div className="lp-trace-leaves">
				{LEAF_CHIPS.map(({ leafId, step, name }) => (
					<button
						key={leafId}
						type="button"
						className="lp-trace-chip lp-trace-leaf"
						data-step={step}
						onMouseEnter={() => trace.hover(step)}
						onMouseLeave={() => trace.hover(null)}
						onClick={() => trace.pin(step)}
					>
						{name}
						<span className="lp-trace-swatches" aria-hidden="true">
							{LEAF_SWATCHES[leafId].map((color, index) => (
								<i key={index} style={{ background: color }} />
							))}
						</span>
					</button>
				))}
			</div>
		</div>
	);
}

export function TokensStage() {
	const wellRef = useRef<HTMLDivElement>(null);
	const trace = useTrace(wellRef);

	return (
		<Stage
			label="Token trace"
			wellLabel="Token trace — the alias chain on the canvas beside the palette it resolves to"
			className="lp-stage-split"
			wellRef={wellRef}
		>
			<div className="lp-stage-half lp-stage-chain" aria-hidden="true">
				<StageCanvas nodes={TOKEN_CANVAS.nodes} edges={TOKEN_CANVAS.edges} frame={TOKEN_FRAME} />
			</div>
			<div className="lp-stage-half lp-stage-palette">
				<PaletteCrop trace={trace} />
			</div>
			<TraceStrip trace={trace} />
		</Stage>
	);
}

/* ---------- hand the team a link: the share card, and nothing behind it ---------- */

const SHARE_LINK = '…/#/share/7f3k9w8d';

export function ShareStage() {
	const [copied, setCopied] = useState(false);
	return (
		<Stage label="Share link" className="lp-stage-share">
			<div className="lp-share">
				<div className="lp-share-kind lp-mono">Shared link</div>
				<div className="lp-share-link">
					<span>{SHARE_LINK}</span>
					<button
						type="button"
						className="lp-copy"
						aria-label="Copy share link"
						onClick={() => {
							navigator.clipboard?.writeText(SHARE_LINK).catch(() => {});
							setCopied(true);
							window.setTimeout(() => setCopied(false), 1400);
						}}
					>
						{copied ? (
							<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="#66ffff" strokeWidth="1.8" aria-hidden="true">
								<path d="M3 8.5l3.2 3L13 4.5" />
							</svg>
						) : (
							<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
								<rect x="5.5" y="5.5" width="8" height="8" rx="2" />
								<path d="M10.5 5.5v-1a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v4a2 2 0 0 0 2 2h1" />
							</svg>
						)}
					</button>
				</div>
				<div className="lp-share-meta">Read-only, always current with the map.</div>
			</div>
		</Stage>
	);
}
