import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { parseConfirmRequest } from "@/lib/authConfirm";
import { PASSWORD_HINT, validateAuthEmail, validateChosenPassword, validateSignInPassword } from "@/lib/authForm";
import { SiteFooter } from "@/components/landing/SiteFooter";
import "@/components/landing/landing.css";
import "@/components/landing/auth.css";

/* The gateway: the marketing surface's own world. The register here is what happens
   to their work before they commit — an account keeps it, guest mode does not — so
   the copy says so where they choose. Forms check before they send: an address that
   does not parse or a password under the floor never leaves the page. */

type Mode = "signin" | "signup" | "reset";

/** Per-field refusal messages, shown under the field they belong to. */
type FieldErrors = Partial<Record<"email" | "password", string>>;

/** An inline notice: the outcome in its own line, the reason or next step beneath. */
function FormNotice({ notice, kind }: { notice: { title: string; detail: string } | null; kind: "error" | "success" }) {
	if (!notice) return null;
	return (
		<div className="lp-auth-notice" data-kind={kind} role={kind === "error" ? "alert" : "status"}>
			<strong>{notice.title}</strong>
			<p>{notice.detail}</p>
		</div>
	);
}

/** The top bar every auth view shares: the brand mark on the left, the way back home on the right. */
function AuthTopBar() {
	return (
		<header className="lp-auth-top">
			<Link className="lp-brand" to="/" aria-label="Component Canvas home">
				<span className="lp-mark" aria-hidden="true">
					<i />
					<i />
					<i />
					<i />
				</span>
				<span className="lp-mono" style={{ color: "var(--lp-ink)" }}>
					Component Canvas
				</span>
			</Link>
			<Link className="lp-mono" to="/" data-textlink>
				← Back to home
			</Link>
		</header>
	);
}

const Auth = () => {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { user, isAnonymous, signIn, signUp, confirmEmail, resetPassword, updatePassword, switchToAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;

	// Marketing CTAs land here with ?mode=signup&email=... preselected.
	const [mode, setMode] = useState<Mode>(searchParams.get("mode") === "signup" ? "signup" : "signin");
	const prefillEmail = searchParams.get("email") ?? "";

	// A confirmation or reset link lands here with a `token_hash`. Verify it once:
	// a signup token confirms into the app, a recovery token opens the new-password
	// form instead. The ref keeps a re-render — or StrictMode's second effect pass —
	// from spending the same single-use token twice and reporting a false error.
	const confirmRequest = parseConfirmRequest(searchParams.toString());
	const verifyStarted = useRef(false);
	const [confirming, setConfirming] = useState(!!confirmRequest);
	const [confirmError, setConfirmError] = useState<string | null>(null);
	const [recovering, setRecovering] = useState(false);

	useEffect(() => {
		if (!confirmRequest || verifyStarted.current) return;
		verifyStarted.current = true;
		const isRecovery = confirmRequest.type === "recovery";
		confirmEmail(confirmRequest).then(({ error }) => {
			setConfirming(false);
			if (error) {
				setConfirmError(error.message);
				// Answer a dead reset link with the form that mints a fresh one.
				if (isRecovery) setMode("reset");
				return;
			}
			if (isRecovery) {
				setRecovering(true);
				return;
			}
			navigate("/app");
		});
	}, [confirmRequest, confirmEmail, navigate]);

	useEffect(() => {
		const prevTitle = document.title;
		document.title = "Component Canvas: Sign in";
		return () => {
			document.title = prevTitle;
		};
	}, []);

	useEffect(() => {
		const prevBg = document.body.style.backgroundColor;
		const prevScroll = document.documentElement.style.scrollbarColor;
		document.body.style.backgroundColor = "#05070f";
		document.documentElement.style.scrollbarColor = "#26304e #05070f";
		return () => {
			document.body.style.backgroundColor = prevBg;
			document.documentElement.style.scrollbarColor = prevScroll;
		};
	}, []);

	const [signInForm, setSignInForm] = useState({ email: prefillEmail, password: "" });
	const [signUpForm, setSignUpForm] = useState({ email: prefillEmail, password: "", username: "" });
	const [resetEmail, setResetEmail] = useState(prefillEmail);
	const [recoveryPassword, setRecoveryPassword] = useState("");

	const [loading, setLoading] = useState(false);
	const [errors, setErrors] = useState<FieldErrors>({});
	const [formError, setFormError] = useState<{ title: string; detail: string } | null>(null);
	const [formNotice, setFormNotice] = useState<{ title: string; detail: string } | null>(null);

	// Focus lands on the first field with a refusal after a failed submit.
	const fieldRefs = useRef<Record<string, HTMLInputElement | null>>({});
	const focusField = (id: string) => fieldRefs.current[id]?.focus();
	const clearFieldError = (field: "email" | "password") =>
		setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));

	const changeMode = (next: Mode) => {
		setErrors({});
		setFormError(null);
		setFormNotice(null);
		setMode(next);
	};

	const openReset = () => {
		// The address already typed carries over, so the link goes to the right inbox.
		setResetEmail(signInForm.email);
		changeMode("reset");
	};

	const handleSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		const emailProblem = validateAuthEmail(signInForm.email);
		const passwordProblem = validateSignInPassword(signInForm.password);
		if (emailProblem || passwordProblem) {
			setErrors({ email: emailProblem ?? undefined, password: passwordProblem ?? undefined });
			focusField(emailProblem ? "signin-email" : "signin-password");
			return;
		}
		setLoading(true);
		setFormError(null);
		setFormNotice(null);

		const { error } = await signIn(signInForm.email.trim(), signInForm.password);
		if (error) {
			setFormError({ title: "Couldn't sign in", detail: error.message });
			setLoading(false);
			return;
		}
		// Signed in: move into the app. A beat lets the auth state settle first.
		window.setTimeout(() => navigate("/app"), 500);
	};

	const handleSignUp = async (e: React.FormEvent) => {
		e.preventDefault();
		const emailProblem = validateAuthEmail(signUpForm.email);
		const passwordProblem = validateChosenPassword(signUpForm.password);
		if (emailProblem || passwordProblem) {
			setErrors({ email: emailProblem ?? undefined, password: passwordProblem ?? undefined });
			focusField(emailProblem ? "signup-email" : "signup-password");
			return;
		}
		setLoading(true);
		setFormError(null);
		setFormNotice(null);

		const { error } = await signUp(signUpForm.email.trim(), signUpForm.password, signUpForm.username);
		setLoading(false);
		if (error) {
			setFormError({ title: "Couldn't create your account", detail: error.message });
			return;
		}
		setFormNotice({ title: "Account created", detail: "Check your email to verify your account." });
	};

	const handleReset = async (e: React.FormEvent) => {
		e.preventDefault();
		const emailProblem = validateAuthEmail(resetEmail);
		if (emailProblem) {
			setErrors({ email: emailProblem });
			focusField("reset-email");
			return;
		}
		setLoading(true);
		setFormError(null);
		setFormNotice(null);

		const { error } = await resetPassword(resetEmail.trim());
		setLoading(false);
		if (error) {
			setFormError({ title: "Couldn't send the reset link", detail: error.message });
			return;
		}
		setFormNotice({ title: "Reset link sent", detail: "Check your email and follow the link to choose a new password." });
	};

	const handleUpdatePassword = async (e: React.FormEvent) => {
		e.preventDefault();
		const problem = validateChosenPassword(recoveryPassword);
		if (problem) {
			setErrors({ password: problem });
			focusField("recovery-password");
			return;
		}
		setLoading(true);
		setFormError(null);

		const { error } = await updatePassword(recoveryPassword);
		setLoading(false);
		if (error) {
			setFormError({ title: "Couldn't update your password", detail: error.message });
			return;
		}
		navigate("/app");
	};

	const handleGuest = () => {
		switchToAnonymous();
		navigate("/app");
	};

	if (confirming) {
		return (
			<div className="lp lp-auth dark">
				<AuthTopBar />
				<main className="lp-auth-main">
					<div className="lp-auth-confirm" role="status">
						<span className="lp-auth-spinner" aria-hidden="true" />
						<h1 className="lp-auth-confirm-title">{confirmRequest?.type === "recovery" ? "Verifying your reset link" : "Confirming your email"}</h1>
						<p className="lp-auth-confirm-body">Checking that link. This takes a moment.</p>
					</div>
				</main>
				<SiteFooter signedIn={signedIn} />
			</div>
		);
	}

	if (recovering) {
		return (
			<div className="lp lp-auth dark">
				<AuthTopBar />
				<main className="lp-auth-main">
					<div className="lp-auth-recover">
						<h1 className="lp-auth-recover-title">Choose a new password.</h1>
						<p className="lp-auth-recover-sub">This is the password you'll use to sign in from now on.</p>
						<div className="lp-auth-form">
							<form className="lp-auth-fields lp-auth-fields-flush" onSubmit={handleUpdatePassword} noValidate>
								<div>
									<label className="lp-auth-label" htmlFor="recovery-password">
										New password
									</label>
									<input
										id="recovery-password"
										className="lp-auth-input"
										type="password"
										value={recoveryPassword}
										onChange={(e) => {
											setRecoveryPassword(e.target.value);
											clearFieldError("password");
										}}
										autoComplete="new-password"
										required
										aria-invalid={!!errors.password}
										aria-describedby={errors.password ? "recovery-password-msg" : "recovery-password-hint"}
										ref={(el) => {
											fieldRefs.current["recovery-password"] = el;
										}}
									/>
									{errors.password ? (
										<p className="lp-auth-msg" id="recovery-password-msg">
											{errors.password}
										</p>
									) : (
										<p className="lp-auth-hint" id="recovery-password-hint">
											{PASSWORD_HINT}
										</p>
									)}
								</div>
								<FormNotice notice={formError} kind="error" />
								<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
									{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
									{loading ? "Updating…" : "Update password"}
								</button>
							</form>
						</div>
					</div>
				</main>
				<SiteFooter signedIn={signedIn} />
			</div>
		);
	}

	return (
		<div className="lp lp-auth dark">
			<AuthTopBar />

			<main className="lp-auth-main">
				<div className="lp-auth-grid">

					{/* Left side */}
					<div className="lp-auth-intro">
						<h1 className="lp-page-title lp-auth-statement">
							{mode === "signup" ? (
								<>
									Plan your next <span className="unt-accent">design system</span>.
								</>
							) : mode === "reset" ? (
								"Reset your password."
							) : (
								"Welcome back."
							)}
						</h1>
						<p className="lp-auth-sub">
							{mode === "signup"
								? "Sign-up is open and free."
								: mode === "reset"
									? "You'll get an email with a link to choose a new password."
									: "Sign in to open your projects."}
						</p>
					</div>

					{/* Right side */}
					<div>
						<div className="lp-auth-form">
							{confirmError && confirmRequest && (
								<div className="lp-auth-notice" data-kind="error" role="alert">
									{confirmRequest.type === "recovery" ? (
										<>
											<strong>That reset link didn't work</strong>
											<p>{confirmError} It may have expired or already been used. Request a new one below.</p>
										</>
									) : (
										<>
											<strong>That confirmation link didn't work</strong>
											<p>{confirmError} Sign in below if you already confirmed this address; otherwise sign up again with the same email to get a fresh link.</p>
										</>
									)}
								</div>
							)}

							{mode !== "reset" && (
								<div className="lp-auth-switch" role="group" aria-label="Choose how to continue">
									<button type="button" className="lp-auth-switch-btn" aria-pressed={mode === "signin"} onClick={() => changeMode("signin")}>
										Sign in
									</button>
									<button type="button" className="lp-auth-switch-btn" aria-pressed={mode === "signup"} onClick={() => changeMode("signup")}>
										Sign up
									</button>
								</div>
							)}
							{mode === "reset" && (
								<button type="button" className="lp-auth-backlink" onClick={() => changeMode("signin")}>
									← Back to sign in
								</button>
							)}

							{mode === "signin" ? (
								<form className="lp-auth-fields" onSubmit={handleSignIn} noValidate>
									<div>
										<label className="lp-auth-label" htmlFor="signin-email">
											Email
										</label>
										<input
											id="signin-email"
											className="lp-auth-input"
											type="email"
											placeholder="you@company.com"
											value={signInForm.email}
											onChange={(e) => {
												setSignInForm({ ...signInForm, email: e.target.value });
												clearFieldError("email");
											}}
											autoComplete="email"
											required
											aria-invalid={!!errors.email}
											aria-describedby={errors.email ? "signin-email-msg" : undefined}
											ref={(el) => {
												fieldRefs.current["signin-email"] = el;
											}}
										/>
										{errors.email && (
											<p className="lp-auth-msg" id="signin-email-msg">
												{errors.email}
											</p>
										)}
									</div>
									<div>
										<div className="lp-auth-label-row">
											<label className="lp-auth-label" htmlFor="signin-password">
												Password
											</label>
											<button type="button" className="lp-auth-link" onClick={openReset}>
												Forgot your password?
											</button>
										</div>
										<input
											id="signin-password"
											className="lp-auth-input"
											type="password"
											value={signInForm.password}
											onChange={(e) => {
												setSignInForm({ ...signInForm, password: e.target.value });
												clearFieldError("password");
											}}
											autoComplete="current-password"
											required
											aria-invalid={!!errors.password}
											aria-describedby={errors.password ? "signin-password-msg" : undefined}
											ref={(el) => {
												fieldRefs.current["signin-password"] = el;
											}}
										/>
										{errors.password && (
											<p className="lp-auth-msg" id="signin-password-msg">
												{errors.password}
											</p>
										)}
									</div>
									<FormNotice notice={formError} kind="error" />
									<FormNotice notice={formNotice} kind="success" />
									<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
										{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
										{loading ? "Signing in…" : "Sign in"}
									</button>
								</form>
							) : mode === "signup" ? (
								<form className="lp-auth-fields" onSubmit={handleSignUp} noValidate>
									<div>
										<label className="lp-auth-label" htmlFor="signup-username">
											Username <span className="lp-auth-optional">(optional)</span>
										</label>
										<input id="signup-username" className="lp-auth-input" type="text" value={signUpForm.username} onChange={(e) => setSignUpForm({ ...signUpForm, username: e.target.value })} autoComplete="username" />
									</div>
									<div>
										<label className="lp-auth-label" htmlFor="signup-email">
											Email
										</label>
										<input
											id="signup-email"
											className="lp-auth-input"
											type="email"
											placeholder="you@company.com"
											value={signUpForm.email}
											onChange={(e) => {
												setSignUpForm({ ...signUpForm, email: e.target.value });
												clearFieldError("email");
											}}
											autoComplete="email"
											required
											aria-invalid={!!errors.email}
											aria-describedby={errors.email ? "signup-email-msg" : undefined}
											ref={(el) => {
												fieldRefs.current["signup-email"] = el;
											}}
										/>
										{errors.email && (
											<p className="lp-auth-msg" id="signup-email-msg">
												{errors.email}
											</p>
										)}
									</div>
									<div>
										<label className="lp-auth-label" htmlFor="signup-password">
											Password
										</label>
										<input
											id="signup-password"
											className="lp-auth-input"
											type="password"
											value={signUpForm.password}
											onChange={(e) => {
												setSignUpForm({ ...signUpForm, password: e.target.value });
												clearFieldError("password");
											}}
											autoComplete="new-password"
											required
											aria-invalid={!!errors.password}
											aria-describedby={errors.password ? "signup-password-msg" : "signup-password-hint"}
											ref={(el) => {
												fieldRefs.current["signup-password"] = el;
											}}
										/>
										{errors.password ? (
											<p className="lp-auth-msg" id="signup-password-msg">
												{errors.password}
											</p>
										) : (
											<p className="lp-auth-hint" id="signup-password-hint">
												{PASSWORD_HINT}
											</p>
										)}
									</div>
									<FormNotice notice={formError} kind="error" />
									<FormNotice notice={formNotice} kind="success" />
									<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
										{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
										{loading ? "Creating account…" : "Create account"}
									</button>
								</form>
							) : (
								<form className="lp-auth-fields" onSubmit={handleReset} noValidate>
									<div>
										<label className="lp-auth-label" htmlFor="reset-email">
											Email
										</label>
										<input
											id="reset-email"
											className="lp-auth-input"
											type="email"
											placeholder="you@company.com"
											value={resetEmail}
											onChange={(e) => {
												setResetEmail(e.target.value);
												clearFieldError("email");
											}}
											autoComplete="email"
											required
											aria-invalid={!!errors.email}
											aria-describedby={errors.email ? "reset-email-msg" : undefined}
											ref={(el) => {
												fieldRefs.current["reset-email"] = el;
											}}
										/>
										{errors.email && (
											<p className="lp-auth-msg" id="reset-email-msg">
												{errors.email}
											</p>
										)}
									</div>
									<FormNotice notice={formError} kind="error" />
									<FormNotice notice={formNotice} kind="success" />
									<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
										{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
										{loading ? "Sending…" : "Send reset link"}
									</button>
								</form>
							)}
						</div>
						<div className="lp-auth-guest">
							<button type="button" className="lp-btn lp-auth-guest-btn" onClick={handleGuest}>
								Demo it first
							</button>
							<p className="lp-auth-guest-note">Try a live demo without an account.</p>
						</div>
					</div>
				</div>
			</main>

			<SiteFooter signedIn={signedIn} />
		</div>
	);
};

export default Auth;
