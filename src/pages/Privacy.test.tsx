import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { AuthContext, type AuthContextType } from "@/hooks/useAuth";
import Privacy from "@/pages/Privacy";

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

function renderPrivacy() {
	return renderToStaticMarkup(
		<MemoryRouter>
			<AuthContext.Provider value={guestAuth}>
				<Privacy />
			</AuthContext.Provider>
		</MemoryRouter>,
	);
}

describe("Privacy", () => {
	it("states what the product does not do", () => {
		const html = renderPrivacy();

		// Free, ad-free, and never sells data.
		expect(html).toContain("no ads");
		expect(html.toLowerCase()).toContain("not sell");
	});

	it("is honest about what the advisor sends and to whom", () => {
		const html = renderPrivacy();

		expect(html).toContain("OpenRouter");
		expect(html).toContain("log or train on prompts");
		expect(html).toContain("whitelisted projection");
	});

	it("is honest about guest mode", () => {
		const html = renderPrivacy();

		expect(html).toContain("not saved");
		expect(html).toContain("advisor");
	});

	it("points at a real contact channel rather than a fabricated inbox", () => {
		const html = renderPrivacy();

		expect(html).toContain("michaeldavidtodd/fig-node-planner");
		expect(html).toContain("componentcanvas.io");
	});

	it("links back to the landing page and the privacy route from the footer", () => {
		const html = renderPrivacy();

		expect(html).toContain('href="/"');
		expect(html).toContain('href="/privacy"');
	});
});
