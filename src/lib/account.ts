/**
 * Account form rules and the copy that goes with them.
 *
 * Pure on purpose: the Settings section, the hook that talks to Supabase, and
 * their tests all read the same rules from here, and none of them pull the
 * Supabase client into a server-rendered test.
 */

/** Supabase's default minimum; GoTrue rejects anything shorter. */
export const MIN_PASSWORD_LENGTH = 6;

/** Long enough for a full name, short enough to stay one line in the dock. */
export const MAX_NAME_LENGTH = 60;

/** What a save attempt produced: what to show instead of success, or what changed. */
export interface AccountActionResult {
	error: string | null;
	notice: string | null;
}

/** The signed-in identity the Settings section edits. */
export interface AccountIdentity {
	name: string;
	email: string;
}

/**
 * Everything the Account section needs, gathered by `useAccountSettings` so the
 * dialog stays presentational.
 */
export interface AccountSettingsProps {
	/** The signed-in account, or null while browsing as a guest. */
	account: AccountIdentity | null;
	onUpdateName: (name: string) => Promise<AccountActionResult>;
	onUpdateEmail: (email: string) => Promise<AccountActionResult>;
	onUpdatePassword: (password: string, confirmation: string) => Promise<AccountActionResult>;
	onDeleteAccount: () => Promise<AccountActionResult>;
	/** Send a guest to the sign-in page. */
	onSignIn: () => void;
}

/** The name as the account stores it: trimmed, and empty when it is unset. */
export const normalizeAccountName = (name: string): string => name.trim();

/** A reason to refuse the name, or null when it can be saved. */
export const validateAccountName = (name: string): string | null =>
	normalizeAccountName(name).length > MAX_NAME_LENGTH ? `A name can be at most ${MAX_NAME_LENGTH} characters.` : null;

/**
 * A reason to refuse a new email address, or null when it is worth sending.
 *
 * The shape check is deliberately loose — the browser's `type="email"` already
 * does the real work — but it catches the pasted value with a space inside it
 * that the browser accepts.
 */
export const validateEmailChange = (email: string, currentEmail: string): string | null => {
	const trimmed = email.trim();
	if (!trimmed) return "Enter the email address you want to use.";
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return "That doesn't look like an email address.";
	if (trimmed.toLowerCase() === currentEmail.trim().toLowerCase()) return "That is already your email address.";
	return null;
};

/** A reason to refuse the new password, or null when it can be saved. */
export const validatePasswordChange = (password: string, confirmation: string): string | null => {
	if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`;
	if (password !== confirmation) return "The two passwords don't match.";
	return null;
};

/** True when the typed address is the account's own — the bar for deleting it. */
export const isDeletionConfirmed = (typed: string, email: string): boolean => {
	const expected = email.trim().toLowerCase();
	return expected.length > 0 && typed.trim().toLowerCase() === expected;
};

/**
 * What to tell someone whose email change is waiting on a confirmation link.
 * GoTrue holds the new address in `new_email` until the link is opened, so the
 * old address keeps signing in until then.
 */
export const pendingEmailNotice = (email: string): string =>
	`We sent a confirmation link to ${email}. Your sign-in email changes once you open it.`;

/** What to tell someone whose delete call failed. */
export const deleteFailureMessage = (error: { code?: string; message: string }): string =>
	error.code === "PGRST202"
		? "Deleting an account isn't switched on for this server yet. The delete_own_account function is missing — apply the database migrations."
		: error.message;
