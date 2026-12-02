import { Link } from 'react-router-dom';

/** The marketing surface's footer: the landing page, the roadmap, and the privacy policy. */
export function SiteFooter({ signedIn }: { signedIn: boolean }) {
	return (
		<footer className="lp-footer">
			<Link to="/">
				<span className="lp-brand">
					<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
					<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
				</span>
			</Link>
			<span className="lp-mono">
				Untangle your design system.
			</span>
			<nav className="lp-footer-links" aria-label="Footer">
				<Link className="lp-mono" to="/roadmap" data-textlink>Roadmap</Link>
				<Link className="lp-mono" to="/docs" data-textlink>Docs</Link>
				<Link className="lp-mono" to="/privacy" data-textlink>Privacy</Link>
				{signedIn ? (
					<Link className="lp-mono" to="/app" data-textlink>Start planning</Link>
				) : (
					<>
						<Link className="lp-mono" to="/auth" data-textlink>Sign in</Link>
						<Link className="lp-mono" to="/auth?mode=signup" data-textlink>Start free</Link>
					</>
				)}
			</nav>
		</footer>
	);
}
