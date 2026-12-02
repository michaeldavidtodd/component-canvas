import { INDIGO } from './cardTokens';

/* The centrepiece: one system, untangled. A ramp swatch resolves into a token,
   the token is used as a component role, and the role resolves back to a
   swatch — drawn as three columns (ramp, tokens, component) with the
   relationships made explicit. */

const RAMP_X = 30;
const RAMP_W = 96;
const ROW_H = 24;

function tokenCard(x: number, y: number, w: number, title: string, desc: string) {
  return (
    <g transform={`translate(${x}, ${y})`} key={title}>
      <rect width={w} height={64} rx={8} fill="#1e293b" stroke="#f5b800" strokeWidth={2} />
      <rect x={4} y={4} width={w - 8} height={2} rx={1} fill="#f5b800" />
      <text x={12} y={21} fill="#ffd24d" style={{ fontSize: 8.5, letterSpacing: '.06em', fontFamily: 'Inter, system-ui, sans-serif' }}>Token · Semantic</text>
      <text x={12} y={42} fill="#f1f5f9" style={{ fontSize: 13, fontWeight: 600, fontFamily: 'var(--unt-mono)' }}>{title}</text>
      <text x={12} y={55} fill="#64748b" style={{ fontSize: 8, fontFamily: 'var(--unt-mono)' }}>{desc}</text>
      <circle cx={w / 2} cy={0} r={3.5} fill="#1e293b" stroke="#f5b800" strokeWidth={1.6} />
      <circle cx={w / 2} cy={64} r={3.5} fill="#1e293b" stroke="#f5b800" strokeWidth={1.6} />
    </g>
  );
}

/** The variant and the two colour roles it maps to tokens, in one card. */
function ComponentCard() {
  return (
    <g transform="translate(880, 190)">
      <rect width={250} height={150} rx={8} fill="#1e293b" stroke="#29c2ff" strokeWidth={2} />
      <rect x={4} y={4} width={242} height={2} rx={1} fill="#29c2ff" />
      <text x={14} y={26} fill="#66d4ff" style={{ fontSize: 8.5, letterSpacing: '.06em', fontFamily: 'Inter, system-ui, sans-serif' }}>VARIANT</text>
      <text x={14} y={46} style={{ fontFamily: 'Inter, system-ui, sans-serif' }}>
        <tspan fill="#8893a7" style={{ fontSize: 12 }}>Button / </tspan>
        <tspan fill="#f1f5f9" style={{ fontSize: 13, fontWeight: 600 }}>Primary Button</tspan>
      </text>
      <line x1={14} x2={236} y1={64} y2={64} stroke="#334155" strokeWidth={1} />
      <text x={14} y={82} fill="#7c86a0" style={{ fontSize: 8, letterSpacing: '.08em', fontFamily: 'var(--unt-mono)' }}>COLOR ROLES</text>
      <rect x={14} y={92} width={16} height={16} rx={3} fill="#eef2ff" stroke="rgba(255,255,255,.25)" strokeWidth={1} />
      <text x={38} y={104} fill="#f1f5f9" style={{ fontSize: 12, fontWeight: 600, fontFamily: 'Inter, system-ui, sans-serif' }}>Foreground</text>
      <text x={232} y={104} textAnchor="end" fill="#7c86a0" style={{ fontSize: 8, fontFamily: 'var(--unt-mono)' }}>indigo-50</text>
      <rect x={14} y={118} width={16} height={16} rx={3} fill="#4f46e5" stroke="rgba(255,255,255,.25)" strokeWidth={1} />
      <text x={38} y={130} fill="#f1f5f9" style={{ fontSize: 12, fontWeight: 600, fontFamily: 'Inter, system-ui, sans-serif' }}>Background</text>
      <text x={232} y={130} textAnchor="end" fill="#7c86a0" style={{ fontSize: 8, fontFamily: 'var(--unt-mono)' }}>indigo-600</text>
    </g>
  );
}

export function UntangleV3() {
  return (
    <section className="unt-section unt-untangle" aria-label="Untangle one relationship">
      <div className="unt-untangle-head">
        <span className="unt-kicker unt-mono">See it end to end</span>
        <h2 className="unt-h2">Every role, traced back to the <em>swatch</em> it came from.</h2>
        <p className="unt-lede">
          A component role is only as good as the chain behind it. Here is one starter plan — the indigo ramp, the token
          alias chain, and the variant whose colour roles resolve back to those tokens.
        </p>
      </div>

      <div className="unt-wrap">
        <div className="unt-stage">
          <svg viewBox="0 0 1140 420" preserveAspectRatio="xMidYMid meet" role="presentation" aria-hidden="true">
            {/* ramp */}
            <text x={RAMP_X} y={44} fill="#7c86a0" style={{ fontSize: 11, letterSpacing: '.12em', fontFamily: 'var(--unt-mono)' }}>INDIGO RAMP</text>
            {INDIGO.map(([shade, hex], i) => {
              const ring = i === 0 || i === 6;
              const y = 62 + i * ROW_H;
              return (
                <g key={shade}>
                  <rect x={RAMP_X} y={y} width={RAMP_W} height={20} rx={4} fill={hex} />
                  <text x={RAMP_X + RAMP_W + 10} y={y + 14} fill="#64748b" style={{ fontSize: 10, fontFamily: 'var(--unt-mono)' }}>{shade}</text>
                  {ring && (
                    <>
                      <rect x={RAMP_X - 3} y={y - 3} width={RAMP_W + 6} height={26} rx={6} fill="none" stroke="var(--unt-cyan)" strokeWidth={1.5} />
                      <text x={RAMP_X + RAMP_W + 34} y={y + 14} fill="#9fdcff" style={{ fontSize: 9, fontFamily: 'var(--unt-mono)' }}>→ {i === 0 ? 'foreground' : 'background'}</text>
                    </>
                  )}
                </g>
              );
            })}

            {/* token tree */}
            <text x={300} y={44} fill="#7c86a0" style={{ fontSize: 11, letterSpacing: '.12em', fontFamily: 'var(--unt-mono)' }}>SEMANTIC TOKENS</text>
            <path d="M390 124 V150" fill="none" stroke="#f5b800" strokeWidth={2} />
            <path d="M480 182 C526 182 526 262 560 262" fill="none" stroke="#f5b800" strokeWidth={2} />
            <path d="M480 182 C526 182 526 362 560 362" fill="none" stroke="#f5b800" strokeWidth={2} />
            {tokenCard(300, 60, 180, 'brand', 'root alias')}
            {tokenCard(300, 150, 180, 'primary', 'semantic alias')}
            {tokenCard(560, 230, 190, 'foreground', 'imports indigo-50')}
            {tokenCard(560, 330, 190, 'background', 'imports indigo-600')}

            {/* component */}
            <text x={880} y={44} fill="#7c86a0" style={{ fontSize: 11, letterSpacing: '.12em', fontFamily: 'var(--unt-mono)' }}>COMPONENT</text>
            <ComponentCard />

            {/* leaf → role connectors into the component card's rows */}
            <path d="M750 262 C815 262 815 290 880 290" fill="none" stroke="#f5b800" strokeWidth={2} />
            <path d="M750 362 C815 362 815 316 880 316" fill="none" stroke="#f5b800" strokeWidth={2} />
          </svg>
        </div>
        <p className="unt-stage-caption unt-mono">Ramp → token → role · all editable, all on one map</p>
      </div>
    </section>
  );
}
