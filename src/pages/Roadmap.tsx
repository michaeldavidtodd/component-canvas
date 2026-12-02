import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { SiteFooter } from '@/components/landing/SiteFooter';
import '@/components/landing/landing.css';
import '@/components/landing/roadmap.css';

/**
 * The roadmap: the marketing surface's statement of direction. Every item says what exists today.
 */

type Status = 'soon' | 'planned' | 'exploring';

const STATUS: Record<Status, { label: string; meaning: string }> = {
	soon: {
		label: 'Shipping soon',
		meaning: 'Built and being finished.',
	},
	planned: {
		label: 'Planned',
		meaning: 'The direction once its prerequisite lands.',
	},
	exploring: {
		label: 'Exploring',
		meaning: 'A direction under research, not a commitment.',
	},
};

const ITEMS: { title: string; status: Status; body: string; today: string }[] = [
	{
		title: 'Desktop app',
		status: 'soon',
		body:
			'The same canvas, dock, and document in a native macOS app. Early access is available from the GitHub repository, but requires setup. Public launch is expected in Dec 2026.',
		today: 'Runs from the repository. Not a public download yet.',
	},
	{
		title: 'Project sharing & teams',
		status: 'planned',
		body:
			'For teams building systems, collaboration is paramount. Creating team accounts and shared projects will set the foundation teams need to move faster together.',
		today: 'Read-only share links, one project at a time.',
	},
	{
		title: 'Multiplayer editing',
		status: 'planned',
		body:
			'As in Figma, live collaboration with teammates enhances speed, greater shared understanding, and qualitative improvements while building together. Multiplayer editing is expected to land early 2027.',
		today: 'One editor at a time.',
	},
	{
		title: 'Commenting',
		status: 'planned',
		body:
			'Pinned comments on the canvas, project notes, threads, notifications, and more. Communicating through projects will let collaboration happen asynchronously for more flexibility.',
		today: 'Feedback lives outside the plan.',
	},
	{
		title: 'Figma integration',
		status: 'exploring',
		body:
			"For real-world projects that need to move quickly, a Figma integration will mean a massive shortcut back to where most design work happens. Expect auto-generated tokens from your Component Canvas project and component tree mapping scaffolded and fed to your Figma agent. There's a lot to explore.",
		today: "Modeled on Figma's structure; no plugin, sync, or import.",
	},
	{
		title: 'Codebase integration',
		status: 'exploring',
		body:
			"Finally, syncing new color ramps, whole token sets, and component maps to or from your codebase or handing off to a coding agent would unlock a variety of possibilities. Design system auditing as changes happen, keeping everything in sync; agentic coding support for system redesigns or brand-new ones; and visual audits against an existing codebase. Codebase integration will mark the beginning of Component Canvas's next phase of product development. Expected some time in 2027.",
		today: 'CSS import brings tokens in; no codebase connection.',
	},
];

export default function Roadmap() {
	const { user, isAnonymous } = useAuth();
	const signedIn = !!user && !isAnonymous;

	useEffect(() => {
		const prevTitle = document.title;
		document.title = 'Component Canvas: Roadmap';
		return () => { document.title = prevTitle; };
	}, []);

	useEffect(() => {
		const prevBg = document.body.style.backgroundColor;
		const prevScroll = document.documentElement.style.scrollbarColor;
		document.body.style.backgroundColor = '#05070f';
		document.documentElement.style.scrollbarColor = '#26304e #05070f';
		return () => {
			document.body.style.backgroundColor = prevBg;
			document.documentElement.style.scrollbarColor = prevScroll;
		};
	}, []);

	return (
		<div className="lp lp-roadmap dark">
			<header className="lp-roadmap-top">
				<Link className="lp-brand" to="/" aria-label="Component Canvas home">
					<span className="lp-mark" aria-hidden="true"><i /><i /><i /><i /></span>
					<span className="lp-mono" style={{ color: 'var(--lp-ink)' }}>Component Canvas</span>
				</Link>
				<Link className="lp-mono" to="/" data-textlink>← Back to home</Link>
			</header>

			<main>
				<section className="lp-roadmap-main" aria-labelledby="lp-roadmap-title">
					<div className="lp-roadmap-intro">
						<h1 className="lp-roadmap-title lp-page-title" id="lp-roadmap-title">Where will the <span className="lp-text-accent">canvas</span> unfold next?</h1>
						<p className="lp-roadmap-lede">
							Component Canvas started as a vibe-coded experiment. Now it's carefully being crafted into a full-featured product.
						</p>

						<ul className="lp-roadmap-legend" aria-label="Status key">
							{(Object.keys(STATUS) as Status[]).map((status) => (
								<li key={status}>
									<span className="lp-roadmap-dot" data-status={status} aria-hidden="true" />
									<span>
										<strong>{STATUS[status].label}</strong>
										<span>{STATUS[status].meaning}</span>
									</span>
								</li>
							))}
						</ul>

						<p className="lp-roadmap-fine text-balance">
							A direction, not a promise. Roadmapped items are subject to change.
						</p>
					</div>

					<div className="lp-roadmap-list">
						<div className="lp-roadmap-list-head" aria-hidden="true">
							<span>Direction</span>
							<span>Status</span>
						</div>
						{ITEMS.map((item, index) => (
							<article key={item.title} className="lp-roadmap-item" data-status={item.status}>
								<div className="lp-roadmap-item-head">
									<span className="lp-mono lp-roadmap-index">{String(index + 1).padStart(2, '0')}</span>
									<span className="lp-mono lp-roadmap-status">{STATUS[item.status].label}</span>
								</div>
								<h2>{item.title}</h2>
								<p>{item.body}</p>
								<p className="lp-roadmap-today">
									<span>Today</span>
									<span>{item.today}</span>
								</p>
							</article>
						))}
					</div>
				</section>

				<section className="lp-roadmap-cta" aria-label="Start with the map">
					<h2 className="lp-h2">The map is here today.</h2>
					<p className="lp-sub">
						The canvas, the Structured Map, the palette, and read-only links are live now. Start with
						the system you have.
					</p>
					<div className="lp-form">
						{signedIn
							? <Link className="lp-btn lp-btn-fill" to="/app">Start planning</Link>
							: <Link className="lp-btn lp-btn-fill" to="/auth?mode=signup">Start free</Link>}
					</div>
				</section>
			</main>

			<SiteFooter signedIn={signedIn} />
		</div>
	);
}
