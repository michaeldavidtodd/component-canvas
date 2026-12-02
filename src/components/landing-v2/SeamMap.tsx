import { useEffect, useRef, useState } from 'react';

/* "Every edge is a decision": editorial steps on the left, a sticky mini-map on
   the right that lights each connection as the matching step crosses the fold.
   The map is the starter plan's component tree — Button → Primary Button →
   Button Icon — drawn in the same type colours as the product.

   As elsewhere: the node's translation is on an outer <g>, the lit state on an
   inner <g>, so the CSS transform never cancels the SVG positioning. */

const STEPS = [
  {
    n: '01',
    title: 'A main component is the root.',
    body: 'Button is the system’s anchor — the one card every variant hangs from. Name it, describe it, and everything beneath inherits its meaning.',
    lit: ['button'],
    kind: 'anchor',
  },
  {
    n: '02',
    title: 'A variant hangs off its main.',
    body: 'Primary Button maps the roles the main owns — background and foreground — onto tokens. The violet edge is the one connection that always means “is-a”.',
    lit: ['primary-btn', 'e-main-variant'],
    kind: 'connection',
  },
  {
    n: '03',
    title: 'A sub-component lives inside.',
    body: 'Button Icon sits inside the variant it serves. The grey edge says containment, not hierarchy — it is not an “is-a”, and the map keeps it distinct.',
    lit: ['icon', 'e-variant-sub'],
    kind: 'connection',
  },
];

interface SeamNodeDef { id: string; label: string; tag: string; color: string; ink: string; x: number; y: number; }

const SEAM_NODES: SeamNodeDef[] = [
  { id: 'button', label: 'Button', tag: 'Main component', color: '#8d5cff', ink: '#c3b0ff', x: 90, y: 30 },
  { id: 'primary-btn', label: 'Primary Button', tag: 'Variant', color: '#29c2ff', ink: '#66d4ff', x: 90, y: 118 },
  { id: 'icon', label: 'Button Icon', tag: 'Sub component', color: '#00e67a', ink: '#4cf2a8', x: 90, y: 208 },
];

const SeamNode = ({ node, lit }: { node: SeamNodeDef; lit: boolean }) => (
  <g transform={`translate(${node.x}, ${node.y})`}>
    <g className={`sig-node${lit ? ' is-lit' : ''}`}>
      <rect width={200} height={54} rx={8} fill="#1e293b" stroke={node.color} strokeWidth={2} />
      <rect x={4} y={4} width={192} height={2} rx={1} fill={node.color} />
      <text x={12} y={20} fill={node.ink} style={{ fontSize: 9.5, letterSpacing: '.06em', fontFamily: 'Inter, system-ui, sans-serif' }}>{node.tag}</text>
      <text x={12} y={41} fill="#f1f5f9" style={{ fontSize: 14, fontWeight: 600, fontFamily: 'Inter, system-ui, sans-serif' }}>{node.label}</text>
      <circle cx={100} cy={0} r={4} fill="#1e293b" stroke={node.color} strokeWidth={2} />
      <circle cx={100} cy={54} r={4} fill="#1e293b" stroke={node.color} strokeWidth={2} />
    </g>
  </g>
);

export function SeamMap() {
  const [active, setActive] = useState(0);
  const stepRefs = useRef<Array<HTMLElement | null>>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { rootMargin: '-38% 0px -38% 0px' },
    );
    stepRefs.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const lit = new Set(STEPS[active]?.lit ?? []);

  return (
    <section className="sig-seams" aria-label="How nodes connect">
      <div className="sig-seams-head">
        <span className="sig-mono" style={{ color: 'var(--sig-cyan)' }}>How nodes connect</span>
        <h2 className="sig-h2" style={{ marginTop: 18 }}>Every edge is a <em>decision</em>.</h2>
        <p className="sig-thesis-sub" style={{ marginTop: 18 }}>
          A connection in Component Canvas is never decorative — it declares a relationship. Three edges carry the starter plan, and each one means something the others do not.
        </p>
      </div>

      <div className="sig-seams-grid">
        <div className="sig-seam-steps">
          {STEPS.map((step, i) => (
            <article
              key={step.n}
              ref={(el) => { stepRefs.current[i] = el; }}
              data-index={i}
              className={`sig-seam-step${active === i ? ' is-active' : ''}`}
            >
              <span className="sig-step-n">{step.n} — {step.kind}</span>
              <h3>{step.title}</h3>
              <p>{step.body}</p>
            </article>
          ))}
        </div>

        <div className="sig-seam-network" aria-hidden="true">
          <div className="sig-net-cap">starter plan · component tree</div>
          <svg viewBox="0 0 380 292" preserveAspectRatio="xMidYMid meet" role="presentation">
            <path className={`sig-edge${lit.has('e-main-variant') ? ' is-lit' : ''}`} d="M190 84 V118" pathLength={1} stroke="#8d5cff" strokeWidth={2.4} style={{ color: '#8d5cff' }} />
            <path className={`sig-edge${lit.has('e-variant-sub') ? ' is-lit' : ''}`} d="M190 172 V208" pathLength={1} stroke="#6f7994" strokeWidth={2.2} style={{ color: '#8b95ad' }} />
            {SEAM_NODES.map((n) => <SeamNode key={n.id} node={n} lit={lit.has(n.id)} />)}
          </svg>
        </div>
      </div>
    </section>
  );
}
