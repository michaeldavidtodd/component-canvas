import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { createTailwindPalette, listColorPalettes, paletteCellKey, type PaletteMutation } from "@/lib/colorPalettes";
import { getEdgeColor } from "@/lib/connectionTypes";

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
 * Components sit in the left column and the token tree in the right one, roughly
 * mirroring how Figma lays a component out beside its variables.
 */

const createStarterNodes = (): Node<ComponentNodeData>[] => [
	{
		id: "1",
		type: "component",
		position: { x: 120, y: 60 },
		data: {
			label: "Button",
			componentType: "main-component",
			description: "Primary button component for user interactions",
		},
	},
	{
		id: "2",
		type: "component",
		position: { x: 40, y: 250 },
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
		position: { x: 60, y: 480 },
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
		position: { x: 880, y: 60 },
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
		position: { x: 870, y: 230 },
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
		position: { x: 520, y: 450 },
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
		position: { x: 860, y: 450 },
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
	if (!node) throw new Error(`The starter plan has no node ${id}.`);
	return node;
};

/**
 * The starter plan and the palette its colors are imported from.
 *
 * The palette is laid out beside the plan, and the plan's leaves then point at
 * the four swatches they map to. The two are built together because a swatch's
 * node id is only known once the palette exists.
 */
export const createStarterDocument = (): { plan: PaletteMutation; palette: PaletteMutation } => {
	const planNodes = createStarterNodes();
	// An edge takes the colour a connection between these two types would draw.
	const planEdges: Edge[] = STARTER_CONNECTIONS.map(([sourceId, targetId]) => {
		const source = findNode(planNodes, sourceId);
		const target = findNode(planNodes, targetId);
		return {
			id: `e${sourceId}-${targetId}`,
			source: sourceId,
			target: targetId,
			type: "default",
			style: { stroke: getEdgeColor(source.data.componentType, target.data.componentType) },
		};
	});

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
 * The document a new file opens with: the starter plan and its palette, laid out
 * beside it. One starter for every path that makes a file, so a new project, a
 * guest canvas, and a duplicated project all open on the same plan.
 */
export const createInitialDocument = (): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } => {
	const { plan, palette } = createStarterDocument();
	return { nodes: [...palette.nodes, ...plan.nodes], edges: [...palette.edges, ...plan.edges] };
};
