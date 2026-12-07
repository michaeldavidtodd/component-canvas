/**
 * The server-side half of the onboarding record: whether a signed-in account has
 * completed or skipped the tour, held in `public.profiles.onboarding_completed_at`
 * (see the migration of 2026-12-07).
 *
 * The guest flag stays in localStorage — a guest has no account to ask — but the
 * member flag lives here so the once-per-account promise holds across devices and
 * browsers. Kept apart from `@/lib/onboarding` because that module is synchronous
 * and side-effect free, while this one imports the Supabase client, which touches
 * `localStorage` at import time and the Node test environment does not provide.
 */
import { supabase } from "@/integrations/supabase/client";

/**
 * Whether the account's profile records the tour as completed or skipped.
 *
 * A failed read resolves to `true` — the account is treated as having seen the
 * tour — because the tour is replayable from Settings and interrupting a
 * returning account is the worse failure: it is the exact bug this record exists
 * to prevent. A first-time account whose read failed simply sees the tour on the
 * next visit, when the flag is still null.
 */
export const hasCompletedOnboarding = async (userId: string): Promise<boolean> => {
	try {
		const { data, error } = await supabase
			.from("profiles")
			.select("onboarding_completed_at")
			.eq("user_id", userId)
			.maybeSingle();

		if (error) {
			console.error("Error reading the onboarding record:", error);
			return true;
		}
		return data?.onboarding_completed_at != null;
	} catch (error) {
		console.error("Error reading the onboarding record:", error);
		return true;
	}
};

/**
 * Records the tour as completed or skipped. Fire-and-forget by design: the
 * caller closes the tour either way. If the write fails the tour returns on the
 * next visit, which is the lesser harm — a returning account seeing the tour
 * again is recoverable, a write that blocks the close is not.
 */
export const markOnboardingCompleted = async (userId: string): Promise<void> => {
	try {
		const { error } = await supabase
			.from("profiles")
			.update({ onboarding_completed_at: new Date().toISOString() })
			.eq("user_id", userId);

		if (error) console.error("Error saving the onboarding record:", error);
	} catch (error) {
		console.error("Error saving the onboarding record:", error);
	}
};

/**
 * Clears the record so "Replay the tutorial" can run the tour again. Awaited
 * before the tour reopens, so a quick completion cannot land before the clear
 * and be undone by it.
 */
export const clearOnboardingCompleted = async (userId: string): Promise<void> => {
	try {
		const { error } = await supabase
			.from("profiles")
			.update({ onboarding_completed_at: null })
			.eq("user_id", userId);

		if (error) console.error("Error clearing the onboarding record:", error);
	} catch (error) {
		console.error("Error clearing the onboarding record:", error);
	}
};