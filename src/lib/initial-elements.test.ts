import { describe, expect, it } from "vitest";

import { createInitialDocument, initialEdges, initialNodes } from "@/lib/initial-elements";
import { listColorPalettes } from "@/lib/colorPalettes";
import { TAILWIND_HUES, TAILWIND_SHADES } from "@/lib/tailwindPalette";

describe("createInitialDocument", () => {
	it("keeps the demo plan and adds Tailwind's palette", () => {
		const document = createInitialDocument();
		const [palette] = listColorPalettes(document.nodes, document.edges);

		expect(document.nodes).toHaveLength(initialNodes.length + 1 + TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(document.edges).toHaveLength(initialEdges.length + TAILWIND_HUES.length * TAILWIND_SHADES.length);
		expect(palette.label).toBe("Tailwind");
		expect(palette.rows).toEqual(TAILWIND_HUES.map((hue) => hue.label));
	});
});
