import { useInViewOnce } from './useInViewOnce';

/* Three capabilities that are not views of the map but work on it: the import
   that fills the token layer, the audit that reads it, and the advisor that
   reviews it. Same drawing language as the ledger, mirrored — the glyph holds
   the left column — so these read as a spec strip rather than a second list of
   benefits. */

function GlyphImport({ on }: { on: boolean }) {
	return (
		<svg className="lp-glyph" viewBox="0 0 230 140" data-on={on} aria-hidden="true">
			{/* the stylesheet, as the lines a reader scans in a tokens file */}
			<g className="g-node">
				<rect x="14" y="34" width="96" height="66" rx="8" fill="#1E293B" stroke="#2A3750" />
				<rect x="24" y="46" width="52" height="4" rx="2" fill="#3A4666" />
				<rect x="24" y="58" width="68" height="4" rx="2" fill="#2A3554" />
				<rect x="24" y="68" width="40" height="4" rx="2" fill="#2A3554" />
				<rect x="24" y="78" width="58" height="4" rx="2" fill="#2A3554" />
			</g>
			<path className="g-edge" pathLength={1} d="M 112 67 L 140 67" style={{ animationDelay: '0.3s' }} />
			<path d="M 136 62 L 144 67 L 136 72 Z" fill="#3A4666" />
			{/* the tokens it becomes: one chip per custom property, typed */}
			{[34, 58, 82].map((y, index) => (
				<g key={y} className="g-node" style={{ animationDelay: `${0.45 + index * 0.12}s` }}>
					<rect x="148" y={y} width="68" height="22" rx="6" fill="#1E293B" stroke="#2A3750" />
					<rect x="156" y={y + 7} width="8" height="8" rx="2.5" fill="#F5B800" />
					<rect x="170" y={y + 8} width={28 + index * 6} height="4" rx="2" fill="#2A3554" />
				</g>
			))}
		</svg>
	);
}

function GlyphHealth({ on }: { on: boolean }) {
	return (
		<svg className="lp-glyph" viewBox="0 0 230 140" data-on={on} aria-hidden="true">
			<rect x="34" y="18" width="162" height="104" rx="9" fill="#1E293B" stroke="#2A3750" />
			<g className="g-node">
				<rect x="46" y="30" width="46" height="4" rx="2" fill="#3A4666" />
			</g>
			{[0, 1, 2].map((row) => {
				const y = 52 + row * 26;
				const severity = ['#FF7A7A', '#F5B800', '#00E67A'][row];
				return (
					<g key={row} className="g-node" style={{ animationDelay: `${0.3 + row * 0.15}s` }}>
						{row > 0 && <line x1="46" y1={y - 9} x2="184" y2={y - 9} stroke="#2A3750" />}
						<circle cx="51" cy={y} r="3.5" fill={severity} />
						<rect x="62" y={y - 2} width={88 - row * 18} height="4" rx="2" fill="#2A3554" />
					</g>
				);
			})}
		</svg>
	);
}

function GlyphAdvisor({ on }: { on: boolean }) {
	return (
		<svg className="lp-glyph border" viewBox="0 0 230 140" data-on={on} aria-hidden="true">
			<g className="g-node">
				<rect x="60" y="46" width="110" height="48" rx="9" fill="#1E293B" stroke="#2A3750" />
				<rect x="68" y="65" width="10" height="10" rx="3" fill="#8D5CFF" />
				<rect x="84" y="60" width="64" height="4" rx="2" fill="#3A4666" />
				<rect x="84" y="70" width="46" height="4" rx="2" fill="#2A3554" />
				<rect x="84" y="80" width="54" height="4" rx="2" fill="#2A3554" />
			</g>
			<rect className="g-scan" x="64" y="46" width="3" height="48" rx="1.5" fill="#66FFFF" />
			<g className="g-spark" transform="translate(186, 34)">
				<path d="M0 -11 C 1.2 -3.5 3.5 -1.2 11 0 C 3.5 1.2 1.2 3.5 0 11 C -1.2 3.5 -3.5 1.2 -11 0 C -3.5 -1.2 -1.2 -3.5 0 -11 Z" fill="#66FFFF" />
			</g>
		</svg>
	);
}

const CHECKS = [
	{
		index: '01 / Import',
		h: 'Start from the stylesheet you have.',
		p: 'Paste custom properties or upload the file. Each one is read with its scope — root, dark, or both — previewed as a typed token, and written to the plan in a single undoable step. A Tailwind theme is detected and merged rather than flattened.',
		Glyph: GlyphImport,
	},
	{
		index: '02 / Check',
		h: 'The plan audits its own token layer.',
		p: 'Token health runs a deterministic audit over the map: invalid values, dangling theme entries, aliases sitting on a branch segment, color roles bound straight to a literal. Every finding points at the node it came from, and the ones with an obvious fix carry it.',
		Glyph: GlyphHealth,
	},
	{
		index: '03 / Review',
		h: 'A second opinion, on request.',
		p: 'Cmd+K opens the design-system advisor. It reads a whitelisted projection of the plan, streams an architecture review, and proposes fixes that are checked against the live document before you can apply them. Sign-in required.',
		Glyph: GlyphAdvisor,
	},
];

function Check({ check }: { check: (typeof CHECKS)[number] }) {
	const { ref, on } = useInViewOnce<HTMLDivElement>();
	const Glyph = check.Glyph;
	return (
		<div className="lp-check" ref={ref}>
			<Glyph on={on} />
			<div>
				<span className="lp-mono lp-check-index">{check.index}</span>
				<h3>{check.h}</h3>
				<p>{check.p}</p>
			</div>
		</div>
	);
}

export function Checks() {
	return (
		<section className="lp-checks" aria-label="Import, token health, and the advisor">
			<div className="lp-checks-inner">
				<div className="lp-checks-head">
					<h2 className="lp-h2 lp-rise-scroll">Checks, input, and a second opinion.</h2>
					<p className="lp-rise-scroll">The map is not only a drawing. It takes a stylesheet in, audits its own token layer, and can be reviewed by an advisor reading the same plan.</p>
				</div>
				{CHECKS.map((check) => (
					<Check key={check.index} check={check} />
				))}
			</div>
		</section>
	);
}
