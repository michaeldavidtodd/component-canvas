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
	it("teaches the model, then the dock, for a signed-in session on a desktop", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: false, isMobile: false }))).toEqual([
			"plan",
			"tokens",
			"views",
			"layout",
			"project",
			"feedback",
		]);
	});

	it("warns a guest that nothing is saved before the feature steps", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: true, isMobile: false }))).toEqual([
			"plan",
			"guest",
			"tokens",
			"views",
			"layout",
			"project",
			"feedback",
		]);
	});

	it("never points a phone at the dock, the panels, or the view switch", () => {
		const mobile = buildOnboardingSteps({ isAnonymous: false, isMobile: true });

		expect(ids(mobile)).toEqual(["plan", "read-only"]);
		expect(JSON.stringify(mobile)).not.toContain("dock");
		expect(JSON.stringify(mobile)).not.toContain("view-toggles");
	});

	it("adds the demo warning to the phone tour for guests", () => {
		expect(ids(buildOnboardingSteps({ isAnonymous: true, isMobile: true }))).toEqual(["plan", "guest", "read-only"]);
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

		for (const label of ["Main Component", "Variant", "Sub Component", "Design Token", "Instance"]) {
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
		for (const [index, step] of desktop.entries()) {
			const html = renderPanel(desktop, index);

			expect(html).not.toContain("!");
			if (step.link) expect(html.split(step.link.label)).toHaveLength(2);
		}
	});
});
