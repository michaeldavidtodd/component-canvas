import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Edge, Node } from "@xyflow/react";

import { PropertiesPanel } from "@/components/PropertiesPanel";
import type { ComponentNodeData } from "@/types/component";

const noop = () => {};

const node = (id: string, data: Partial<ComponentNodeData>): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: "Primary", componentType: "variant", description: "", ...data },
});

const colorToken = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => node(id, { label: id, componentType: "token", tokenType: "color", tokenKind: "literal", tokenValue: "#3B82F6", tokenFormat: "hex", ...data });

const render = (data: Partial<ComponentNodeData>, others: Node<ComponentNodeData>[] = [], edges: Edge[] = []): string => {
	const selectedNode = node("node-1", data);
	return renderToStaticMarkup(
		<PropertiesPanel
			selectedNode={selectedNode}
			nodes={[selectedNode, ...others]}
			edges={edges}
			visibleTypes={new Set([selectedNode.data.componentType])}
			onUpdateNode={noop}
			onDeleteNode={noop}
			onSetParents={noop}
		/>,
	);
};

describe("PropertiesPanel colors", () => {
	it("maps a variant role to a color token", () => {
		const html = render({ variantColors: [{ role: "background", tokenId: "token-1" }] }, [colorToken("token-1", { label: "Primary Color" })]);

		expect(html).toContain("Colors");
		expect(html).toContain("Background");
		expect(html).toContain("Primary Color");
		expect(html).toContain("Add color");
	});

	it("asks for a name when the role is other", () => {
		const html = render({ variantColors: [{ role: "other", customRole: "accent", tokenId: "token-1" }] }, [colorToken("token-1")]);

		expect(html).toContain("accent");
		expect(html).toContain("Custom role, e.g. accent");
	});

	it("shows a mapping whose token is gone as missing", () => {
		const html = render({ variantColors: [{ role: "border", tokenId: "deleted-token" }] });

		expect(html).toContain("Missing token");
	});

	it("drops the color usage field from color tokens", () => {
		const html = render({ componentType: "token", tokenType: "color", tokenKind: "literal", tokenValue: "#3B82F6", tokenFormat: "hex" });

		expect(html).not.toContain("Color Usage");
		expect(html).not.toContain("Subtype");
		expect(html).toContain("Color Format");
	});

	it("keeps the sub-type field for the token types that have one", () => {
		const html = render({ componentType: "token", tokenType: "spacing", tokenKind: "literal", tokenValue: "16", tokenFormat: "px" });

		expect(html).toContain("Spacing Type");
	});

	it("groups a variant's colors by theme", () => {
		const html = render({ variantColors: [{ role: "background", tokenId: "token-1" }] }, [colorToken("token-1", { label: "Primary Color" })]);

		expect(html).toContain("Light");
		expect(html).toContain("Dark");
		expect(html).toContain("inherits Light");
		expect(html.match(/Primary Color/g)).toHaveLength(2);
	});

	it("shows a theme's own token in that theme's group", () => {
		const html = render(
			{
				variantColors: [
					{ role: "background", tokenId: "token-1" },
					{ role: "background", themeId: "dark", tokenId: "token-2" },
				],
			},
			[colorToken("token-1", { label: "Primary Color" }), colorToken("token-2", { label: "Primary Dark" })],
		);

		expect(html).toContain("1 set");
		expect(html).toContain("Primary Dark");
		expect(html).toContain("Use the Light token for Background");
	});

	it("gives a semantic token a literal per theme", () => {
		const literal = colorToken("literal-1", { label: "Brand Blue" });
		const html = render({ componentType: "token", tokenType: "color", tokenKind: "semantic", tokenSegment: "primary", label: "primary", tokenThemeLiterals: { light: "literal-1" } }, [literal]);

		expect(html).toContain("Theme Values");
		expect(html).toContain("follows Light");
		expect(html).toContain("Brand Blue");
	});

	it("names a semantic token by its segment and derived alias", () => {
		const parent = colorToken("parent-1", { label: "primary", tokenSegment: "primary", tokenKind: "semantic" });
		const html = render({ componentType: "token", tokenType: "color", tokenKind: "semantic", tokenSegment: "foreground", label: "foreground", tokenThemeLiterals: { light: "parent-1" } }, [parent], [{ id: "e", source: "parent-1", target: "node-1" }]);

		expect(html).toContain("Segment");
		expect(html).toContain("primary.foreground");
	});

	it("leaves the theme values off a token that isn't a color semantic", () => {
		const html = render({ componentType: "token", tokenType: "spacing", tokenKind: "semantic", tokenSegment: "md", label: "md" });

		expect(html).not.toContain("Theme Values");
	});

	it("keeps a palette swatch a literal", () => {
		const swatch = render({ componentType: "token", tokenType: "color", tokenKind: "literal", tokenValue: "#3B82F6", tokenFormat: "hex", paletteRow: "Red", paletteColumn: "500" });
		const free = render({ componentType: "token", tokenType: "color", tokenKind: "literal", tokenValue: "#3B82F6", tokenFormat: "hex" });

		expect(swatch).toContain("Palette swatches are literals");
		expect(free).not.toContain("Palette swatches are literals");
	});
});
