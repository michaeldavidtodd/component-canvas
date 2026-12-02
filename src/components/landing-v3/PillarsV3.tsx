import { INDIGO } from './cardTokens';
import { RevealSection } from './RevealSection';
import { reveal } from './reveal';

/* Three answers to "what does it actually help me plan?" — drawn as small
   diagrams so each pillar shows the relationship it is about. */

function RampMini() {
  return (
    <svg viewBox="0 0 260 60" aria-hidden="true">
      {INDIGO.map(([shade, hex], i) => {
        const ring = i === 0 || i === 6;
        return (
          <g key={shade}>
            <rect x={i * 22} y={14} width={20} height={28} rx={4} fill={hex} />
            {ring && <rect x={i * 22 - 2} y={12} width={24} height={32} rx={5} fill="none" stroke="var(--unt-cyan)" strokeWidth={1.5} />}
          </g>
        );
      })}
    </svg>
  );
}

function ChainMini() {
  const chip = (x: number, label: string) => (
    <g key={label}>
      <rect x={x} y={18} width={70} height={26} rx={6} fill="#0d1326" stroke="#f5b800" strokeWidth={1.5} />
      <text x={x + 10} y={35} fill="#ffd24d" style={{ fontSize: 10, fontFamily: 'var(--unt-mono)' }}>{label}</text>
    </g>
  );
  return (
    <svg viewBox="0 0 260 60" aria-hidden="true">
      <path d="M70 31 H88" stroke="#f5b800" strokeWidth={1.5} />
      <path d="M158 31 H176" stroke="#f5b800" strokeWidth={1.5} />
      {chip(0, 'brand')}
      {chip(88, 'primary')}
      {chip(176, 'fg | bg')}
    </svg>
  );
}

function MapMini() {
  return (
    <svg viewBox="0 0 260 60" aria-hidden="true">
      <rect x={14} y={10} width={150} height={40} rx={7} fill="#1e293b" stroke="#29c2ff" strokeWidth={2} />
      <rect x={18} y={14} width={142} height={2} rx={1} fill="#29c2ff" />
      <text x={26} y={28} fill="#66d4ff" style={{ fontSize: 8, fontFamily: 'Inter' }}>VARIANT</text>
      <text x={26} y={42} fill="#f1f5f9" style={{ fontSize: 11, fontWeight: 600, fontFamily: 'Inter' }}>Primary Button</text>
      <g>
        <rect x={176} y={10} width={70} height={18} rx={4} fill="#4f46e5" />
        <rect x={176} y={32} width={70} height={18} rx={4} fill="#eef2ff" />
      </g>
      <path d="M164 22 H176" stroke="#f5b800" strokeWidth={1.5} />
      <path d="M164 42 H176" stroke="#f5b800" strokeWidth={1.5} />
    </svg>
  );
}

const PILLARS = [
  { n: '01', title: 'Plan color ramps', body: 'Lay out every hue and shade as a grid of swatches, then alias the few you actually use. Change a swatch once and everything it feeds follows.', art: <RampMini /> },
  { n: '02', title: 'Plan token structures', body: 'Build semantic chains — brand → primary → foreground — and see the whole alias tree, including the branch that goes nowhere, before it ships.', art: <ChainMini /> },
  { n: '03', title: 'Map tokens to components', body: 'Bind each variant’s color roles to the tokens that define them. The map shows exactly which component lights up when a token changes.', art: <MapMini /> },
];

export function PillarsV3() {
  return (
    <RevealSection className="unt-section" label="What you can plan">
      <div className="unt-wrap">
        <span className="unt-kicker unt-mono" {...reveal(0)}>What you can plan</span>
        <h2 className="unt-h2" {...reveal(1)}>Ramps, tokens, and the components they resolve into — <em>one connected map</em>.</h2>
        <p className="unt-lede" {...reveal(2)}>
          Most teams can name their components. Few can draw the lines between a color, the token that names it, and the role it fills.
          Component Canvas makes those lines first-class.
        </p>
        <div className="unt-pillars">
          {PILLARS.map((p, i) => (
            <article className="unt-pillar" key={p.n} {...reveal(3 + i)}>
              <span className="unt-pillar-n unt-mono">{p.n}</span>
              {p.art}
              <h3>{p.title}</h3>
              <p>{p.body}</p>
            </article>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
