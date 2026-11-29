import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Node } from "@xyflow/react";

import { WorkspaceHeader } from "@/components/WorkspaceHeader";
import type { ComponentNodeData } from "@/types/component";
import type { ViewMode } from "@/types/view";

const noop = () => {};

const paletteNode: Node<ComponentNodeData> = {
	id: "palette",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "Tailwind", componentType: "group", description: "", paletteRows: ["Red"], paletteColumns: ["50"] },
};

const swatchNode: Node<ComponentNodeData> = {
	id: "red-50",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "Red 50", componentType: "token", description: "", tokenType: "color", tokenKind: "literal", paletteRow: "Red", paletteColumn: "50" },
};

const plainNode: Node<ComponentNodeData> = {
	id: "brand",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "brand.primary", componentType: "token", description: "", tokenKind: "semantic", tokenSegment: "brand.primary" },
};

const colorToken: Node<ComponentNodeData> = {
	id: "brand-color",
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "brand.color", componentType: "token", description: "", tokenType: "color", tokenKind: "literal", tokenValue: "#3B82F6", tokenFormat: "hex" },
};

const THEMES = [
	{ id: "light", label: "Light" },
	{ id: "dark", label: "Dark" },
];

const render = (options: { nodes?: Node<ComponentNodeData>[]; viewMode?: ViewMode; paletteNodesVisible?: boolean } = {}): string =>
	renderToStaticMarkup(
		<WorkspaceHeader
			viewMode={options.viewMode ?? "canvas"}
			nodes={options.nodes ?? []}
			visibleTypes={new Set()}
			onToggleType={noop}
			canUndo={false}
			canRedo={false}
			onUndo={noop}
			onRedo={noop}
			colorThemes={THEMES}
			colorThemeId="light"
			onColorThemeChange={noop}
			paletteNodesVisible={options.paletteNodesVisible}
			onTogglePaletteNodes={noop}
		/>,
	);

describe("WorkspaceHeader theme switch", () => {
	it("stays out of the canvas, which draws every theme at once", () => {
		const html = render({ viewMode: "canvas" });

		expect(html).not.toContain("Preview theme");
	});

	it("previews a theme in the structured map", () => {
		const html = render({ viewMode: "tokens", nodes: [colorToken] });

		expect(html).toContain("Preview theme");
		expect(html).toContain("Dark");
	});
});

describe("WorkspaceHeader theme switch", () => {
	it("stays out when no color is defined yet", () => {
		const html = render({ viewMode: "tokens", nodes: [plainNode] });

		expect(html).not.toContain("Preview theme");
	});
});

describe("WorkspaceHeader palette toggle", () => {
	it("offers the toggle while the document holds a palette", () => {
		const html = render({ nodes: [paletteNode, swatchNode, plainNode] });

		expect(html).toContain("Include color palette");
		expect(html).toContain('aria-pressed="false"');
		expect(html).toContain("Show palette nodes on the canvas");
	});

	it("reads as pressed once palette nodes are shown", () => {
		const html = render({ nodes: [paletteNode, swatchNode], paletteNodesVisible: true });

		expect(html).toContain('aria-pressed="true"');
		expect(html).toContain("Hide palette nodes on the canvas");
	});

	it("stays out of the way when there is no palette", () => {
		const html = render({ nodes: [plainNode] });

		expect(html).not.toContain("Palette nodes");
	});

	it("belongs to the canvas, which is the view it changes", () => {
		const html = render({ nodes: [paletteNode, swatchNode], viewMode: "tokens" });

		expect(html).not.toContain("Palette nodes");
	});
});

describe("WorkspaceHeader type counts", () => {
	it("leaves palette nodes out of the map's type filters", () => {
		const html = render({ nodes: [paletteNode, swatchNode, plainNode], viewMode: "tokens" });

		expect(html).toMatch(/Design Token<\/span><span[^>]*>1<\/span>/);
		expect(html).toMatch(/Group<\/span><span[^>]*>0<\/span>/);
	});
});
