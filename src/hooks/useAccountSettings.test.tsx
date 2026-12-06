// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";

import { AuthContext } from "@/hooks/useAuth";
import { activeProjectKey } from "@/lib/activeProject";
import { useAccountSettings } from "./useAccountSettings";

/**
 * The account actions, checked against the calls they make.
 *
 * These assert the shape of each request — which GoTrue field carries the name,
 * which RPC removes the account — because the app has no other record of those
 * choices, and the surrounding rules (validation, copy) are unit-tested in
 * `@/lib/account`.
 */

const fake = vi.hoisted(() => ({
	updateUser: vi.fn(),
	signOut: vi.fn(),
	rpc: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
	supabase: {
		auth: { updateUser: fake.updateUser, signOut: fake.signOut },
		rpc: fake.rpc,
	},
}));

interface FakeUser {
	id: string;
	email: string;
	user_metadata?: Record<string, unknown>;
}

const wrapperFor = (user: FakeUser | null, isAnonymous = false) =>
	function Wrapper({ children }: { children: ReactNode }) {
		return (
			<AuthContext.Provider
				value={{
					user: user as never,
					session: null,
					isAnonymous,
					loading: false,
					signUp: async () => ({ error: null }),
					signIn: async () => ({ error: null }),
					confirmEmail: async () => ({ error: null }),
					resetPassword: async () => ({ error: null }),
					updatePassword: async () => ({ error: null }),
					signOut: async () => {},
					switchToAnonymous: () => {},
				}}
			>
				{children}
			</AuthContext.Provider>
		);
	};

const ada: FakeUser = { id: "user-1", email: "ada@example.com", user_metadata: { username: "Ada" } };

const renderAccount = (user: FakeUser | null, isAnonymous = false) => {
	const onSignIn = vi.fn();
	const onDeleted = vi.fn();
	const { result } = renderHook(() => useAccountSettings({ onSignIn, onDeleted }), { wrapper: wrapperFor(user, isAnonymous) });
	return { account: result, onSignIn, onDeleted };
};

beforeEach(() => {
	vi.clearAllMocks();
	localStorage.clear();
	fake.updateUser.mockResolvedValue({ data: { user: null }, error: null });
	fake.signOut.mockResolvedValue({ error: null });
	fake.rpc.mockResolvedValue({ data: null, error: null });
});

describe("useAccountSettings", () => {
	it("reads the saved name from the account's metadata", () => {
		const { account } = renderAccount(ada);

		expect(account.current.account).toEqual({ name: "Ada", email: "ada@example.com" });
	});

	it("has nothing to edit for a guest", () => {
		expect(renderAccount(null, true).account.current.account).toBeNull();
		expect(renderAccount(ada, true).account.current.account).toBeNull();
	});

	it("saves the trimmed name into the account's metadata", async () => {
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdateName("  Ada Lovelace  ");

		expect(fake.updateUser).toHaveBeenCalledWith({ data: { username: "Ada Lovelace" } });
		expect(result).toEqual({ error: null, notice: "Name updated." });
	});

	it("clears the name when the field is emptied", async () => {
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdateName("   ");

		expect(fake.updateUser).toHaveBeenCalledWith({ data: { username: null } });
		expect(result).toEqual({ error: null, notice: "Name cleared." });
	});

	it("refuses a name the field cannot hold, without asking the server", async () => {
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdateName("a".repeat(61));

		expect(fake.updateUser).not.toHaveBeenCalled();
		expect(result.error).toContain("at most");
	});

	it("sends the new email and names the address the link went to", async () => {
		fake.updateUser.mockResolvedValue({
			data: { user: { email: "ada@example.com", new_email: "ada.lovelace@example.com" } },
			error: null,
		});
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdateEmail("ada.lovelace@example.com");

		expect(fake.updateUser).toHaveBeenCalledWith({ email: "ada.lovelace@example.com" });
		expect(result.notice).toContain("ada.lovelace@example.com");
	});

	it("refuses to re-send the address the account already uses", async () => {
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdateEmail("ADA@example.com");

		expect(fake.updateUser).not.toHaveBeenCalled();
		expect(result.error).toContain("already your email");
	});

	it("refuses a password typed differently twice", async () => {
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdatePassword("correct horse", "correct hors");

		expect(fake.updateUser).not.toHaveBeenCalled();
		expect(result.error).toBe("The two passwords don't match.");
	});

	it("reports the server's own reason for refusing a password", async () => {
		fake.updateUser.mockResolvedValue({ data: { user: null }, error: { message: "New password should be different from the old password." } });
		const { account } = renderAccount(ada);

		const result = await account.current.onUpdatePassword("correct horse", "correct horse");

		expect(fake.updateUser).toHaveBeenCalledWith({ password: "correct horse" });
		expect(result).toEqual({ error: "New password should be different from the old password.", notice: null });
	});

	it("deletes the account, drops the local session, and hands the app back", async () => {
		localStorage.setItem(activeProjectKey("user-1"), "project-9");
		const { account, onDeleted } = renderAccount(ada);

		const result = await account.current.onDeleteAccount();

		expect(fake.rpc).toHaveBeenCalledWith("delete_own_account");
		// A global sign-out would fail: the user row it looks up is gone.
		expect(fake.signOut).toHaveBeenCalledWith({ scope: "local" });
		// The device stops pointing at a project that no longer exists.
		expect(localStorage.getItem(activeProjectKey("user-1"))).toBeNull();
		expect(onDeleted).toHaveBeenCalledTimes(1);
		expect(result.error).toBeNull();
	});

	it("stays in the workspace when the delete fails", async () => {
		localStorage.setItem(activeProjectKey("user-1"), "project-9");
		fake.rpc.mockResolvedValue({ data: null, error: { code: "PGRST202", message: "Could not find the function" } });
		const { account, onDeleted } = renderAccount(ada);

		const result = await account.current.onDeleteAccount();

		expect(result.error).toContain("migrations");
		expect(fake.signOut).not.toHaveBeenCalled();
		expect(localStorage.getItem(activeProjectKey("user-1"))).toBe("project-9");
		expect(onDeleted).not.toHaveBeenCalled();
	});
});
