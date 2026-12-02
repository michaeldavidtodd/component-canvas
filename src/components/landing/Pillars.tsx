import { INDIGO } from './cardTokens';
import { MiniNode, type MiniRow } from './MiniNode';
import { RevealSection } from './RevealSection';
import { reveal } from './reveal';

/* Three answers to "what does it actually help me plan?" — each drawn from the
   product's own card (see MiniNode), so the pillars show the surfaces the app
   draws rather than a stylised picture of them. */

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

/* The alias tree, in the sample structure's own nodes: brand → primary, then the
   two segments primary fills. Each card is the token card the canvas draws, so
   the structure reads the way it does in the app — and ends in two children,
   which is the point of the pillar. */
function TokenTree() {
  return (
    <div className="unt-mini-tree">
      <MiniNode type="token" label="brand" />
      <span className="unt-mini-link" aria-hidden="true" />
      <MiniNode type="token" label="primary" />
      <span className="unt-mini-fork" aria-hidden="true"><i className="up" /><i className="down" /></span>
      <div className="unt-mini-kids">
        <MiniNode type="token" label="foreground" />
        <MiniNode type="token" label="background" />
      </div>
    </div>
  );
}

/* The sample structure's variant, drawn as the canvas draws it: two colour roles,
   each bound to its alias and to the swatch it resolves to in both themes. The
   swatches are the same indigo shades the ramp pillar lays out. */
const VARIANT_ROWS: readonly MiniRow[] = [
  { role: 'foreground', token: 'brand.primary.foreground', swatches: [INDIGO[0][1], INDIGO[10][1]] },
  { role: 'background', token: 'brand.primary.background', swatches: [INDIGO[6][1], INDIGO[4][1]] },
];

function VariantCard() {
  return <MiniNode type="variant" label="Primary Button" rows={VARIANT_ROWS} />;
}

const PILLARS = [
  { n: '01', title: 'Plan color ramps', body: 'Lay out every hue and shade as a grid of swatches, then alias the few you actually use. Change a swatch once and everything it feeds follows.', art: <RampMini /> },
  { n: '02', title: 'Plan token structures', body: 'Build semantic chains (brand → primary → foreground) and see the whole alias tree, including the branch that goes nowhere, before it ships.', art: <TokenTree /> },
  { n: '03', title: 'Map tokens to components', body: 'Bind each variant’s color roles to the tokens that define them. The map shows exactly which component lights up when a token changes.', art: <VariantCard /> },
];

export function Pillars() {
  return (
    <RevealSection className="unt-section unt-plan" label="What you can plan">
      <div className="unt-wrap">
        <span className="unt-kicker unt-mono" {...reveal(0)}>What you can plan</span>
        <h2 className="unt-h2 lp-page-title" {...reveal(1)}>Ramps, tokens, and the components they resolve into: <em>one connected map</em>.</h2>
        <p className="unt-lede" {...reveal(2)}>
          Most teams can name their components. Few can draw the lines between a color, the token that names it, and the role it fills.
          Component Canvas makes those lines first-class.
        </p>
        <div className="unt-pillars">
          {PILLARS.map((p, i) => (
            <article className="unt-pillar" key={p.n} {...reveal(3 + i)}>
              <span className="unt-pillar-n unt-mono">{p.n}</span>
              <div className="unt-pillar-art">{p.art}</div>
              <h3>{p.title}</h3>
              <p className="text-balance">{p.body}</p>
            </article>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
