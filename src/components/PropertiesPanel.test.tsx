import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Node } from "@xyflow/react";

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

const render = (data: Partial<ComponentNodeData>, others: Node<ComponentNodeData>[] = []): string => {
	const selectedNode = node("node-1", data);
	return renderToStaticMarkup(
		<PropertiesPanel
			selectedNode={selectedNode}
			nodes={[selectedNode, ...others]}
			edges={[]}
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
});
