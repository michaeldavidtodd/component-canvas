import { useEffect, useRef } from 'react';

/* "Trace every token": the starter plan's alias chain — brand → primary →
   foreground | background — drawn as a living diagram. As the stage crosses the
   fold, a light flows down the chain from the root to the two leaves, each
   segment and caption lights in flow order, and the leaves carry the indigo
   swatches they resolve to. Hovering or clicking a cell jumps the walk there.

   Positioning rule, as in the hero: a node's translation lives on an outer <g>;
   the CSS entrance/light lives on an inner <g> (a CSS transform would otherwise
   erase the SVG transform attribute). */

const RAMPS: Record<number, readonly [number, number]> = {
  0: [0.0, 0.24],
  1: [0.16, 0.44],
  2: [0.40, 0.68],
  3: [0.60, 0.96],
};
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** Which stretch of the walk each connector's pulse is on-screen for. */
const SEGMENTS = [
  { from: -0.02, to: 0.34 }, // brand → primary
  { from: 0.3, to: 0.78 },   // primary → foreground
  { from: 0.5, to: 0.98 },   // primary → background
];

const INDIGO = [
  ['50', '#eef2ff'], ['100', '#e0e7ff'], ['200', '#c7d2fe'], ['300', '#a5b4fc'], ['400', '#818cf8'],
  ['500', '#6366f1'], ['600', '#4f46e5'], ['700', '#4338ca'], ['800', '#3730a3'], ['900', '#312e81'], ['950', '#1e1b4b'],
] as const;

interface TraceNodeDef {
  step: number;
  x: number;
  y: number;
  w: number;
  label: string;
  tag: string;
  swatch?: string;
}

const TRACE_NODES: TraceNodeDef[] = [
  { step: 0, x: 60, y: 150, w: 170, label: 'brand', tag: 'root alias' },
  { step: 1, x: 380, y: 150, w: 170, label: 'primary', tag: 'semantic alias' },
  { step: 2, x: 720, y: 70, w: 190, label: 'foreground', tag: 'leaf · indigo-50', swatch: '#eef2ff' },
  { step: 3, x: 720, y: 235, w: 190, label: 'background', tag: 'leaf · indigo-600', swatch: '#4f46e5' },
];

const TraceNode = ({ node }: { node: TraceNodeDef }) => (
  <g transform={`translate(${node.x}, ${node.y})`}>
    <g className="sig-trace-node" data-step={node.step}>
      <rect width={node.w} height={56} rx={8} fill="#1e293b" stroke="var(--sig-token)" strokeWidth={2} />
      <rect x={4} y={4} width={node.w - 8} height={2} rx={1} fill="var(--sig-token)" />
      <text x={12} y={21} fill="#ffd24d" style={{ fontSize: 9, letterSpacing: '.06em', fontFamily: 'Inter, system-ui, sans-serif' }}>Token · Semantic</text>
      <text x={12} y={44} fill="#f1f5f9" style={{ fontSize: 14, fontWeight: 600, fontFamily: 'var(--sig-mono)' }}>{node.label}</text>
      {node.swatch && <rect x={node.w - 30} y={8} width={16} height={16} rx={4} fill={node.swatch} stroke="rgba(255,255,255,.25)" strokeWidth={1} />}
      <circle cx={node.w / 2} cy={0} r={4} fill="#1e293b" stroke="var(--sig-token)" strokeWidth={2} />
      <circle cx={node.w / 2} cy={56} r={4} fill="#1e293b" stroke="var(--sig-token)" strokeWidth={2} />
    </g>
  </g>
);

const RAIL = [
  { step: 0, name: 'brand', role: 'the root alias', note: 'names the system’s colour family' },
  { step: 1, name: 'primary', role: 'the semantic alias', note: 'points brand at a role' },
  { step: 2, name: 'foreground', role: 'text role', note: '→ indigo-50 · #eef2ff', swatch: '#eef2ff' },
  { step: 3, name: 'background', role: 'surface role', note: '→ indigo-600 · #4f46e5', swatch: '#4f46e5' },
];

export function TokenTrace() {
  const stageRef = useRef<HTMLDivElement>(null);
  const sigDots = useRef<Array<SVGCircleElement | null>>([]);
  const hoverRef = useRef<number | null>(null);
  const pinnedRef = useRef<number | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    /* One pulse per connector, each riding that edge's exact path (the curved
       branch included). A pulse is on-screen while the walk is crossing its own
       edge, so the light is always visible on the line, never over a card.
       Position is a user-space transform, so it stays exact at any scale. */

    const apply = () => {
      const rect = stage.getBoundingClientRect();
      const vh = window.innerHeight;
      // How far the stage has travelled across the viewport: 0 entering from
      // below, 1 leaving past the top. (A stage taller than the viewport must
      // not complete the walk before it is even centred.)
      const progress = clamp01((vh - rect.top) / (vh + rect.height));
      const override = hoverRef.current ?? pinnedRef.current;
      const traceP = override == null ? progress : RAMPS[override][1];

      stage.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => {
        const ramp = RAMPS[Number(el.dataset.step)];
        if (!ramp) return;
        const [s, e] = ramp;
        el.style.setProperty('--lit', clamp01((traceP - s) / (e - s)).toFixed(3));
      });

      const segs = stage.querySelectorAll<SVGPathElement>('.sig-seg-line');
      SEGMENTS.forEach((seg, i) => {
        const dot = sigDots.current[i];
        const path = segs[i];
        if (!dot || !path) return;
        const p = (traceP - seg.from) / (seg.to - seg.from);
        const visible = !reduced && p > 0.02 && p < 0.98;
        dot.style.opacity = visible ? '1' : '0';
        if (visible) {
          const pt = path.getPointAtLength(clamp01(p) * path.getTotalLength());
          dot.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
        }
      });
    };

    apply();
    window.addEventListener('scroll', apply, { passive: true });
    window.addEventListener('resize', apply);

    const api = {
      hover: (step: number | null) => { hoverRef.current = step; apply(); },
      pin: (step: number) => { pinnedRef.current = pinnedRef.current === step ? null : step; apply(); },
    };
    const cells = stage.querySelectorAll<HTMLElement>('[data-step][data-interactive]');
    const onEnter = (e: Event) => api.hover(Number((e.currentTarget as HTMLElement).dataset.step));
    const onLeave = () => api.hover(null);
    const onClick = (e: Event) => api.pin(Number((e.currentTarget as HTMLElement).dataset.step));
    cells.forEach((c) => {
      c.addEventListener('mouseenter', onEnter);
      c.addEventListener('mouseleave', onLeave);
      c.addEventListener('click', onClick);
    });

    if (reduced) stage.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => el.style.setProperty('--lit', '1'));

    return () => {
      window.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
      cells.forEach((c) => {
        c.removeEventListener('mouseenter', onEnter);
        c.removeEventListener('mouseleave', onLeave);
        c.removeEventListener('click', onClick);
      });
    };
  }, []);

  return (
    <section className="sig-trace" aria-label="Trace every token">
      <div className="sig-trace-head">
        <span className="sig-mono" style={{ color: 'var(--sig-cyan)' }}>Live token trace</span>
        <h2 className="sig-h2" style={{ marginTop: 18 }}>Watch a value <em>flow</em>.</h2>
        <p className="sig-thesis-sub" style={{ marginTop: 18 }}>
          A leaf token is never a hex code. It is an alias that points up the chain — <b style={{ color: 'var(--sig-ink)' }}>brand → primary → foreground | background</b> — until it lands on a swatch in the palette. Scroll, or hover the rail, and follow the light.
        </p>
      </div>

      <div ref={stageRef} className="sig-trace-stage">
        <div className="sig-trace-svg-wrap">
          <svg viewBox="0 40 950 260" preserveAspectRatio="xMidYMid meet" role="presentation" aria-hidden="true">

            <path className="sig-seg sig-seg-line" data-step="0" d="M230 178 H380" stroke="var(--sig-token)" strokeWidth={3} />
            <path className="sig-seg sig-seg-line" data-step="1" d="M550 178 C630 178 630 98 720 98" stroke="var(--sig-token)" strokeWidth={3} />
            <path className="sig-seg sig-seg-line" data-step="1" d="M550 178 C630 178 630 263 720 263" stroke="var(--sig-token)" strokeWidth={3} />

            {TRACE_NODES.map((n) => <TraceNode key={n.label} node={n} />)}
            {SEGMENTS.map((_, i) => (
              <circle key={`pulse-${i}`} ref={(el) => { sigDots.current[i] = el; }} r={5.5} fill="#fff" className="sig-trace-signal" aria-hidden="true" />
            ))}
          </svg>
        </div>

        <div className="sig-trace-rail" role="group" aria-label="Token chain — hover or click a step">
          {RAIL.map((c) => (
            <button key={c.step} type="button" className="sig-trace-cell" data-step={c.step} data-interactive>
              <b>{c.name}</b>
              <span>{c.role}</span>
              <span style={{ color: 'var(--sig-faint)' }}>{c.note}</span>
            </button>
          ))}
        </div>

        <div style={{ marginTop: 20 }} aria-hidden="true">
          <div className="sig-mono" style={{ color: 'var(--sig-faint)', marginBottom: 8 }}>Tailwind · indigo ramp · ringed: the two leaves</div>
          <div style={{ display: 'flex', gap: 4 }}>
            {INDIGO.map(([shade, hex]) => {
              const ringStep = shade === '50' ? 2 : shade === '600' ? 3 : undefined;
              return (
                <div
                  key={shade}
                  data-step={ringStep}
                  style={{
                    flex: 1, height: 34, borderRadius: 6, background: hex,
                    outline: ringStep ? '2px solid var(--sig-cyan)' : '1px solid rgba(255,255,255,.08)',
                    outlineOffset: ringStep ? -1 : 0,
                    opacity: 1,
                    transition: 'opacity .35s',
                  }}
                />
              );
            })}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }} className="sig-mono">
            <span style={{ color: 'var(--sig-faint)' }}>50</span>
            <span style={{ color: 'var(--sig-faint)' }}>950</span>
          </div>
        </div>
      </div>
    </section>
  );
}
