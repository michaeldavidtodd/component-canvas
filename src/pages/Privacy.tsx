import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { SiteFooter } from '@/components/landing/SiteFooter';
import '@/components/landing/landing.css';
import '@/components/landing/privacy.css';

/**
 * The privacy policy. A long-form document sharing the marketing surface's dark
 * ground so it reads as part of the same site, not a bolted-on legal page.
 * Content is kept honest to what the app actually does — see README.md,
 * PRODUCT.md and supabase/ for the behaviour it describes.
 */

const UPDATED = 'November 30, 2026';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<section className="lp-legal-section" aria-labelledby={`lp-legal-${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>
			<h2 className="lp-legal-h2" id={`lp-legal-${title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}`}>{title}</h2>
			{children}
		</section>
	);
}

export default function Privacy() {
	const { user, isAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;

	useEffect(() => {
		const prevTitle = document.title;
		document.title = 'Component Canvas: Privacy Policy';
		return () => { document.title = prevTitle; };
	}, []);

	return (
		<div className="lp-legal dark">
			<header className="lp-legal-top">
				<span className="lp-brand">
					<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
					<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
				</span>
				<Link className="lp-mono" to="/" data-textlink>← Back to home</Link>
			</header>

			<main className="lp-legal-doc">
				<span className="lp-legal-kicker">Legal</span>
				<h1 className="lp-legal-title">Privacy Policy</h1>
				<p className="lp-legal-updated">Last updated {UPDATED}</p>

				<p className="lp-legal-lede">
					Component Canvas is a planning tool for design-system architecture. It is <strong>free</strong>, has{' '}
					<strong>no ads</strong>, and does <strong>not sell your data</strong> to anyone. This page describes
					what the app collects, why, who it is shared with, and what you can do about it.
				</p>

				<Section title="What the app collects">
					<h3 className="lp-legal-h3">Account information (only if you sign up)</h3>
					<p className="lp-legal-p">
						When you create an account, Component Canvas stores your <strong>email address</strong>, an optional <strong>username</strong>,
						and your <strong>theme preference</strong> (light, dark, or system). Your password is handled by the
						authentication provider and is never stored in plaintext. Guest use collects none of this.
					</p>

					<h3 className="lp-legal-h3">Project content (only if you sign up)</h3>
					<p className="lp-legal-p">
						A signed-in account saves your <strong>projects</strong>: their name, description, and the diagram itself
						(components, variants, tokens, instances, and the connections between them), plus a <strong>version history</strong> of each project.
						This is what lets you come back and continue. Guests keep none of it.
					</p>

					<h3 className="lp-legal-h3">Advisor usage (only if you use the AI advisor)</h3>
					<p className="lp-legal-p">
						Asking the AI advisor records one small entry per question (your account, the model used, token counts, and the date) so a shared
						allowance can be enforced and no single account can exhaust it for everyone. This is server-side and is not shown to other users.
					</p>

					<h3 className="lp-legal-h3">What the AI advisor sends</h3>
					<p className="lp-legal-p">
						The advisor requires an account. When you ask it a question, a <strong>whitelisted projection</strong> of your document leaves your browser (
						node ids, types, labels, descriptions, token values, and the connections between them), along with the deterministic audit findings and your
						conversation so far. Layout, selection, and anything presentational are deliberately left behind. Before anything is sent, the app shows
						you how many nodes, connections, and bytes are going out, and you confirm.
					</p>

					<h3 className="lp-legal-h3">Stored in your browser (never sent)</h3>
					<ul className="lp-legal-list">
						<li>Your session token and authentication state.</li>
						<li>Your theme preference and the active project for your account.</li>
						<li>Interface preferences such as column widths, onboarding and advisor-disclosure flags.</li>
					</ul>
				</Section>

				<Section title="Guest mode">
					<p className="lp-legal-p">
						You can use Component Canvas without an account. Guest work lives only in your browser tab. It is{' '}
						<strong>not saved</strong> to a server, <strong>not shared</strong>, and not sent to the AI advisor (which requires a signed-in
						account). Closing the tab discards it.
					</p>
				</Section>

				<Section title="Who it goes to">
					<h3 className="lp-legal-h3">Supabase</h3>
					<p className="lp-legal-p">
						Authentication and project storage run on <strong>Supabase</strong>. It processes your email, profile, projects, version history, and advisor
						usage on the app's behalf. Row-level security scopes every project to its owner unless you choose to share it.
					</p>

					<h3 className="lp-legal-h3">OpenRouter (the AI advisor only)</h3>
					<p className="lp-legal-p">
						When you use the advisor, the whitelisted document projection, audit findings, and conversation described above are forwarded by the app's
						server to <strong>OpenRouter</strong>, which serves the free models the advisor runs on.{' '}
						<strong>Free variants may log or train on prompts; there is no zero-retention guarantee on this path.</strong> Layout and presentational
						detail never leave your browser.
					</p>

					<h3 className="lp-legal-h3">Hosting and fonts</h3>
					<p className="lp-legal-p">
						The app is served as a static bundle from a hosting provider. Fonts are self-hosted, with no font CDN, and there is{' '}
						<strong>no analytics, advertising, or third-party tracking</strong> anywhere in the product.
					</p>
				</Section>

				<Section title="Sharing">
					<p className="lp-legal-p">
						A project you mark public gets a <strong>read-only share link</strong>. Anyone who has that link can view the project (its name, description,
						and its saved versions, including the diagram) without an account. You can turn sharing off at any time, which stops the link immediately.
						A share link does not expose your email or username, and it does not expose your other projects.
					</p>
				</Section>

				<Section title="Retention and deletion">
					<p className="lp-legal-p">
						Projects you save stay until you delete them, in-app and per project, or until you delete your account. Guest work is
						discarded when the tab closes. Advisor usage entries are small and are kept to enforce the per-account daily allowance.
					</p>
				</Section>

				<Section title="Security">
					<p className="lp-legal-p">
						Traffic is encrypted in transit. Projects are scoped to their owner by row-level security, and the advisor proxy asks GoTrue who the caller
						is before it spends anything: a signed-out request is refused before it reaches the model provider.
					</p>
				</Section>

				<Section title="Children">
					<p className="lp-legal-p">
						Component Canvas is not directed at anyone under 13, and it does not knowingly collect data from children. If you believe a child has used
						the product, raise it through the contact channels below and the account will be removed.
					</p>
				</Section>

				<Section title="Changes to this policy">
					<p className="lp-legal-p">
						This policy is updated as the product changes. The “Last updated” date above moves with each change; material changes will be reflected here
						rather than only in a release note.
					</p>
				</Section>

				<Section title="Contact">
					<p className="lp-legal-p">
						Questions or requests, including account or data deletion, can be raised in the project’s{' '}
						<a href="https://github.com/michaeldavidtodd/fig-node-planner" target="_blank" rel="noreferrer noopener">GitHub repository</a> or by email at <a href="mailto:hello@componentcanvas.io" target="_blank" rel="noreferrer noopener">hello@componentcanvas.io</a>.
						{/*The production app is{' '} <a href="https://componentcanvas.io" target="_blank" rel="noreferrer noopener">componentcanvas.io</a>.*/}
					</p>
				</Section>
			</main>

			<SiteFooter signedIn={signedIn} />
		</div>
	);
}
