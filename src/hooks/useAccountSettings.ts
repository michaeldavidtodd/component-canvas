import type { User } from "@supabase/supabase-js";

import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import {
	deleteFailureMessage,
	normalizeAccountName,
	pendingEmailNotice,
	validateAccountName,
	validateEmailChange,
	validatePasswordChange,
	type AccountActionResult,
	type AccountSettingsProps,
} from "@/lib/account";
import { activeProjectKey } from "@/lib/activeProject";

/**
 * The display name the account carries, or "" when it has none.
 *
 * The name lives in the user's metadata rather than in `public.profiles`: the
 * auth listener hands back the updated user as soon as it is saved, so the
 * dock and this section read one value with no extra query. Sign-up writes the
 * same field, and the database mirrors it into `profiles` (see
 * `supabase/migrations/*_delete_own_account.sql`).
 */
const metadataName = (user: User): string => {
	const value = (user.user_metadata as Record<string, unknown> | null | undefined)?.username;
	return typeof value === "string" ? value : "";
};

interface AccountSettingsOptions {
	/** Navigate to the sign-in page from the guest state. */
	onSignIn: () => void;
	/** Called after the account is gone, so the app can leave the workspace. */
	onDeleted: () => void;
}

/**
 * Account changes for the Settings dialog: reads the signed-in identity and
 * exposes one action per editable field.
 *
 * Every action resolves to what to tell the user instead of throwing: a form
 * that shows the server's own message is more useful than a generic failure.
 */
export const useAccountSettings = ({ onSignIn, onDeleted }: AccountSettingsOptions): AccountSettingsProps => {
	const { user, isAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;

	const updateName = async (name: string): Promise<AccountActionResult> => {
		const problem = validateAccountName(name);
		if (problem) return { error: problem, notice: null };

		const value = normalizeAccountName(name);
		// An empty name is a valid choice — it means "no name set" — so it is
		// stored as a missing value rather than an empty string.
		const { error } = await supabase.auth.updateUser({ data: { username: value || null } });
		if (error) return { error: error.message, notice: null };

		return { error: null, notice: value ? "Name updated." : "Name cleared." };
	};

	const updateEmail = async (email: string): Promise<AccountActionResult> => {
		const problem = validateEmailChange(email, user?.email ?? "");
		if (problem) return { error: problem, notice: null };

		const { data, error } = await supabase.auth.updateUser({ email: email.trim() });
		if (error) return { error: error.message, notice: null };

		// With confirmation turned on, GoTrue parks the new address in `new_email`
		// and keeps the old one signing in until the link is opened.
		const pending = data.user?.new_email;
		return pending ? { error: null, notice: pendingEmailNotice(pending) } : { error: null, notice: "Email updated." };
	};

	const updatePassword = async (password: string, confirmation: string): Promise<AccountActionResult> => {
		const problem = validatePasswordChange(password, confirmation);
		if (problem) return { error: problem, notice: null };

		const { error } = await supabase.auth.updateUser({ password });
		if (error) return { error: error.message, notice: null };

		return { error: null, notice: "Password updated." };
	};

	const deleteAccount = async (): Promise<AccountActionResult> => {
		// A privileged delete cannot run in the browser: the service key must never
		// ship in the bundle. `delete_own_account` is a security-definer function
		// that reads the caller from the JWT and removes that account's projects
		// and user row.
		const { error } = await supabase.rpc("delete_own_account");
		if (error) return { error: deleteFailureMessage(error), notice: null };

		// The account is gone, so nothing on this device should still point at it —
		// including the project the dock would reopen on the next sign-in.
		if (user) localStorage.removeItem(activeProjectKey(user.id));

		// The user row is gone, so the server would reject a global sign-out. Drop
		// the local session instead; the auth listener turns that into SIGNED_OUT.
		await supabase.auth.signOut({ scope: "local" });
		onDeleted();
		return { error: null, notice: "Your account was deleted." };
	};

	return {
		account: signedIn ? { name: metadataName(user), email: user.email ?? "" } : null,
		onUpdateName: updateName,
		onUpdateEmail: updateEmail,
		onUpdatePassword: updatePassword,
		onDeleteAccount: deleteAccount,
		onSignIn,
	};
};
