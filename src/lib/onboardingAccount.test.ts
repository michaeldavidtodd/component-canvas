// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The server record, checked against the calls it makes.
 *
 * The once-per-account promise rests on these three functions: the read decides
 * whether the tour may open, the write retires it, and the clear arms the replay.
 * The shape of each request — which table, which column, which filter — is the
 * only record of those choices, so it is asserted here.
 */

const fake = vi.hoisted(() => ({
	maybeSingle: vi.fn(),
	update: vi.fn(),
	eq: vi.fn(),
	select: vi.fn(),
	from: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
	supabase: {
		from: fake.from,
	},
}));

import { clearOnboardingCompleted, hasCompletedOnboarding, markOnboardingCompleted } from "@/lib/onboardingAccount";

/** Builds the read chain: `from("profiles").select(...).eq(...).maybeSingle()`. */
const chainRead = (result: { data?: unknown; error?: unknown }) => {
	fake.from.mockReturnValue({
		select: fake.select.mockReturnValue({
			eq: fake.eq.mockReturnValue({
				maybeSingle: fake.maybeSingle.mockResolvedValue(result),
			}),
		}),
	});
};

beforeEach(() => {
	vi.clearAllMocks();
});

describe("hasCompletedOnboarding", () => {
	it("reads the account's profile row and reports a timestamp as seen", async () => {
		chainRead({ data: { onboarding_completed_at: "2026-12-07T09:00:00.000Z" }, error: null });

		await expect(hasCompletedOnboarding("user-1")).resolves.toBe(true);

		expect(fake.from).toHaveBeenCalledWith("profiles");
		expect(fake.select).toHaveBeenCalledWith("onboarding_completed_at");
		expect(fake.eq).toHaveBeenCalledWith("user_id", "user-1");
	});

	it("reports a null timestamp as not seen", async () => {
		chainRead({ data: { onboarding_completed_at: null }, error: null });

		await expect(hasCompletedOnboarding("user-1")).resolves.toBe(false);
	});

	it("treats a failed read as seen, so a returning account is never interrupted", async () => {
		chainRead({ data: null, error: { message: "network" } });

		await expect(hasCompletedOnboarding("user-1")).resolves.toBe(true);
	});
});

describe("markOnboardingCompleted", () => {
	it("stamps the account's profile row with the completion time", async () => {
		const updateEq = vi.fn().mockResolvedValue({ error: null });
		fake.from.mockReturnValue({
			update: vi.fn((payload: unknown) => {
				expect(payload).toMatchObject({ onboarding_completed_at: expect.any(String) });
				return { eq: updateEq };
			}),
		});

		await markOnboardingCompleted("user-1");

		expect(fake.from).toHaveBeenCalledWith("profiles");
		expect(updateEq).toHaveBeenCalledWith("user_id", "user-1");
	});

	it("swallows a failed write, because the tour closing must not block on it", async () => {
		fake.from.mockReturnValue({
			update: vi.fn(() => ({ eq: vi.fn().mockResolvedValue({ error: { message: "offline" } }) })),
		});

		await expect(markOnboardingCompleted("user-1")).resolves.toBeUndefined();
	});
});

describe("clearOnboardingCompleted", () => {
	it("nulls the account's profile row so the tour can run again", async () => {
		const updateEq = vi.fn().mockResolvedValue({ error: null });
		fake.from.mockReturnValue({
			update: vi.fn((payload: unknown) => {
				expect(payload).toEqual({ onboarding_completed_at: null });
				return { eq: updateEq };
			}),
		});

		await clearOnboardingCompleted("user-1");

		expect(fake.from).toHaveBeenCalledWith("profiles");
		expect(updateEq).toHaveBeenCalledWith("user_id", "user-1");
	});
});