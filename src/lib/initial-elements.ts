import type { Edge, Node } from "@xyflow/react";

import type { ComponentNodeData } from "@/types/component";
import { createTailwindPalette } from "@/lib/colorPalettes";

export const initialNodes = [
	{
		id: "1",
		type: "component",
		position: { x: 250, y: 100 },
		data: {
			label: "Button",
			componentType: "main-component",
			description: "Primary button component for user interactions",
		},
	},
	{
		id: "2",
		type: "component",
		position: { x: 100, y: 250 },
		data: {
			label: "Primary Button",
			componentType: "variant",
			description: "Primary variant of the button component",
			parentId: "1",
			variantColors: [
				{ role: "background", tokenId: "23" },
				{ role: "foreground", tokenId: "22" },
			],
		},
	},
	{
		id: "3",
		type: "component",
		position: { x: 400, y: 250 },
		data: {
			label: "Secondary Button",
			componentType: "variant",
			description: "Secondary variant of the button component",
			parentId: "1",
			variantColors: [
				{ role: "background", tokenId: "25" },
				{ role: "border", tokenId: "26" },
			],
		},
	},
	{
		id: "4",
		type: "component",
		position: { x: 250, y: 400 },
		data: {
			label: "Button Icon",
			componentType: "sub-component",
			description: "Icon element used within button components",
		},
	},
	{
		id: "5",
		type: "component",
		position: { x: 1300, y: 100 },
		data: {
			label: "Primary Color",
			componentType: "token",
			description: "Primary brand color, as a raw value",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#3B82F6",
			tokenFormat: "hex",
		},
	},
	{
		id: "6",
		type: "component",
		position: { x: 1300, y: 220 },
		data: {
			label: "On Primary",
			componentType: "token",
			description: "Text and icon color used on the primary color",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#FFFFFF",
			tokenFormat: "hex",
		},
	},
	{
		id: "7",
		type: "component",
		position: { x: 1300, y: 340 },
		data: {
			label: "Surface",
			componentType: "token",
			description: "Neutral surface color",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#E2E8F0",
			tokenFormat: "hex",
		},
	},
	{
		id: "8",
		type: "component",
		position: { x: 1300, y: 460 },
		data: {
			label: "Border Subtle",
			componentType: "token",
			description: "Low-contrast border color",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#CBD5E1",
			tokenFormat: "hex",
		},
	},
	// The same four values as they read in the dark theme. A literal is one value,
	// so each theme gets its own; the alias is what names them together.
	{
		id: "9",
		type: "component",
		position: { x: 1300, y: 580 },
		data: {
			label: "Primary Color Dark",
			componentType: "token",
			description: "Primary brand color in the dark theme",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#60A5FA",
			tokenFormat: "hex",
		},
	},
	{
		id: "10",
		type: "component",
		position: { x: 1300, y: 700 },
		data: {
			label: "Surface Dark",
			componentType: "token",
			description: "Neutral surface color in the dark theme",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#1E293B",
			tokenFormat: "hex",
		},
	},
	{
		id: "11",
		type: "component",
		position: { x: 1300, y: 820 },
		data: {
			label: "On Primary Dark",
			componentType: "token",
			description: "Text and icon color on the primary color in the dark theme",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#0F172A",
			tokenFormat: "hex",
		},
	},
	{
		id: "12",
		type: "component",
		position: { x: 1300, y: 940 },
		data: {
			label: "Border Subtle Dark",
			componentType: "token",
			description: "Border color in the dark theme",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#334155",
			tokenFormat: "hex",
		},
	},
	// The semantic layer. Segments chain into an alias (brand → primary →
	// background reads brand.primary.background), and each leaf maps that alias to
	// one literal per theme. Variant roles point here, so a role keeps its meaning
	// as values change.
	{
		id: "20",
		type: "component",
		position: { x: 700, y: 100 },
		data: {
			label: "brand",
			componentType: "token",
			description: "Everything the brand owns",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "brand",
		},
	},
	{
		id: "21",
		type: "component",
		position: { x: 700, y: 220 },
		data: {
			label: "primary",
			componentType: "token",
			description: "The brand's primary surface family",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "primary",
		},
	},
	{
		id: "22",
		type: "component",
		position: { x: 700, y: 340 },
		data: {
			label: "foreground",
			componentType: "token",
			description: "Text and icons on the primary background",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "foreground",
			tokenThemeLiterals: { light: "6", dark: "11" },
		},
	},
	{
		id: "23",
		type: "component",
		position: { x: 700, y: 460 },
		data: {
			label: "background",
			componentType: "token",
			description: "The primary brand color as a surface",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "background",
			tokenThemeLiterals: { light: "5", dark: "9" },
		},
	},
	{
		id: "24",
		type: "component",
		position: { x: 1000, y: 100 },
		data: {
			label: "surface",
			componentType: "token",
			description: "Neutral surfaces and their edges",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "surface",
		},
	},
	{
		id: "25",
		type: "component",
		position: { x: 1000, y: 220 },
		data: {
			label: "default",
			componentType: "token",
			description: "The default page surface",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "default",
			tokenThemeLiterals: { light: "7", dark: "10" },
		},
	},
	{
		id: "26",
		type: "component",
		position: { x: 1000, y: 340 },
		data: {
			label: "border",
			componentType: "token",
			description: "Low-contrast borders on the default surface",
			tokenType: "color",
			tokenKind: "semantic",
			tokenSegment: "border",
			tokenThemeLiterals: { light: "8", dark: "12" },
		},
	},
];

export const initialEdges: Edge[] = [
	{
		id: "e1-2",
		source: "1",
		target: "2",
		type: "default",
		style: { stroke: "hsl(258 100% 68%)" },
	},
	{
		id: "e1-3",
		source: "1",
		target: "3",
		type: "default",
		style: { stroke: "hsl(258 100% 68%)" },
	},
	{
		id: "e2-4",
		source: "2",
		target: "4",
		type: "default",
		style: { stroke: "hsl(216 8% 45%)" },
	},
	{
		id: "e3-4",
		source: "3",
		target: "4",
		type: "default",
		style: { stroke: "hsl(216 8% 45%)" },
	},
	// The semantic chains. Segments chain by edge, and the alias is what they spell.
	{
		id: "e20-21",
		source: "20",
		target: "21",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
	{
		id: "e21-22",
		source: "21",
		target: "22",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
	{
		id: "e21-23",
		source: "21",
		target: "23",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
	{
		id: "e24-25",
		source: "24",
		target: "25",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
	{
		id: "e24-26",
		source: "24",
		target: "26",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
];

/**
 * The document a new account opens: the demo plan plus the palette every new
 * file starts from, laid out beside it. Built in one call so the palette's node
 * and edge ids agree.
 */
export const createInitialDocument = (): { nodes: Node<ComponentNodeData>[]; edges: Edge[] } => {
	const { nodes, edges } = createTailwindPalette(initialNodes as Node<ComponentNodeData>[], initialEdges);
	return { nodes, edges };
};
