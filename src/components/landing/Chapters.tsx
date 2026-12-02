import { ShareStage, StructuredStage, SystemStage, TokensStage } from './ChapterStages';

const CHAPTERS = [
	{
		h: 'Map the system.',
		p: 'Every component, variant, and token lives on one canvas with real semantics — not boxes and arrows you have to explain in a doc. The map is the plan, not a picture of it.',
		Stage: SystemStage,
	},
	{
		h: 'Read it as a table.',
		p: 'Flip to the structured map: columns are hierarchy levels — main component to variant to sub-component, brand to primary to foreground — and rows are leaves. The same truth, sorted for a review pass.',
		Stage: StructuredStage,
	},
	{
		h: 'Trace every token to its usage.',
		p: 'Follow a value from the swatch that defines it, through the alias that names it, to the place it lands. The palette view holds the ramps underneath — one hue per row, one shade per column, one color token per cell — and a new plan opens with Tailwind’s 26 hues at 11 shades already in place. Edit a shade and every token that resolves to it moves. Dead ends and broken chains read as gaps in the map, not surprises in production.',
		Stage: TokensStage,
	},
	{
		h: 'Hand the team a link.',
		p: 'One read-only link carries the whole plan, current as the system moves. No exports, no stale screenshots, no “which version is this?”',
		Stage: ShareStage,
	},
];

/* How it works: four views of one system. Each stage assembles the first time it
   scrolls into view — the live canvases card by card, the drawn map row by row —
   so the visitor watches the product draw itself rather than a picture of it. The
   stage owns that trigger, because it knows how much of the well is on screen. */
function Chapter({ c }: { c: (typeof CHAPTERS)[number] }) {
	const Stage = c.Stage;
	return (
		<div className="lp-chapter">
			<div className="lp-chapter-inner">
				<h3>{c.h}</h3>
				<p>{c.p}</p>
			</div>
			<Stage />
		</div>
	);
}

export function Chapters() {
	return (
		<section className="lp-chapters" aria-label="How it works">
			<div className="lp-chapters-head">
				<h2 className="lp-h2 lp-rise-scroll">How the map works</h2>
				<p className="lp-rise-scroll">Every way into the same system. Scroll — each one assembles as it arrives.</p>
			</div>
			<div className="lp-chapters-grid">
				{CHAPTERS.map((c) => (
					<Chapter key={c.h} c={c} />
				))}
			</div>
		</section>
	);
}
