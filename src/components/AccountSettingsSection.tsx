import { useState, type FormEvent } from "react";
import { UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_NAME_LENGTH, MIN_PASSWORD_LENGTH, isDeletionConfirmed, type AccountActionResult, type AccountSettingsProps } from "@/lib/account";

/**
 * A form's busy flag and whatever its last attempt said. Every account form is
 * one request with one outcome, so they all share this.
 */
const useAccountForm = (submit: () => Promise<AccountActionResult>) => {
	const [busy, setBusy] = useState(false);
	const [result, setResult] = useState<AccountActionResult | null>(null);

	const run = async () => {
		setBusy(true);
		try {
			setResult(await submit());
		} finally {
			setBusy(false);
		}
	};

	return { busy, result, run };
};

const Feedback = ({ result }: { result: AccountActionResult | null }) => {
	if (!result) return null;
	if (result.error) {
		return (
			<p role="alert" className="mt-2 text-xs text-destructive-ink">
				{result.error}
			</p>
		);
	}
	if (!result.notice) return null;
	return (
		<p role="status" className="mt-2 text-xs text-muted-foreground">
			{result.notice}
		</p>
	);
};

/** A form group with the same rhythm as the other settings rows. */
const AccountRow = ({ title, description, children, result }: { title: string; description: string; children: React.ReactNode; result: AccountActionResult | null }) => (
	<div className="py-4">
		<p className="text-sm font-medium text-foreground">{title}</p>
		<p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
		<div className="mt-3">{children}</div>
		<Feedback result={result} />
	</div>
);

/**
 * The Account section of Settings: name, email, password, and deleting the
 * account.
 *
 * Presentational by design — the four actions arrive as props from
 * `useAccountSettings`, which keeps the Supabase client out of this file (and
 * out of the server-rendered tests that import it).
 */
export const AccountSettingsSection = ({ account, onUpdateName, onUpdateEmail, onUpdatePassword, onDeleteAccount, onSignIn }: AccountSettingsProps) => {
	const [name, setName] = useState(account?.name ?? "");
	const [email, setEmail] = useState(account?.email ?? "");
	const [password, setPassword] = useState("");
	const [confirmation, setConfirmation] = useState("");
	const [confirmingDelete, setConfirmingDelete] = useState(false);
	const [typedEmail, setTypedEmail] = useState("");

	const nameForm = useAccountForm(() => onUpdateName(name));
	const emailForm = useAccountForm(() => onUpdateEmail(email));
	const passwordForm = useAccountForm(() => onUpdatePassword(password, confirmation));
	const deleteForm = useAccountForm(onDeleteAccount);

	if (!account) {
		return (
			<div className="flex flex-col items-start gap-4">
				<p className="text-sm text-muted-foreground">You're browsing as a guest, so there is no account to manage yet. Sign in or create one to save your projects, then set a name, change your details, or delete the account.</p>
				<Button variant="outline" size="sm" onClick={onSignIn}>
					<UserRound className="size-4" />
					Sign in or create an account
				</Button>
			</div>
		);
	}

	const submit = (event: FormEvent, run: () => Promise<void>) => {
		event.preventDefault();
		void run();
	};

	return (
		<div className="flex flex-col">
			<div className="divide-y divide-border">
				<AccountRow title="Name" description="Shown with your projects in the dock. Leave it empty to go by your email address." result={nameForm.result}>
					<form noValidate onSubmit={(event) => submit(event, nameForm.run)} className="flex items-start gap-2">
						<Label htmlFor="account-name" className="sr-only">
							Name
						</Label>
						<Input id="account-name" value={name} maxLength={MAX_NAME_LENGTH} autoComplete="name" placeholder="Your name" onChange={(event) => setName(event.target.value)} />
						<Button type="submit" variant="outline" size="sm" disabled={nameForm.busy}>
							{nameForm.busy ? "Saving…" : "Save"}
						</Button>
					</form>
				</AccountRow>

				<AccountRow title="Email" description="Where confirmation links and sign-in codes go. A new address takes over once you open the confirmation link." result={emailForm.result}>
					<form noValidate onSubmit={(event) => submit(event, emailForm.run)} className="flex items-start gap-2">
						<Label htmlFor="account-email" className="sr-only">
							Email
						</Label>
						<Input id="account-email" type="email" value={email} autoComplete="email" placeholder="your@email.com" onChange={(event) => setEmail(event.target.value)} />
						<Button type="submit" variant="outline" size="sm" disabled={emailForm.busy}>
							{emailForm.busy ? "Sending…" : "Update email"}
						</Button>
					</form>
				</AccountRow>

				<AccountRow title="Password" description={`At least ${MIN_PASSWORD_LENGTH} characters. You stay signed in on this device.`} result={passwordForm.result}>
					<form noValidate onSubmit={(event) => submit(event, passwordForm.run)} className="flex flex-col gap-2">
						<div className="flex flex-col gap-2 sm:flex-row">
							<Label htmlFor="account-password" className="sr-only">
								New password
							</Label>
							<Input id="account-password" type="password" value={password} autoComplete="new-password" placeholder="New password" onChange={(event) => setPassword(event.target.value)} />
							<Label htmlFor="account-password-confirm" className="sr-only">
								Confirm new password
							</Label>
							<Input id="account-password-confirm" type="password" value={confirmation} autoComplete="new-password" placeholder="Repeat it" onChange={(event) => setConfirmation(event.target.value)} />
						</div>
						<div>
							<Button type="submit" variant="outline" size="sm" disabled={passwordForm.busy}>
								{passwordForm.busy ? "Updating…" : "Update password"}
							</Button>
						</div>
					</form>
				</AccountRow>
			</div>

			{/* Deletion is irreversible and takes every project with it, so it sits
			    inside its own bordered block, behind typing the account's email. */}
			<div className="mt-6 rounded-xl bg-destructive/10 border border-destructive/40 p-4">
				<p className="text-sm font-medium text-foreground">Delete this account</p>
				<p className="mt-0.5 text-xs text-muted-foreground">This removes your account, your projects, and every saved version of them. It cannot be undone.</p>

				{confirmingDelete ? (
					<div className="mt-3 flex flex-col gap-2">
						<Label htmlFor="account-delete-confirm" className="text-xs text-muted-foreground">
							Type {account.email} to confirm
						</Label>
						<Input id="account-delete-confirm" type="email" value={typedEmail} autoComplete="off" placeholder={account.email} onChange={(event) => setTypedEmail(event.target.value)} />
						<div className="flex justify-between gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => {
									setConfirmingDelete(false);
									setTypedEmail("");
								}}
							>
								Cancel
							</Button>
							<Button type="button" variant="destructive" size="sm" disabled={!isDeletionConfirmed(typedEmail, account.email) || deleteForm.busy} onClick={() => void deleteForm.run()}>
								{deleteForm.busy ? "Deleting…" : "Delete permanently"}
							</Button>
						</div>
					</div>
				) : (
					<Button type="button" variant="destructive_secondary" size="sm" className="mt-3" onClick={() => setConfirmingDelete(true)}>
						Delete account
					</Button>
				)}

				<Feedback result={deleteForm.result} />
			</div>
		</div>
	);
};
