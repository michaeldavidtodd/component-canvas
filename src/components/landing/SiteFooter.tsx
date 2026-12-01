import { Link } from 'react-router-dom';

/** The marketing surface's footer: the landing page, the roadmap, and the privacy policy. */
export function SiteFooter({ signedIn }: { signedIn: boolean }) {
	return (
		<footer className="lp-footer">
			<span className="lp-brand">
				<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
				<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
			</span>
			<span className="lp-mono">
				Modeled on Figma's structure — no plugin, no sync
			</span>
			<nav className="lp-footer-links" aria-label="Footer">
				<Link className="lp-mono" to="/roadmap" data-textlink>Roadmap</Link>
				<Link className="lp-mono" to="/privacy" data-textlink>Privacy</Link>
				{signedIn ? (
					<Link className="lp-mono" to="/app" data-textlink>Open app</Link>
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
