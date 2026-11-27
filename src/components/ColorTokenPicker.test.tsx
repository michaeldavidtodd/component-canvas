import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { Edge, Node } from "@xyflow/react";

import { ColorTokenPicker } from "@/components/ColorTokenPicker";
import type { ComponentNodeData } from "@/types/component";

const noop = () => {};

const node = (id: string, data: Partial<ComponentNodeData> = {}): Node<ComponentNodeData> => ({
	id,
	type: "component",
	position: { x: 0, y: 0 },
	data: { label: id, componentType: "token", description: "", tokenType: "color", tokenKind: "literal", ...data },
});

const render = (value: string, nodes: Node<ComponentNodeData>[], edges: Edge[] = []): string => renderToStaticMarkup(<ColorTokenPicker value={value} nodes={nodes} edges={edges} onSelect={noop} ariaLabel="Background color token" />);

describe("ColorTokenPicker", () => {
	it("shows the token the role maps to", () => {
		const html = render("brand", [node("brand", { label: "Brand" })]);

		expect(html).toContain("Brand");
	});

	it("shows an alias the role maps to", () => {
		const literal = node("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const alias = node("brand-alias", { label: "brand.primary", tokenKind: "alias", tokenAlias: "brand.primary" });
		const html = render("brand-alias", [literal, alias], [{ id: "e", source: "brand", target: "brand-alias" }]);

		expect(html).toContain("brand.primary");
	});

	it("offers a choice while the role has no token", () => {
		const html = render("", [node("brand", { label: "Brand" })]);

		expect(html).toContain("Select a color token");
	});

	it("reports a mapping whose token is gone", () => {
		const html = render("deleted", [node("brand", { label: "Brand" })]);

		expect(html).toContain("Missing token");
	});
});
