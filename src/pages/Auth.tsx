import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { parseConfirmRequest } from "@/lib/authConfirm";
import { SiteFooter } from "@/components/landing/SiteFooter";
import "@/components/landing/landing.css";
import "@/components/landing/auth.css";

/* The gateway: the marketing surface's own world. The register here is what happens
   to their work before they commit — an account keeps it, guest mode does not — so
   the copy says so where they choose. */

type Mode = "signin" | "signup";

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

const Auth = () => {
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const { user, isAnonymous, signIn, signUp, confirmEmail, switchToAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;

	// A confirmation link lands here with a `token_hash`. Verify it once and move
	// into the app. The ref keeps a re-render — or StrictMode's second effect pass
	// — from spending the same single-use token twice and reporting a false error.
	const confirmRequest = parseConfirmRequest(searchParams.toString());
	const verifyStarted = useRef(false);
	const [confirming, setConfirming] = useState(!!confirmRequest);
	const [confirmError, setConfirmError] = useState<string | null>(null);

	useEffect(() => {
		if (!confirmRequest || verifyStarted.current) return;
		verifyStarted.current = true;
		confirmEmail(confirmRequest).then(({ error }) => {
			setConfirming(false);
			if (error) {
				setConfirmError(error.message);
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

	// Marketing CTAs land here with ?mode=signup&email=... preselected.
	const [mode, setMode] = useState<Mode>(searchParams.get("mode") === "signup" ? "signup" : "signin");
	const prefillEmail = searchParams.get("email") ?? "";

	const [signInForm, setSignInForm] = useState({ email: prefillEmail, password: "" });
	const [signUpForm, setSignUpForm] = useState({ email: prefillEmail, password: "", username: "" });

	const [loading, setLoading] = useState(false);
	const [formError, setFormError] = useState<{ title: string; detail: string } | null>(null);
	const [formNotice, setFormNotice] = useState<{ title: string; detail: string } | null>(null);

	const handleSignIn = async (e: React.FormEvent) => {
		e.preventDefault();
		setLoading(true);
		setFormError(null);
		setFormNotice(null);

		const { error } = await signIn(signInForm.email, signInForm.password);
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
		setLoading(true);
		setFormError(null);
		setFormNotice(null);

		const { error } = await signUp(signUpForm.email, signUpForm.password, signUpForm.username);
		setLoading(false);
		if (error) {
			setFormError({ title: "Couldn't create your account", detail: error.message });
			return;
		}
		setFormNotice({ title: "Account created", detail: "Check your email to verify your account." });
	};

	const handleGuest = () => {
		switchToAnonymous();
		navigate("/app");
	};

	if (confirming) {
		return (
			<div className="lp lp-auth dark">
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
				<main className="lp-auth-main">
					<div className="lp-auth-confirm" role="status">
						<span className="lp-auth-spinner" aria-hidden="true" />
						<h1 className="lp-auth-confirm-title">Confirming your email</h1>
						<p className="lp-auth-confirm-body">Checking that link. This takes a moment.</p>
					</div>
				</main>
				<SiteFooter signedIn={signedIn} />
			</div>
		);
	}

	return (
		<div className="lp lp-auth dark">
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

			<main className="lp-auth-main">
				<div className="lp-auth-grid">

					{/* Left side */}
					<div className="lp-auth-intro">
						<h1 className="lp-page-title lp-auth-statement">
							{mode === "signup" ? (
								<>
									Plan your next <span className="unt-accent">design system</span>.
								</>
							) : (
								"Welcome back."
							)}
						</h1>
						<p className="lp-auth-sub">{mode === "signup" ? "Sign-up is open and free." : "Sign in to open your projects."}</p>
					</div>

					{/* Right side */}
					<div>
						<div className="lp-auth-form">
							{confirmError && confirmRequest && (
								<div className="lp-auth-notice" data-kind="error" role="alert">
									<strong>That confirmation link didn't work</strong>
									<p>{confirmError} Sign in below if you already confirmed this address; otherwise sign up again with the same email to get a fresh link.</p>
								</div>
							)}

							<div className="lp-auth-switch" role="group" aria-label="Choose how to continue">
								<button type="button" className="lp-auth-switch-btn" aria-pressed={mode === "signin"} onClick={() => setMode("signin")}>
									Sign in
								</button>
								<button type="button" className="lp-auth-switch-btn" aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>
									Sign up
								</button>
							</div>

							{mode === "signin" ? (
								<form className="lp-auth-fields" onSubmit={handleSignIn}>
									<div>
										<label className="lp-auth-label" htmlFor="signin-email">
											Email
										</label>
										<input id="signin-email" className="lp-auth-input" type="email" placeholder="you@company.com" value={signInForm.email} onChange={(e) => setSignInForm({ ...signInForm, email: e.target.value })} autoComplete="email" required />
									</div>
									<div>
										<label className="lp-auth-label" htmlFor="signin-password">
											Password
										</label>
										<input id="signin-password" className="lp-auth-input" type="password" value={signInForm.password} onChange={(e) => setSignInForm({ ...signInForm, password: e.target.value })} autoComplete="current-password" required />
									</div>
									<FormNotice notice={formError} kind="error" />
									<FormNotice notice={formNotice} kind="success" />
									<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
										{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
										{loading ? "Signing in…" : "Sign in"}
									</button>
								</form>
							) : (
								<form className="lp-auth-fields" onSubmit={handleSignUp}>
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
										<input id="signup-email" className="lp-auth-input" type="email" placeholder="you@company.com" value={signUpForm.email} onChange={(e) => setSignUpForm({ ...signUpForm, email: e.target.value })} autoComplete="email" required />
									</div>
									<div>
										<label className="lp-auth-label" htmlFor="signup-password">
											Password
										</label>
										<input id="signup-password" className="lp-auth-input" type="password" value={signUpForm.password} onChange={(e) => setSignUpForm({ ...signUpForm, password: e.target.value })} autoComplete="new-password" required />
									</div>
									<FormNotice notice={formError} kind="error" />
									<FormNotice notice={formNotice} kind="success" />
									<button type="submit" className="lp-btn lp-btn-fill lp-auth-submit" disabled={loading}>
										{loading && <span className="lp-auth-btn-spinner" aria-hidden="true" />}
										{loading ? "Creating account…" : "Create account"}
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
