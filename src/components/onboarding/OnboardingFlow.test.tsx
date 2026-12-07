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
			"explore",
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

	it("leaves the explore close out for a guest, whose tour ends on the layout step", () => {
		const guest = buildOnboardingSteps({ isAnonymous: true, isMobile: false });

		expect(ids(guest)).not.toContain("explore");
		expect(guest.at(-1)?.id).toBe("layout");
	});

	it("ends on the product rather than on a feedback form", () => {
		const last = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).at(-1);

		expect(last?.id).toBe("explore");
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

		expect(advisorHint(false)).toBe("Menu → AI advisor");
		expect(advisorHint(true)).toContain("sign in");
	});

	it("opens the menu and points the palettes step at its row inside it", () => {
		const palettes = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "palettes");

		expect(palettes?.openMenu).toBe(true);
		expect(palettes?.target?.ring).toBe('[data-onboarding-target="dock-menu-palettes"]');
		expect(palettes?.target?.mask).toBe('[data-onboarding-target="dock"], [data-onboarding-target="dock-menu-panel"]');
	});

	it("places the palettes step's panel beside the dock so the nav stays in view", () => {
		const palettes = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "palettes");

		// The view rows sit on the left of the menu card, so the panel anchors to the
		// left of the dock and only crosses right when that would cover the row.
		expect(palettes?.panelSide).toBe("left");
	});

	it("opens the menu and points the system health step at its row inside it", () => {
		const health = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "health");

		expect(health?.openMenu).toBe(true);
		expect(health?.target?.ring).toBe('[data-onboarding-target="dock-menu-review"]');
		expect(health?.target?.mask).toBe('[data-onboarding-target="dock"], [data-onboarding-target="dock-menu-panel"]');
		expect(health?.panelSide).toBe("left");
	});

	it("opens the menu and points the advisor step at its row inside it", () => {
		const advisor = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "advisor");

		expect(advisor?.openMenu).toBe(true);
		expect(advisor?.target?.ring).toBe('[data-onboarding-target="dock-menu-advisor"]');
		expect(advisor?.target?.mask).toBe('[data-onboarding-target="dock"], [data-onboarding-target="dock-menu-panel"]');
		expect(advisor?.panelSide).toBe("left");
	});

	it("opens the menu and points the import step at its row inside it", () => {
		const importStep = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "import");

		expect(importStep?.openMenu).toBe(true);
		expect(importStep?.target?.ring).toBe('[data-onboarding-target="dock-menu-import"]');
		expect(importStep?.target?.mask).toBe('[data-onboarding-target="dock"], [data-onboarding-target="dock-menu-panel"]');
		expect(importStep?.panelSide).toBe("left");
	});

	it("centers the explore step over the canvas rather than pointing at a row", () => {
		const explore = buildOnboardingSteps({ isAnonymous: false, isMobile: false }).find((step) => step.id === "explore");

		expect(explore?.target).toBeNull();
		expect(explore?.openMenu).toBeUndefined();
	});

	it("points a phone at the dock it keeps and centers the explore step", () => {
		const mobile = buildOnboardingSteps({ isAnonymous: false, isMobile: true });

		expect(ids(mobile)).toEqual(["plan", "tokens", "views", "palettes", "explore", "read-only"]);
		const ring = (id: string) => mobile.find((step) => step.id === id)?.target?.ring;

		expect(ring("views")).toBe('[data-onboarding-target="dock-menu"]');
		expect(ring("palettes")).toBe('[data-onboarding-target="dock-menu-palettes"]');
		expect(ring("explore")).toBeUndefined();
		// A phone's dock spans the window: a side anchor would cover the row the
		// step points at, so the phone keeps the default placement.
		expect(mobile.find((step) => step.id === "palettes")?.panelSide).toBeUndefined();
		// Edit-only targets stay out of the phone tour; the step list itself
		// (asserted above) is what keeps the edit-only steps out.
		expect(JSON.stringify(mobile)).not.toContain("dock-group-layout");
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
