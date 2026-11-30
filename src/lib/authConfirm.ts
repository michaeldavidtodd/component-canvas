import type { EmailOtpType } from "@supabase/supabase-js";

/**
 * Email links that carry a token hash instead of a GoTrue redirect.
 *
 * Supabase's own confirmation link sends the browser through
 * `<project>.supabase.co/auth/v1/verify`, which only lands back on the app if the
 * project's site URL and redirect allowlist agree — and it hands the token to any
 * client that pre-opens the URL. `supabase/templates/confirmation.html` instead
 * links to `/#/auth?token_hash=…`, and the `/auth` page spends the token with
 * `verifyOtp`, so the flow stays on the app's own origin.
 */
export interface ConfirmRequest {
	tokenHash: string;
	type: EmailOtpType;
}

/** The types `/auth` will verify; anything else is left to the sign-in form. */
const CONFIRM_TYPES: readonly EmailOtpType[] = ["signup", "email", "magiclink", "recovery", "invite"];

/** Reads the `token_hash` / `type` pair a confirmation link carries, if it has both. */
export const parseConfirmRequest = (search: string): ConfirmRequest | null => {
	const params = new URLSearchParams(search);
	const tokenHash = params.get("token_hash");
	const type = CONFIRM_TYPES.find((known) => known === params.get("type"));
	return tokenHash && type ? { tokenHash, type } : null;
};
