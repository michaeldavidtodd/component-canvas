import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { createTailwindPalette, isPaletteNode, listColorPalettes, paletteCellKey, type PaletteMutation } from "@/lib/colorPalettes";
import { getEdgeColor } from "@/lib/connectionTypes";
import { getLayoutedElements } from "@/lib/graphLayout";

/**
 * The plan a new document opens with.
 *
 * It is the smallest system that shows the whole model: a main component, the
 * variant that maps two color roles, the sub-component that sits inside it, and
 * a semantic chain (`brand` → `primary` → `foreground` | `background`) whose
 * leaves resolve to swatches imported from the Tailwind palette. Every new file
 * and the landing hero draw this plan, so what a first visitor sees is what they
 * get when they start a file.
 *
 * The plan's arrangement is not authored here: it is laid out by the same
 * optimizer the canvas runs on Cmd+O, so a file opens on a laid-out map rather
 * than on a scatter that jumps into shape the first time someone optimizes it.
 * A node still needs a position, so each one starts at the canvas origin.
 */

const createStarterNodes = (): Node<ComponentNodeData>[] => [
	{
		id: "1",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "Button",
			componentType: "main-component",
			description: "Primary button component for user interactions",
		},
	},
	{
		id: "2",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "Primary Button",
			componentType: "variant",
			description: "Primary variant of the button component",
			parentId: "1",
			// A role points at the alias rather than a value, so it keeps its meaning
			// when the swatches behind the alias change.
			variantColors: [
				{ role: "background", tokenId: "23" },
				{ role: "foreground", tokenId: "22" },
			],
		},
	},
	{
		id: "3",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "Button Icon",
			componentType: "sub-component",
			description: "Icon element used within button components",
			parentId: "2",
		},
	},
	// The semantic layer. Segments chain by edge into an alias (brand → primary →
	// background reads brand.primary.background), and each leaf maps that alias to
	// one palette swatch per theme. A semantic token declares no type of its own:
	// the leaf, the only segment that resolves to a value, is what says "color".
	{
		id: "20",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "brand",
			componentType: "token",
			description: "",
			tokenKind: "semantic",
			tokenSegment: "brand",
		},
	},
	{
		id: "21",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "primary",
			componentType: "token",
			description: "",
			tokenKind: "semantic",
			tokenSegment: "primary",
		},
	},
	{
		id: "22",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "foreground",
			componentType: "token",
			description: "",
			tokenKind: "semantic",
			tokenSegment: "foreground",
		},
	},
	{
		id: "23",
		type: "component",
		position: { x: 0, y: 0 },
		data: {
			label: "background",
			componentType: "token",
			description: "",
			tokenKind: "semantic",
			tokenSegment: "background",
		},
	},
];

/** The plan's connections, by node id: the component hierarchy, then the alias chain. */
const STARTER_CONNECTIONS: readonly (readonly [source: string, target: string])[] = [
	["1", "2"], // main component → its variant
	["2", "3"], // variant → the sub-component inside it
	["20", "21"], // brand → primary
	["21", "22"], // primary → foreground
	["21", "23"], // primary → background
];

/**
 * The swatch each leaf segment imports its value from, per theme: a Tailwind hue
 * and shade. The leaf maps its alias to that swatch, so the palette stays the
 * one place the value is defined and editing it updates the alias.
 */
const STARTER_LITERALS: Record<string, Record<string, readonly [hue: string, shade: string]>> = {
	// Light: indigo-600 surface, indigo-50 text. Dark: indigo-400 surface, indigo-950 text.
	"22": { light: ["Indigo", "50"], dark: ["Indigo", "950"] },
	"23": { light: ["Indigo", "600"], dark: ["Indigo", "400"] },
};

const findNode = (nodes: readonly Node<ComponentNodeData>[], id: string): Node<ComponentNodeData> => {
	const node = nodes.find((candidate) => candidate.id === id);
	if (!node) throw new Error(`The sample structure has no node ${id}.`);
	return node;
};

/** The plan's nodes and connections, before its leaves are pointed at any swatch. */
const createPlan = (): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } => {
	const nodes = createStarterNodes();
	// An edge takes the colour a connection between these two types would draw.
	const edges: Edge[] = STARTER_CONNECTIONS.map(([sourceId, targetId]) => {
		const source = findNode(nodes, sourceId);
		const target = findNode(nodes, targetId);
		return {
			id: `e${sourceId}-${targetId}`,
			source: sourceId,
			target: targetId,
			type: "default",
			style: { stroke: getEdgeColor(source.data.componentType, target.data.componentType) },
		};
	});

	return { nodes, edges };
};

/**
 * The sample structure and the palette its colors are imported from.
 *
 * The palette is laid out beside the plan, and the plan's leaves then point at
 * the four swatches they map to. The two are built together because a swatch's
 * node id is only known once the palette exists.
 */
export const createStarterDocument = (): { plan: PaletteMutation; palette: PaletteMutation } => {
	const { nodes: seededNodes, edges: planEdges } = createPlan();

	// The plan arrives arranged, at the spacing dagre gives cards it has no
	// measured size for. The canvas re-runs this once the cards have rendered, so
	// the file opens at the spacing of the real cards (see `ComponentLibraryPlanner`).
	const planNodes = getLayoutedElements(seededNodes, planEdges, "TB").nodes;

	// The palette helper places the grid beside the document it is handed and
	// returns that document plus the grid. Only the grid belongs to the palette.
	const laidOut = createTailwindPalette(planNodes, planEdges);
	const palette: PaletteMutation = {
		nodes: laidOut.nodes.slice(planNodes.length),
		edges: laidOut.edges.slice(planEdges.length),
	};

	const [grid] = listColorPalettes(palette.nodes, palette.edges);
	if (!grid) throw new Error("The starter palette did not come out as a grid.");
	const swatchId = ([hue, shade]: readonly [string, string]): string => {
		const id = grid.cellByPosition.get(paletteCellKey(hue, shade));
		if (!id) throw new Error(`The starter palette has no ${hue} ${shade} swatch to import.`);
		return id;
	};

	const nodes = planNodes.map((node) => {
		const literals = STARTER_LITERALS[node.id];
		if (!literals) return node;

		const tokenThemeLiterals = Object.fromEntries(Object.entries(literals).map(([themeId, swatch]) => [themeId, swatchId(swatch)]));
		return { ...node, data: { ...node.data, tokenThemeLiterals } };
	});

	return { plan: { nodes, edges: planEdges }, palette };
};

/**
 * The document a new project opens with: the sample structure and its palette,
 * laid out beside it. One sample for every path that makes a project, so a new
 * project, a guest canvas, and a duplicated project all open the same way.
 */
export const createInitialDocument = (): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } => {
	const { plan, palette } = createStarterDocument();
	return { nodes: [...palette.nodes, ...plan.nodes], edges: [...palette.edges, ...plan.edges] };
};

/**
 * Where the seed puts the plan, worked out once and cached. The plan's ids are
 * fixed, so this doubles as the list of nodes an unarranged plan holds.
 */
let seededPlan: ReadonlyMap<string, { x: number; y: number }> | null = null;

const getSeededPlan = (): ReadonlyMap<string, { x: number; y: number }> => {
	if (!seededPlan) {
		const { nodes, edges } = createPlan();
		seededPlan = new Map(getLayoutedElements(nodes, edges, "TB").nodes.map((node) => [node.id, node.position]));
	}
	return seededPlan;
};

/** Whether two positions agree to a precision no one can drag to. */
const samePosition = (a: { x: number; y: number }, b: { x: number; y: number }): boolean => Math.abs(a.x - b.x) < 0.5 && Math.abs(a.y - b.y) < 0.5;

/**
 * Whether a document is a file that has never been arranged: its plan is still
 * exactly where a new file's seed puts it.
 *
 * The canvas arranges such a file the first time it opens it, at the spacing the
 * real cards need, and then leaves the arrangement to the document. Once it has
 * been arranged, or someone has moved a node, the plan no longer matches and is
 * never re-laid out behind their back.
 */
export const isUnarrangedStarterDocument = (nodes: Node<ComponentNodeData>[]): boolean => {
	const seeded = getSeededPlan();
	const plan = nodes.filter((node) => !isPaletteNode(node.data));
	if (plan.length !== seeded.size) return false;

	return plan.every((node) => {
		const seededPosition = seeded.get(node.id);
		return !!seededPosition && samePosition(seededPosition, node.position);
	});
};
