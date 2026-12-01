// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { AccountSettingsSection } from "./AccountSettingsSection";
import type { AccountSettingsProps } from "@/lib/account";

const signedIn = (overrides: Partial<AccountSettingsProps> = {}): AccountSettingsProps => ({
	account: { name: "Ada", email: "ada@example.com" },
	onUpdateName: vi.fn(async () => ({ error: null, notice: "Name updated." })),
	onUpdateEmail: vi.fn(async () => ({ error: null, notice: "Email updated." })),
	onUpdatePassword: vi.fn(async () => ({ error: null, notice: "Password updated." })),
	onDeleteAccount: vi.fn(async () => ({ error: null, notice: "Your account was deleted." })),
	onSignIn: vi.fn(),
	...overrides,
});

const submitWith = (label: string) => {
	const form = screen.getByRole("button", { name: label }).closest("form");
	if (!form) throw new Error(`No form around ${label}`);
	fireEvent.submit(form);
};

afterEach(cleanup);

describe("AccountSettingsSection", () => {
	it("starts from the saved name and email", () => {
		render(<AccountSettingsSection {...signedIn()} />);

		expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Ada");
		expect((screen.getByLabelText("Email") as HTMLInputElement).value).toBe("ada@example.com");
	});

	it("saves the edited name and reports what changed", async () => {
		const props = signedIn();
		render(<AccountSettingsSection {...props} />);

		fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Ada Lovelace" } });
		submitWith("Save");

		await waitFor(() => expect(props.onUpdateName).toHaveBeenCalledWith("Ada Lovelace"));
		expect(await screen.findByRole("status")).toHaveProperty("textContent", "Name updated.");
	});

	it("shows the server's refusal in place of a success message", async () => {
		const props = signedIn({ onUpdateEmail: vi.fn(async () => ({ error: "Email address is invalid", notice: null })) });
		render(<AccountSettingsSection {...props} />);

		fireEvent.change(screen.getByLabelText("Email"), { target: { value: "ada@example.org" } });
		submitWith("Update email");

		expect((await screen.findByRole("alert")).textContent).toContain("Email address is invalid");
	});

	it("hands both password fields to the update", async () => {
		const props = signedIn();
		render(<AccountSettingsSection {...props} />);

		fireEvent.change(screen.getByLabelText("New password"), { target: { value: "correct horse" } });
		fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: "correct horse" } });
		submitWith("Update password");

		await waitFor(() => expect(props.onUpdatePassword).toHaveBeenCalledWith("correct horse", "correct horse"));
	});

	it("deletes only once the account's own email is typed", async () => {
		const props = signedIn();
		render(<AccountSettingsSection {...props} />);

		fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
		const confirm = screen.getByLabelText("Type ada@example.com to confirm");
		const deleteButton = screen.getByRole("button", { name: "Delete permanently" }) as HTMLButtonElement;
		expect(deleteButton.disabled).toBe(true);

		fireEvent.change(confirm, { target: { value: "ada@example.org" } });
		expect(deleteButton.disabled).toBe(true);

		fireEvent.change(confirm, { target: { value: "ada@example.com" } });
		expect(deleteButton.disabled).toBe(false);

		fireEvent.click(deleteButton);
		await waitFor(() => expect(props.onDeleteAccount).toHaveBeenCalledTimes(1));
	});

	it("keeps the delete confirmation open when the server refuses", async () => {
		const props = signedIn({ onDeleteAccount: vi.fn(async () => ({ error: "permission denied for function", notice: null })) });
		render(<AccountSettingsSection {...props} />);

		fireEvent.click(screen.getByRole("button", { name: "Delete account" }));
		fireEvent.change(screen.getByLabelText("Type ada@example.com to confirm"), { target: { value: "ada@example.com" } });
		fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }));

		expect((await screen.findByRole("alert")).textContent).toContain("permission denied");
		expect(screen.getByLabelText("Type ada@example.com to confirm")).not.toBeNull();
	});

	it("asks a guest to sign in instead of showing fields", () => {
		const props = signedIn({ account: null });
		render(<AccountSettingsSection {...props} />);

		expect(screen.queryByLabelText("Name")).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: /Sign in or create an account/ }));
		expect(props.onSignIn).toHaveBeenCalledTimes(1);
	});
});
