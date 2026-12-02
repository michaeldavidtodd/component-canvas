import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { Benefits } from "@/components/landing/Benefits";
import { Chapters } from "@/components/landing/Chapters";
import { Checks } from "@/components/landing/Checks";

describe("Chapters", () => {
	it("renders the alias chain as a traceable rail", () => {
		const html = renderToStaticMarkup(<Chapters />);

		expect(html).toContain("Trace the token alias chain");
		expect(html).toContain("brand");
		expect(html).toContain("primary");
		expect(html).toContain("foreground");
		expect(html).toContain("background");
	});

	it("names the palette view rather than only drawing it", () => {
		const html = renderToStaticMarkup(<Chapters />);

		expect(html).toContain("palette view");
		expect(html).toContain("one hue per row, one shade per column, one color token per cell");
	});

	it("says the Tailwind ramps are already in the plan", () => {
		const html = renderToStaticMarkup(<Chapters />);

		expect(html).toContain("Tailwind’s 26 hues at 11 shades already in place");
	});
});

describe("Checks", () => {
	it("covers the import, the audit, and the advisor", () => {
		const html = renderToStaticMarkup(<Checks />);

		expect(html).toContain("01 / Import");
		expect(html).toContain("02 / Check");
		expect(html).toContain("03 / Review");
		expect(html).toContain("Token health");
		expect(html).toContain("Cmd+K");
	});

	it("makes claims the app can back", () => {
		const html = renderToStaticMarkup(<Checks />);

		// The import is previewed before it lands; findings point at nodes; the
		// advisor is gated on an account and checked against the live document.
		expect(html).toContain("previewed as a typed token");
		expect(html).toContain("points at the node it came from");
		expect(html).toContain("Sign-in required");
		// Never imply Figma integration: the product models the structure, it does
		// not connect to a file.
		expect(html.toLowerCase()).not.toContain("plugin");
		expect(html.toLowerCase()).not.toContain("sync");
	});
});

describe("Benefits", () => {
	it("no longer repeats the advisor now that it has its own section", () => {
		const html = renderToStaticMarkup(<Benefits />);

		expect(html.toLowerCase()).not.toContain("advisor");
		expect(html).toContain("Catch structural debt early.");
	});
});
