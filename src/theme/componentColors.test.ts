import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Drift guard for the node-type palette. componentColors.css is the single
 * definition of the node colors; componentTypes.ts names one pair (fill + ink)
 * per type, and the marketing surfaces read the same variables instead of
 * re-pinning hexes — their committed-dark roots carry the `dark` class so the
 * palette resolves to its dark values. This test checks the contract from
 * source, so a new node type with no palette entry, a sheet that re-pins its
 * own hex, or a marketing root that dropped its `dark` class fails here rather
 * than shipping a legend dot with no color.
 */

const read = (relative: string): string =>
	readFileSync(fileURLToPath(new URL(relative, import.meta.url)), "utf8");

const PALETTE = read("./componentColors.css");
const COMPONENT_META = read("../lib/componentTypes.ts");

const MARKETING_SHEETS = [
	"../components/landing/landing.css",
	"../components/landing/roadmap.css",
	"../components/landing/docs.css",
	"../components/landing/privacy.css",
	"../components/landing/auth.css",
	"../components/landing/home.css",
];

const MARKETING_SURFACE = read("./marketingSurface.css");

// The surface chrome tokens, defined once in marketingSurface.css.
const CHROME_TOKENS = ["bg", "ink", "dim", "faint", "line", "chip", "chip-line", "cyan"];

// Each committed-dark marketing page pins the palette's dark values on its root.
const MARKETING_ROOTS: Record<string, RegExp> = {
	"../pages/Landing.tsx": /className="unt dark"/,
	"../pages/Roadmap.tsx": /className="lp lp-roadmap dark"/,
	"../pages/Docs.tsx": /className="lp-docs dark"/,
	"../pages/Privacy.tsx": /className="lp-legal dark"/,
	"../pages/Auth.tsx": /className="lp lp-auth dark"/,
};

describe("component color palette", () => {
	it("defines a fill and an ink for every type in componentTypes.ts, in both themes", () => {
		const colorVars = [...COMPONENT_META.matchAll(/colorVar: "--(component-[a-z-]+)"/g)].map((match) => match[1]);
		expect(colorVars.length).toBeGreaterThanOrEqual(6);

		const blocks: Record<string, string> = {};
		for (const selector of [":root", ".dark"]) {
			const start = PALETTE.indexOf(`${selector} {`);
			expect(start, `the palette has no ${selector} block`).toBeGreaterThan(-1);
			blocks[selector] = PALETTE.slice(start, PALETTE.indexOf("}", start));
		}

		for (const name of colorVars) {
			for (const [selector, block] of Object.entries(blocks)) {
				expect(block, `${selector} is missing --${name}`).toContain(`--${name}:`);
				expect(block, `${selector} is missing --${name}-ink`).toContain(`--${name}-ink:`);
			}
		}
	});

	it("keeps the marketing sheets reading the palette instead of re-pinning node colors", () => {
		for (const sheet of MARKETING_SHEETS) {
			const css = read(sheet);
			expect(css, `${sheet} overrides the palette itself`).not.toMatch(/--component-[a-z-]+\s*:/);
			for (const alias of css.matchAll(/--(?:lp|unt)-(?:main|variant|sub|token|instance|group)\s*:\s*([^;]+);/g)) {
				expect(
					alias[1].trim(),
					`${sheet} declares node color "${alias[0]}" — reference hsl(var(--component-*)) instead`,
				).toMatch(/^hsl\(var\(--component-[a-z-]+\)\)$/);
			}
		}
	});

	it("pins committed-dark marketing roots to the palette's dark values", () => {
		for (const [page, rootClass] of Object.entries(MARKETING_ROOTS)) {
			expect(read(page), `${page} root must carry the dark class`).toMatch(rootClass);
		}
	});

	it("defines the marketing chrome once, and lets the sheets take it", () => {
		for (const name of CHROME_TOKENS) {
			expect(MARKETING_SURFACE, `marketingSurface.css is missing --lp-${name}`).toContain(`--lp-${name}:`);
		}
		for (const root of [".lp,", ".lp-docs,", ".lp-legal,", ".unt {"]) {
			expect(MARKETING_SURFACE, `marketingSurface.css must scope chrome to ${root}`).toContain(root);
		}

		for (const sheet of MARKETING_SHEETS) {
			if (sheet.endsWith("home.css")) continue;
			const css = read(sheet);
			expect(css, `${sheet} re-declares surface chrome tokens`).not.toMatch(/--(lp|unt)-(bg|ink|dim|faint|line|chip|chip-line|cyan)\s*:/);
		}

		// The homepage keeps its own `--unt-*` naming, but every alias must
		// reference the shared chrome — only --unt-faint may carry a local value.
		const home = read("../components/landing/home.css");
		for (const alias of home.matchAll(/--unt-(?:bg|ink|dim|line|chip|chip-line|cyan)\s*:\s*([^;]+);/g)) {
			expect(alias[1].trim(), `home.css alias ${alias[0]} must reference --lp-*`).toMatch(/^var\(--lp-[a-z-]+\)$/);
		}
	});
});
