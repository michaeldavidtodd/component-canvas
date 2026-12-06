import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { OnboardingPanel } from "@/components/onboarding/OnboardingFlow";
import { buildOnboardingSteps, type OnboardingStep } from "@/components/onboarding/steps";

const noop = () => {};

const renderPanel = (steps: OnboardingStep[], index: number): string =>
	renderToStaticMarkup(
		<OnboardingPanel
			step={steps[index]}
			index={index}
			total={steps.length}
			onNext={noop}
			onPrevious={noop}
			onSkip={noop}
			onDismiss={noop}
		/>,
	);

const ids = (steps: OnboardingStep[]) => steps.map((step) => step.id);

describe("buildOnboardingSteps", () => {
	it("teaches the model, then what the app does with it, for a signed-in desktop", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: false, isMobile: false }))).toEqual([
			"plan",
			"tokens",
			"views",
			"palettes",
			"health",
			"advisor",
			"import",
			"layout",
			"project",
		]);
	});

	it("warns a guest that nothing is saved before the capability steps", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: true, isMobile: false }))).toEqual([
			"plan",
			"guest",
			"tokens",
			"views",
			"palettes",
			"health",
			"advisor",
			"import",
			"layout",
		]);
	});

	it("leaves the Project menu out for a guest, who has none", () => {
		const guest = buildOnboardingSteps({ isAnonymous: true, isMobile: false });

		expect(ids(guest)).not.toContain("project");
		expect(guest.at(-1)?.id).toBe("layout");
	});

	it("ends on the product rather than on a feedback form", () => {
		const last = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).at(-1);

		expect(last?.id).toBe("project");
		expect(ids(buildOnboardingSteps({ isAnonymous: false, isMobile: false }))).not.toContain("feedback");
	});

	it("says the Tailwind ramp ships with the project", () => {
		const palettes = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "palettes");

		expect(palettes?.description).toContain("Tailwind");
		expect(palettes?.description).toContain("26 hues at 11 shades");
	});

	it("says the advisor needs an account rather than walking a guest to a locked door", () => {
		const advisorHint = (isAnonymous: boolean) =>
			buildOnboardingSteps({ isAnonymous, isMobile: false }).find((step) => step.id === "advisor")?.hint;

		expect(advisorHint(false)).toBe("Menu → Advisor ⌘K");
		expect(advisorHint(true)).toContain("sign in");
	});

	it("points the view steps at the dock menu, and the tools at their own controls", () => {
		const steps = buildOnboardingSteps({ isAnonymous: false, isMobile: false });
		const ring = (id: string) => steps.find((step) => step.id === id)?.target?.ring;

		// The views, the review, and the advisor are rows inside the menu, which
		// opens on hover: the tour points at the button that holds them.
		expect(ring("health")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("advisor")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("palettes")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("import")).toBe('[data-onboarding-target="dock-group-import"]');
	});

	it("points a phone at the dock it keeps: views, palettes, and the project menu", () => {
		const mobile = buildOnboardingSteps({ isAnonymous: false, isMobile: true });

		expect(ids(mobile)).toEqual(["plan", "tokens", "views", "palettes", "project", "read-only"]);
		const ring = (id: string) => mobile.find((step) => step.id === id)?.target?.ring;

		expect(ring("views")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("palettes")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("project")).toBe('[data-onboarding-target="dock-menu"]');
		// Edit-only steps and targets stay out of the phone tour.
		expect(JSON.stringify(mobile)).not.toContain("dock-group-import");
		expect(JSON.stringify(mobile)).not.toContain("dock-group-layout");
		expect(JSON.stringify(mobile)).not.toContain("mobile-account");
	});

	it("adds the demo warning to the phone tour for guests", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: true, isMobile: true }))).toEqual(["plan", "guest", "tokens", "views", "palettes", "read-only"]);
	});
});

describe("OnboardingPanel", () => {
	const desktop = buildOnboardingSteps({ isAnonymous: false, isMobile: false });

	it("names the action rather than previewing the next step", () => {
		const first = renderPanel(desktop, 0);
		const last = renderPanel(desktop, desktop.length - 1);

		expect(first).toContain("Next");
		expect(first).not.toContain("Get started");
		expect(first).not.toContain(desktop[1].title);
		expect(last).toContain("Get started");
	});

	it("offers a skip on every step but the last", () => {
		expect(renderPanel(desktop, 0)).toContain("Skip tour");
		expect(renderPanel(desktop, desktop.length - 1)).not.toContain("Skip tour");
	});

	it("shows position in the tour", () => {
		expect(renderPanel(desktop, 2)).toContain(`Step 3 of ${desktop.length}`);
	});

	it("keys the five node types with their own labels", () => {
		const html = renderPanel(desktop, 0);

		for (const label of ["Main component", "Variant", "Sub component", "Design token", "Instance"]) {
			expect(html).toContain(label);
		}
	});

	it("spells out the token chain when the step is about tokens", () => {
		const html = renderPanel(desktop, desktop.findIndex((step) => step.id === "tokens"));

		expect(html).toContain("brand");
		expect(html).toContain("primary");
		expect(html).toContain("foreground");
	});

	it("states each fact once, without exclamations", () => {
		for (const [index] of desktop.entries()) {
			const html = renderPanel(desktop, index);

			expect(html).not.toContain("!");
		}
	});
});
