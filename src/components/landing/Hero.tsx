import { Link, useNavigate } from 'react-router-dom';

import { HeroCanvas } from './HeroCanvas';
import { Button } from '../ui/button';

/* The first viewport is the app's canvas rather than a picture of it: the same
   React Flow surface, the same node cards and edges, and the plan a new file
   opens with — carrying the right side of the screen while the copy keeps the
   left. The hero adds no chrome and no interaction, so what a visitor sees is
   exactly what the product draws. */

export function Hero({ signedIn, loading, onGuest }: { signedIn: boolean; loading: boolean; onGuest: () => void }) {
	const navigate = useNavigate();
	return (
		<section className="lp-hero" aria-label="Component Canvas — introduction">
			<div className="lp-hero-content">
				<header className="lp-top">
					<span className="lp-brand">
						<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
						<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
					</span>
					{signedIn
						? <Link className="lp-mono" to="/app">Open app →</Link>
						: <Link className="lp-mono" to="/auth">Sign in</Link>}
				</header>
				<div className="lp-hero-copy">
					<h1 className="lp-h1 lp-page-title">Your whole component system, on one map.</h1>
					<p className="lp-sub">Scaffold a new design system from scratch or audit existing tokens with CSS import. Get help and fix issues with the AI advisor.</p>
				</div>
				<div className="lp-hero-note lp-mono">The plan every new file opens with</div>
				{/* Held until the session is known: the guest action must not flash and
				    then hide, and the dock must not shift once it arrives. It mounts as a
				    whole, playing its entrance, only then. */}
			</div>
			<HeroCanvas />
			{!loading && (
				<div className="lp-dock">
					{/*<span className="lp-hint">Free</span>*/}
					{signedIn
						? <Button className="lp-btn-fill font-bold" radius="full" onClick={() => navigate('/app')}>Open app</Button>
						: <Button className="lp-btn-fill font-bold" radius="full" onClick={() => navigate('/auth?mode=signup')}>Start free</Button>}
					{!signedIn && (
						<Button variant="secondary" radius="full" onClick={onGuest}>
							Demo
						</Button>
					)}
					{/*<span className="lp-dock-sep" aria-hidden="true" />*/}
					<span className="lp-hint px-4">Desktop App coming soon</span>
				</div>
			)}
		</section>
	);
}
