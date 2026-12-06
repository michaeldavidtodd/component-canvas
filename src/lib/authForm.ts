/**
 * Client-side checks for the sign-in, sign-up, and password-reset forms, and the
 * copy that goes with them.
 *
 * Pure on purpose, like `account.ts`: the auth page and its tests read the same
 * rules from here, and neither pulls the Supabase client into a test. The email
 * shape check mirrors `validateEmailChange` in `account.ts`, and the password
 * floor is the same `MIN_PASSWORD_LENGTH` the account settings enforce, so the
 * whole product refuses the same addresses and passwords.
 */
import { MIN_PASSWORD_LENGTH } from "@/lib/account";

/** The same loose email shape `account.ts` uses; the browser's `type="email"` does the real work. */
const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The guidance under a password field, and the refusal a too-short password earns. */
export const PASSWORD_HINT = `Use at least ${MIN_PASSWORD_LENGTH} characters.`;

/** A reason to refuse an address in an auth form, or null when it is worth sending. */
export const validateAuthEmail = (email: string): string | null => {
	const trimmed = email.trim();
	if (!trimmed) return "Enter your email address.";
	if (!EMAIL_SHAPE.test(trimmed)) return "That doesn't look like an email address.";
	return null;
};

/** A reason to refuse a password being chosen (sign-up, reset), or null when it is worth sending. */
export const validateChosenPassword = (password: string): string | null => {
	if (!password) return "Enter a password.";
	if (password.length < MIN_PASSWORD_LENGTH) return PASSWORD_HINT;
	return null;
};

/** Sign-in only asks that a password was typed; whether it is the right one is the server's call. */
export const validateSignInPassword = (password: string): string | null =>
	password ? null : "Enter your password.";
