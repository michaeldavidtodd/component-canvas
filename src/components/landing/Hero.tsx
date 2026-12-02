import { useEffect, useRef } from 'react';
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
	const sectionRef = useRef<HTMLElement>(null);
	const copyRef = useRef<HTMLDivElement>(null);

	/* Scroll choreography for the hero: the copy recedes a beat slower than the page
	   and fades, the canvas dissolves behind it — a depth cue, not a filter. Both are
	   driven straight onto styles (never state), skipped for reduced motion, and the
	   canvas moves opacity only: anything that rescales or shifts it would inflate the
	   handle measurements React Flow takes and leave the edges drawn off their cards. */
	useEffect(() => {
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
		const section = sectionRef.current;
		const copy = copyRef.current;
		if (!section || !copy) return;

		/* Synchronous, like the stage's own in-view check: correctness must not depend
		   on requestAnimationFrame, which is frozen in occluded tabs. */
		const apply = () => {
			const y = window.scrollY;
			const vh = window.innerHeight;
			const p = Math.min(1, Math.max(0, y / (vh * 0.85)));
			copy.style.transform = `translateY(calc(-50% + ${(y * 0.22).toFixed(1)}px))`;
			copy.style.opacity = String(1 - p * 0.88);
			section.style.setProperty('--lp-hero-fade', String(1 - p * 0.6));
		};

		apply();
		window.addEventListener('scroll', apply, { passive: true });
		window.addEventListener('resize', apply);
		return () => {
			window.removeEventListener('scroll', apply);
			window.removeEventListener('resize', apply);
		};
	}, []);

	return (
		<section ref={sectionRef} className="lp-hero" aria-label="Component Canvas — introduction">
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
				<div className="lp-hero-copy" ref={copyRef}>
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
