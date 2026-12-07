import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AuthContext, type AuthContextType } from "@/hooks/useAuth";
import Docs from "@/pages/Docs";

const guestAuth: AuthContextType = {
	user: null,
	session: null,
	isAnonymous: false,
	loading: false,
	signUp: async () => ({ error: null }),
	signIn: async () => ({ error: null }),
	confirmEmail: async () => ({ error: null }),
	resetPassword: async () => ({ error: null }),
	updatePassword: async () => ({ error: null }),
	signOut: async () => {},
	switchToAnonymous: () => {},
};

function renderDocs() {
	return renderToStaticMarkup(
		<MemoryRouter>
			<AuthContext.Provider value={guestAuth}>
				<Docs />
			</AuthContext.Provider>
		</MemoryRouter>,
	);
}

describe("Docs", () => {
	it("covers every surface of the app", () => {
		const html = renderDocs();

		[
			"First steps",
			"The three views",
			"Node types &amp; hierarchy",
			"Tokens &amp; aliases",
			"Color themes",
			"Palettes",
			"Importing CSS tokens",
			"System health &amp; the advisor",
			"Sharing &amp; version history",
			"Keyboard shortcuts",
			"Your account",
		].forEach((title) => expect(html).toContain(title));

		// Mechanisms the guide explains, in the guide's own words.
		["Grid View", "theme filter", "semantic", "one undoable step", "read-only share link"].forEach(
			(term) => expect(html).toContain(term),
		);
	});

	it("keeps today's claims honest", () => {
		const html = renderDocs();

		// Figma fidelity is structural, never connectivity.
		expect(html).toContain("not connected to Figma");
		expect(html).toContain("a Figma integration is on the roadmap");
		// The desktop shell is coming soon, not a download.
		expect(html).toContain("coming soon");
		// The advisor's model and allowance are stated plainly.
		expect(html).toContain("may log or train on prompts");
		expect(html).toContain("20 questions a day");
	});

	it("prints the shortcut table with platform-resolved chords", () => {
		const html = renderDocs();

		// Table-only description, not present in the section index.
		expect(html).toContain("Scale the canvas to fit all nodes");
		                expect(html).toContain("Search every view, the project, and the app");
		expect(html).toContain("<kbd");
	});

	it("marks the opening section as current in the index", () => {
		const html = renderDocs();

		// Exactly one entry carries the current marker, and it is the first.
		expect(html.match(/aria-current="true"/g)).toHaveLength(1);
		expect(html).toContain('aria-current="true">First steps<');
	});

	it("links back to the landing page and carries the site footer", () => {
		const html = renderDocs();

		expect(html).toContain('href="/"');
		expect(html).toContain('href="/privacy"');
	});
});
