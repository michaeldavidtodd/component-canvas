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

	it("shows the alias of the semantic token the role maps to", () => {
		const literal = node("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const root = node("brand-root", { label: "brand", tokenSegment: "brand", tokenKind: "semantic" });
		const aliasLeaf = node("brand-alias", { label: "primary", tokenSegment: "primary", tokenKind: "semantic", tokenThemeLiterals: { light: "brand" } });
		const html = render("brand-alias", [literal, root, aliasLeaf], [{ id: "e", source: "brand-root", target: "brand-alias" }]);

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

	it("names a token that exists but isn't assignable", () => {
		// An imported placeholder literal has no token type, so it isn't offered, but a
		// binding that names it should still read as that token.
		const html = render("placeholder", [node("placeholder", { label: "brand-blue", tokenType: undefined })]);

		expect(html).toContain("brand-blue");
		expect(html).not.toContain("Missing token");
	});

	it("asks for a literal when only literals are allowed", () => {
		const html = renderToStaticMarkup(<ColorTokenPicker value="" nodes={[node("brand", { label: "Brand" })]} edges={[]} onSelect={noop} ariaLabel="Light literal" literalsOnly />);

		expect(html).toContain("Select a literal");
	});

	it("shows a value it doesn't offer rather than calling it missing", () => {
		const literal = node("brand", { label: "Brand", tokenValue: "#3B82F6", tokenFormat: "hex" });
		const aliasLeaf = node("brand-alias", { label: "brand.primary", tokenSegment: "brand.primary", tokenKind: "semantic", tokenThemeLiterals: { light: "brand" } });
		const html = renderToStaticMarkup(<ColorTokenPicker value="brand-alias" nodes={[literal, aliasLeaf]} edges={[]} onSelect={noop} ariaLabel="Light literal" literalsOnly />);

		expect(html).toContain("brand.primary");
		expect(html).not.toContain("Missing token");
	});

	it("renders an inherited value quietly", () => {
		const html = renderToStaticMarkup(<ColorTokenPicker value="brand" nodes={[node("brand", { label: "Brand" })]} edges={[]} onSelect={noop} ariaLabel="Dark literal" muted />);

		expect(html).toContain("Brand");
		expect(html).toContain("text-muted-foreground");
	});
});
