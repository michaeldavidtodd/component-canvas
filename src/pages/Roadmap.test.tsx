import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AuthContext, type AuthContextType } from "@/hooks/useAuth";
import Roadmap from "@/pages/Roadmap";
import { SiteFooter } from "@/components/landing/SiteFooter";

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

function renderRoadmap() {
	return renderToStaticMarkup(
		<MemoryRouter>
			<AuthContext.Provider value={guestAuth}>
				<Roadmap />
			</AuthContext.Provider>
		</MemoryRouter>,
	);
}

describe("Roadmap", () => {
	it("lists the six directions the product is heading", () => {
		const html = renderRoadmap();

		[
			"Desktop app",
			"Project sharing &amp; teams",
			"Multiplayer editing",
			"Commenting",
			"Figma integration",
			"Codebase integration",
		].forEach((title) => expect(html).toContain(title));
	});

	it("keeps future work from reading as a current capability", () => {
		const html = renderRoadmap();

		// The desktop shell is not a public download.
		expect(html).toContain("Not a public download yet");
		// Integration is named as a direction, with today's lack of a connection
		// stated in the same row.
		expect(html).toContain("no plugin, sync, or import");
		expect(html).toContain("no codebase connection");
	});

	it("carries expected timing alongside direction, tempered by the fine print", () => {
		const html = renderRoadmap();

		// Dates are fair game, but they read as expectations, never commitments.
		expect(html).toMatch(/\b20\d{2}\b/);
		expect(html).toContain("subject to change");
	});

	it("links back to the landing page", () => {
		const html = renderRoadmap();

		expect(html).toContain('href="/"');
	});
});

describe("SiteFooter", () => {
	it("carries the roadmap and docs alongside the privacy policy", () => {
		const html = renderToStaticMarkup(
			<MemoryRouter>
				<SiteFooter signedIn={false} />
			</MemoryRouter>,
		);

		expect(html).toContain('href="/roadmap"');
		expect(html).toContain('href="/docs"');
		expect(html).toContain('href="/privacy"');
	});
});
