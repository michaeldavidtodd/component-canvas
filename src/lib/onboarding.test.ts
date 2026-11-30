import { afterEach, describe, expect, it } from "vitest";

import { forgetOnboarding, hasSeenOnboarding, markOnboardingSeen, onboardingAudience } from "@/lib/onboarding";

/** The tour reads `window.localStorage`; the suite runs in Node, so stub it. */
const installStorage = () => {
	const entries = new Map<string, string>();
	const localStorage = {
		getItem: (key: string) => entries.get(key) ?? null,
		setItem: (key: string, value: string) => {
			entries.set(key, value);
		},
		removeItem: (key: string) => {
			entries.delete(key);
		},
	};
	(globalThis as { window?: unknown }).window = { localStorage };
	return entries;
};

afterEach(() => {
	delete (globalThis as { window?: unknown }).window;
});

describe("onboarding attendance", () => {
	it("maps an anonymous session to the guest audience", () => {
		expect(onboardingAudience(true)).toBe("guest");
		expect(onboardingAudience(false)).toBe("member");
	});

	it("keeps guest and member flags separate", () => {
		installStorage();
		markOnboardingSeen("guest");
		expect(hasSeenOnboarding("guest")).toBe(true);
		expect(hasSeenOnboarding("member")).toBe(false);
	});

	it("treats the flag written by the previous tour as seen for members only", () => {
		const entries = installStorage();
		entries.set("hasSeenOnboarding", "true");
		expect(hasSeenOnboarding("member")).toBe(true);
		expect(hasSeenOnboarding("guest")).toBe(false);
	});

	it("clears every flag so the tour can be replayed", () => {
		const entries = installStorage();
		entries.set("hasSeenOnboarding", "true");
		markOnboardingSeen("guest");
		markOnboardingSeen("member");

		forgetOnboarding();

		expect(hasSeenOnboarding("guest")).toBe(false);
		expect(hasSeenOnboarding("member")).toBe(false);
	});
});
