import { useEffect, useRef } from 'react';

/**
 * The plan narrated down the page edge.
 *
 * A thin track traces the page's structure with the plan's own types — main,
 * variant, sub, token — one dot per quarter, lit in their own color as the walk
 * passes. Wide screens only (below the hero breakpoint the hairline takes over);
 * aria-hidden throughout, driven straight onto styles.
 */
const DOTS = [
	{ pos: 0.125, color: 'var(--lp-main)' },
	{ pos: 0.375, color: 'var(--lp-variant)' },
	{ pos: 0.625, color: 'var(--lp-sub)' },
	{ pos: 0.875, color: 'var(--lp-token)' },
] as const;

export function ScrollRail() {
	const fillRef = useRef<HTMLDivElement>(null);
	const hairlineRef = useRef<HTMLDivElement>(null);
	const dotRefs = useRef<(HTMLSpanElement | null)[]>([]);

	useEffect(() => {
		/* Synchronous, like the stage's own in-view check — never gated on
		   requestAnimationFrame, which is frozen in occluded tabs. */
		const apply = () => {
			const doc = document.documentElement;
			const max = doc.scrollHeight - window.innerHeight;
			const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
			if (fillRef.current) fillRef.current.style.transform = `scaleY(${p})`;
			if (hairlineRef.current) hairlineRef.current.style.transform = `scaleX(${p})`;
			dotRefs.current.forEach((dot, index) => {
				if (dot) dot.classList.toggle('is-lit', p >= DOTS[index].pos - 0.001);
			});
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
		<>
			<div className="lp-rail" aria-hidden="true">
				<div className="lp-rail-track">
					<div className="lp-rail-fill" ref={fillRef} />
					{DOTS.map((dot, index) => (
						<span
							key={dot.pos}
							ref={(el) => {
								dotRefs.current[index] = el;
							}}
							className="lp-rail-dot"
							style={{ top: `${dot.pos * 100}%`, background: dot.color }}
						/>
					))}
				</div>
			</div>
			<div className="lp-hairline" aria-hidden="true">
				<div className="lp-hairline-fill" ref={hairlineRef} />
			</div>
		</>
	);
}
