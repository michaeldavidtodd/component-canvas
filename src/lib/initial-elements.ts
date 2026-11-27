import { Edge } from "@xyflow/react";

export const initialNodes = [
	{
		id: "1",
		type: "component",
		position: { x: 250, y: 100 },
		style: { width: 200, height: 80 },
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
		style: { width: 200, height: 80 },
		data: {
			label: "Primary Button",
			componentType: "variant",
			description: "Primary variant of the button component",
			parentId: "1",
			variantColors: [
				{ role: "background", tokenId: "9" },
				{ role: "foreground", tokenId: "6" },
			],
		},
	},
	{
		id: "3",
		type: "component",
		position: { x: 400, y: 250 },
		style: { width: 200, height: 80 },
		data: {
			label: "Secondary Button",
			componentType: "variant",
			description: "Secondary variant of the button component",
			parentId: "1",
			variantColors: [
				{ role: "background", tokenId: "10" },
				{ role: "border", tokenId: "8" },
			],
		},
	},
	{
		id: "4",
		type: "component",
		position: { x: 250, y: 400 },
		style: { width: 200, height: 80 },
		data: {
			label: "Button Icon",
			componentType: "sub-component",
			description: "Icon element used within button components",
		},
	},
	{
		id: "5",
		type: "component",
		position: { x: 600, y: 100 },
		style: { width: 200, height: 80 },
		data: {
			label: "Primary Color",
			componentType: "token",
			description: "Primary brand color token",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#3B82F6",
			tokenFormat: "hex",
		},
	},
	{
		id: "6",
		type: "component",
		position: { x: 600, y: 220 },
		style: { width: 200, height: 80 },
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
		position: { x: 850, y: 100 },
		style: { width: 200, height: 80 },
		data: {
			label: "Surface",
			componentType: "token",
			description: "Neutral surface color token",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#E2E8F0",
			tokenFormat: "hex",
		},
	},
	{
		id: "8",
		type: "component",
		position: { x: 850, y: 220 },
		style: { width: 200, height: 80 },
		data: {
			label: "Border Subtle",
			componentType: "token",
			description: "Low-contrast border color token",
			tokenType: "color",
			tokenKind: "literal",
			tokenValue: "#CBD5E1",
			tokenFormat: "hex",
		},
	},
	// Aliases are the layer a variant role should point at: the role names what
	// the color means, and the literal stays the one place the value is written.
	{
		id: "9",
		type: "component",
		position: { x: 600, y: 340 },
		style: { width: 200, height: 80 },
		data: {
			label: "brand.primary",
			componentType: "token",
			description: "Semantic alias for the primary brand color",
			tokenType: "color",
			tokenKind: "alias",
			tokenAlias: "brand.primary",
		},
	},
	{
		id: "10",
		type: "component",
		position: { x: 850, y: 340 },
		style: { width: 200, height: 80 },
		data: {
			label: "surface.default",
			componentType: "token",
			description: "Semantic alias for the default surface",
			tokenType: "color",
			tokenKind: "alias",
			tokenAlias: "surface.default",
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
	// Literal → alias references. Tokens only connect to other tokens.
	{
		id: "e5-9",
		source: "5",
		target: "9",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
	{
		id: "e7-10",
		source: "7",
		target: "10",
		type: "default",
		style: { stroke: "hsl(45 100% 68%)" },
	},
];
