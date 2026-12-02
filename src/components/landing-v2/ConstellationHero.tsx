import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/* The dramatic first viewport: the starter plan assembles on screen — the
   component tree on the left, the token chain on the right — a light flows
   down the chain, and only then does the copy arrive.

   The cards are drawn to the app's own node design (see ComponentNode): a 2px
   type-coloured border on the workspace fill, a top colour bar, the type label
   and icon, the title with a muted breadcrumb prefix, and a description. A
   node's POSITION lives on an outer <g> translate; the entrance lives on an
   inner <g> — a CSS transform would otherwise erase the SVG transform. */

type Kind = 'main' | 'variant' | 'sub' | 'token';

interface NodeDef {
  id: string;
  label: string;
  kind: Kind;
  kindLabel: string;
  desc: string;
  prefix?: string;
  x: number;
  y: number;
  delay: number;
  swatch?: string;
  mono?: boolean;
}

const W = 228;
const H = 104;

const COL: Record<Kind, { fill: string; ink: string }> = {
  main: { fill: '#8d5cff', ink: '#c3b0ff' },
  variant: { fill: '#29c2ff', ink: '#66d4ff' },
  sub: { fill: '#00e67a', ink: '#4cf2a8' },
  token: { fill: '#f5b800', ink: '#ffd24d' },
};

const NODES: NodeDef[] = [
  { id: 'button', label: 'Button', kind: 'main', kindLabel: 'Main component', desc: 'Source of truth for a component', x: 50, y: 16, delay: 380 },
  { id: 'primary-btn', label: 'Primary Button', kind: 'variant', kindLabel: 'Variant', desc: 'Variant of the button', prefix: 'Button / ', x: 50, y: 160, delay: 760 },
  { id: 'icon', label: 'Button Icon', kind: 'sub', kindLabel: 'Sub component', desc: 'Nested building block', prefix: 'Primary Button / ', x: 50, y: 304, delay: 1120 },
  { id: 'brand', label: 'brand', kind: 'token', kindLabel: 'Token · Semantic', desc: 'Root alias', x: 470, y: 16, delay: 980, mono: true },
  { id: 'primary-tok', label: 'primary', kind: 'token', kindLabel: 'Token · Semantic', desc: 'Semantic alias', x: 470, y: 160, delay: 1280, mono: true },
  { id: 'fg', label: 'foreground', kind: 'token', kindLabel: 'Token · Semantic', desc: 'Indigo 50 · #eef2ff', x: 470, y: 304, delay: 1620, mono: true, swatch: '#eef2ff' },
  { id: 'bg', label: 'background', kind: 'token', kindLabel: 'Token · Semantic', desc: 'Indigo 600 · #4f46e5', x: 726, y: 304, delay: 1840, mono: true, swatch: '#4f46e5' },
];

const EDGES = [
  { id: 'e-button-primary', d: 'M164 120 V160', color: COL.main.fill, delay: 560 },
  { id: 'e-primary-icon', d: 'M164 264 V304', color: '#64748b', delay: 900 },
  { id: 'e-brand-primary', d: 'M584 120 V160', color: COL.token.fill, delay: 1150 },
  { id: 'e-primary-fg', d: 'M584 264 V304', color: COL.token.fill, delay: 1480 },
  // The branch to `background` — the one curved edge. The signal reuses this
  // exact cubic, so the dot rides the line rather than a straight chord.
  { id: 'e-primary-bg', d: 'M584 264 C584 288 840 284 840 304', color: COL.token.fill, delay: 1700 },
];

const AMBIENT = [
  { x: 120, y: 60, r: 2.4 }, { x: 330, y: 86, r: 1.6 }, { x: 940, y: 60, r: 2.2 },
  { x: 250, y: 400, r: 1.8 }, { x: 690, y: 408, r: 2.6 }, { x: 905, y: 380, r: 1.5 },
  { x: 430, y: 420, r: 2.0 }, { x: 105, y: 240, r: 1.5 }, { x: 960, y: 240, r: 2.0 },
];

/** The lucide glyph each type uses, drawn at 16×16. */
function TypeGlyph({ kind }: { kind: Kind }) {
  const p = { stroke: COL[kind].ink, strokeWidth: 1.5, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (kind) {
    case 'main':
      return <g {...p}><path d="M8 2.5 13.5 8 8 13.5 2.5 8z" /><path d="M8 6 10 8 8 10 6 8z" /></g>;
    case 'variant':
      return <g {...p}><path d="M2.5 5.5 8 2.5l5.5 3L8 8.5 2.5 5.5z" /><path d="M2.5 9.5 8 12.5l5.5-3" /></g>;
    case 'sub':
      return <rect x="3" y="3" width="10" height="10" rx="1.6" {...p} />;
    default:
      return <g {...p}><circle cx="8" cy="8" r="5.5" /><circle cx="8" cy="5.6" r="0.6" fill={COL[kind].ink} /><circle cx="5.8" cy="9.2" r="0.6" fill={COL[kind].ink} /><circle cx="10.2" cy="9.2" r="0.6" fill={COL[kind].ink} /></g>;
  }
}

function HeroCard({ node }: { node: NodeDef }) {
  const c = COL[node.kind];
  return (
    <g transform={`translate(${node.x}, ${node.y})`}>
      <g className="sig-node" style={{ animationDelay: `${node.delay}ms` }}>
        {/* card */}
        <rect width={W} height={H} rx={8} fill="#1e293b" stroke={c.fill} strokeWidth={2} className="sig-node-card" />
        {/* top colour bar */}
        <rect x={4} y={4} width={W - 8} height={2.5} rx={1.25} fill={c.fill} />
        {/* type label + icon */}
        <text x={14} y={30} fill={c.ink} style={{ fontSize: 10, letterSpacing: '.08em', textTransform: 'capitalize', fontFamily: 'Inter, system-ui, sans-serif' }}>{node.kindLabel}</text>
        <g transform={`translate(${W - 30}, 16)`}><TypeGlyph kind={node.kind} /></g>
        {/* title */}
        <text
          x={14}
          y={56}
          fill="#f1f5f9"
          style={{ fontSize: 14, fontWeight: 600, fontFamily: node.mono ? 'var(--sig-mono)' : 'Inter, system-ui, sans-serif' }}
        >
          {node.prefix && <tspan fill="#8893a7" style={{ fontWeight: 400 }}>{node.prefix}</tspan>}
          <tspan>{node.label}</tspan>
        </text>
        {/* description */}
        <text x={14} y={78} fill="#94a3b8" style={{ fontSize: 10.5, fontFamily: 'Inter, system-ui, sans-serif' }}>{node.desc}</text>
        {node.swatch && <rect x={W - 32} y={H - 34} width={18} height={18} rx={4} fill={node.swatch} stroke="rgba(255,255,255,.25)" strokeWidth={1} />}
        {/* handles */}
        <circle cx={W / 2} cy={0} r={5} fill="#1e293b" stroke={c.fill} strokeWidth={2} />
        <circle cx={W / 2} cy={H} r={5} fill="#1e293b" stroke={c.fill} strokeWidth={2} />
      </g>
    </g>
  );
}

/* One pulse travels each token connector. Placed by JS in SVG user units (a
   transform attribute), so a pulse rides its edge's exact geometry — the curved
   branch included — and never depends on SMIL, which pauses in hidden tabs.
   Pulses reveal only after the map has assembled. */
const SIGNAL_PATHS = [
  'M584 120 V160',                       // brand → primary
  'M584 264 V304',                       // primary → foreground
  'M584 264 C584 288 840 284 840 304',   // primary → background (curved)
];
const SIGNAL_PERIOD = 3600;

export function ConstellationHero({ signedIn, onGuest }: { signedIn: boolean; onGuest: () => void }) {
  const navigate = useNavigate();
  const [revealed, setRevealed] = useState(false);
  const [reduced, setReduced] = useState(false);
  const dotRefs = useRef<Array<SVGCircleElement | null>>([]);
  const pathRefs = useRef<Array<SVGPathElement | null>>([]);

  useEffect(() => {
    setReduced(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const id = window.setTimeout(() => setRevealed(true), 60);
    return () => window.clearTimeout(id);
  }, []);

  useEffect(() => {
    if (!revealed || reduced) return;
    // Hold the light until the plan has finished assembling, so a pulse never
    // appears in the middle of a half-built map.
    let interval = 0;
    const startDelay = window.setTimeout(() => {
      const start = performance.now();
      const tick = () => {
        const t = (performance.now() - start) / SIGNAL_PERIOD;
        SIGNAL_PATHS.forEach((_, i) => {
          const dot = dotRefs.current[i];
          const path = pathRefs.current[i];
          if (!dot || !path) return;
          const p = (t + i * 0.3) % 1;
          const pt = path.getPointAtLength(p * path.getTotalLength());
          dot.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
          dot.style.opacity = '1';
        });
      };
      tick();
      interval = window.setInterval(tick, 45);
    }, 2200);
    return () => {
      window.clearTimeout(startDelay);
      window.clearInterval(interval);
    };
  }, [revealed, reduced]);

  return (
    <section className={`sig-hero${revealed ? ' is-revealed' : ''}`} aria-label="Component Canvas — introduction">
      <div className="sig-hero-grid" aria-hidden="true" />
      <div className="sig-hero-glow a" aria-hidden="true" />
      <div className="sig-hero-glow b" aria-hidden="true" />

      <header className="sig-top">
        <Link to="/" className="sig-brand" aria-label="Component Canvas — home">
          <span className="sig-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          <b>Component Canvas</b>
        </Link>
        <nav className="sig-top-links" aria-label="Top">
          <Link to="/roadmap">Roadmap</Link>
          {signedIn
            ? <Link to="/app" className="sig-top-cta">Open app →</Link>
            : <Link to="/auth" className="sig-top-cta">Sign in</Link>}
        </nav>
      </header>

      <div className="sig-hero-inner">
        <div className="sig-hero-copy">
          <span className="sig-eyebrow sig-mono"><span className="sig-dot" />Live map · starter plan</span>
          <h1 className="sig-h1" aria-label="Every node, every edge, one map.">
            {[['Every', 'node,'], ['every', 'edge,'], ['one map.']].map((line, li) => (
              <span className="sig-h1-line" key={li} aria-hidden="true">
                {line.map((w, wi) => (
                  <span className="sig-word" key={wi}>
                    <span
                      className={`sig-word-in${w === 'edge,' ? ' sig-accent' : ''}`}
                      style={{ animationDelay: `${1450 + (li * 2 + wi) * 120}ms` }}
                    >
                      {w}{wi < line.length - 1 ? '\u00a0' : ''}
                    </span>
                  </span>
                ))}
              </span>
            ))}
          </h1>
          <p className="sig-hero-sub">
            Map a design system — main components, variants, sub-components, tokens, instances — as one living diagram you can plan, audit, and share.
          </p>
          <div className="sig-hero-cta">
            {signedIn
              ? <button type="button" className="sig-btn sig-btn-fill" onClick={() => navigate('/app')}>Open the map →</button>
              : <button type="button" className="sig-btn sig-btn-fill" onClick={() => navigate('/auth?mode=signup')}>Start free</button>}
            <button type="button" className="sig-btn sig-btn-ghost" onClick={onGuest}>See it live</button>
          </div>
          <p className="sig-hero-note sig-mono">Desktop app · coming soon</p>
        </div>

        <div className="sig-network" aria-hidden="true">
          <svg viewBox="36 2 930 418" preserveAspectRatio="xMidYMid meet" role="presentation">
            <g className="sig-net-bg">
              {AMBIENT.map((a, i) => <circle key={i} cx={a.x} cy={a.y} r={a.r} fill="#26304e" />)}
            </g>
            {EDGES.map((e) => (
              <path
                key={e.id}
                className="sig-edge"
                d={e.d}
                pathLength={1}
                stroke={e.color}
                strokeWidth={2}
                style={{ animationDelay: `${e.delay}ms` }}
              />
            ))}
            {/* invisible spines the pulses ride */}
            {SIGNAL_PATHS.map((d, i) => (
              <path key={`spine-${i}`} ref={(el) => { pathRefs.current[i] = el; }} d={d} fill="none" stroke="none" />
            ))}
            {NODES.map((n) => <HeroCard key={n.id} node={n} />)}
            {revealed && !reduced && SIGNAL_PATHS.map((_, i) => (
              <circle key={`dot-${i}`} ref={(el) => { dotRefs.current[i] = el; }} r={5.5} fill="#fff" className="sig-signal-dot" />
            ))}
          </svg>
        </div>
      </div>

      <div className="sig-scroll sig-mono" aria-hidden="true">
        <span className="sig-scroll-line" />
        scroll
      </div>
    </section>
  );
}
