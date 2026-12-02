import { useLayoutEffect, useRef, useState, type CSSProperties, type RefObject } from 'react';
import {
  BaseEdge,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  getBezierPath,
  useNodes,
  useReactFlow,
  type Edge,
  type EdgeProps,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import { ComponentNode } from '@/components/nodes/ComponentNode';
import { createStarterDocument } from '@/lib/initial-elements';
import type { ComponentNodeData } from '@/types/component';
import { INDIGO } from './cardTokens';

/* The "end to end" stage is the real canvas again — the same ComponentNode cards
   the hero and the app draw — arranged into the three columns the story needs:
   the indigo ramp, the semantic chain, and the variant whose Colors rows the
   leaves feed. The leaf→role connectors are real edges that end on invisible
   handles measured onto each role row, so a token visibly resolves into the
   exact line it fills, not into the card's side. */

const STARTER = createStarterDocument();

/** Where each plan card sits in the story's three columns (ramp, tokens, component). */
const POSITIONS: Record<string, { x: number; y: number }> = {
  '20': { x: 250, y: 46 }, // brand
  '21': { x: 250, y: 265 }, // primary — centred on the fork it feeds
  '22': { x: 560, y: 150 }, // foreground
  '23': { x: 560, y: 330 }, // background
  '2': { x: 880, y: 170 }, // Primary Button
};

/** The chain the diagram draws; the Button→variant and variant→icon edges stay out. */
const CHAIN_EDGE_IDS = new Set(['e20-21', 'e21-22', 'e21-23']);

/** Cards that need an anchor beyond the real card's top/bottom handles. */
const STORY_NODE_TYPES: Record<string, string> = { '2': 'variant', '21': 'fork', '22': 'leaf', '23': 'leaf' };

/** The fork leaves the alias chain sideways, so it fans into the leaves' left edges. */
const FORK_HANDLES: Record<string, { sourceHandle: string; targetHandle: string }> = {
  'e21-22': { sourceHandle: 'out', targetHandle: 'in' },
  'e21-23': { sourceHandle: 'out', targetHandle: 'in' },
};

const TOKEN_GOLD = 'hsl(var(--component-token))';

/* Side anchors wear the same dot as the real top/bottom handles, tinted by the
   gold edge they carry — so the visible handle sits where the edge connects. */
const GOLD_HANDLE = { '--handle-color': TOKEN_GOLD } as CSSProperties;
const HANDLE_DOT = 'w-3! h-3! !bg-border';

/* The story reads top-down — foreground above background — so the diagram's
   variant lists its roles in that order and each leaf's connector runs parallel
   to its sibling instead of crossing it. */
const STORY_VARIANT_COLORS = [
  { role: 'foreground' as const, tokenId: '22' },
  { role: 'background' as const, tokenId: '23' },
];

/* Button and Button Icon stay in the document but hidden: the variant reads its
   "Button /" breadcrumb from the parent node, and the leaves resolve their
   swatches through the hidden palette — the same trick the hero's canvas uses. */
const DOCUMENT_NODES: Node<ComponentNodeData>[] = [
  ...STARTER.palette.nodes.map((node) => ({ ...node, hidden: true })),
  ...STARTER.plan.nodes.map((node) => ({
    ...node,
    hidden: node.id === '1' || node.id === '3',
    position: POSITIONS[node.id] ?? node.position,
    type: STORY_NODE_TYPES[node.id] ?? node.type,
    data: node.id === '2' ? { ...node.data, variantColors: STORY_VARIANT_COLORS } : node.id === '22' || node.id === '23' ? { ...node.data, maxWidth: 240 } : node.data,
  })),
  { id: 'ramp', type: 'ramp', position: { x: 0, y: 30 }, data: { label: 'Indigo ramp', componentType: 'token', description: '' } },
  { id: 'lab-tokens', type: 'label', position: { x: 250, y: 0 }, data: { label: 'SEMANTIC TOKENS', componentType: 'token', description: '' } },
  { id: 'lab-comp', type: 'label', position: { x: 880, y: 0 }, data: { label: 'COMPONENT', componentType: 'token', description: '' } },
];

const DOCUMENT_EDGES: Edge[] = [
  ...STARTER.plan.edges
    .filter((edge) => CHAIN_EDGE_IDS.has(edge.id))
    .map((edge) => ({ ...edge, type: 'unt', ...(FORK_HANDLES[edge.id] ?? {}) })),
  // A leaf resolves into the exact Colors row its role names.
  { id: 'e22-fg', source: '22', sourceHandle: 'out', target: '2', targetHandle: 'role-foreground', type: 'unt', style: { stroke: TOKEN_GOLD } },
  { id: 'e23-bg', source: '23', sourceHandle: 'out', target: '2', targetHandle: 'role-background', type: 'unt', style: { stroke: TOKEN_GOLD } },
];

/** Each light starts after the edge before it in the trace, so the story reads in order. */
const PULSE_DELAYS: Record<string, number> = { 'e20-21': 0, 'e21-22': 600, 'e21-23': 1000, 'e22-fg': 1600, 'e23-bg': 2000 };

/** The app's edge minus its chrome, with a light travelling along it after arrival. */
function UntEdge(props: EdgeProps) {
  const [edgePath] = getBezierPath(props);
  const delay = PULSE_DELAYS[props.id] ?? 0;
  return (
    <>
      <BaseEdge path={edgePath} pathLength={1} className="unt-edge-base" style={props.style} />
      <path d={edgePath} pathLength={1} fill="none" className="unt-edge-pulse" style={{ ...props.style, animationDelay: `${delay}ms` }} />
    </>
  );
}

/** The branching alias: its children hang off its right edge, not below it. */
function ForkNode(props: NodeProps<Node<ComponentNodeData>>) {
  return (
    <>
      <ComponentNode {...props} />
      <Handle id="out" type="source" position={Position.Right} className={HANDLE_DOT} style={GOLD_HANDLE} />
    </>
  );
}

/** A token leaf: fed from its left edge, resolving out of its right edge. */
function LeafNode(props: NodeProps<Node<ComponentNodeData>>) {
  return (
    <>
      <ComponentNode {...props} />
      <Handle id="in" type="target" position={Position.Left} className={HANDLE_DOT} style={GOLD_HANDLE} />
      <Handle id="out" type="source" position={Position.Right} className={HANDLE_DOT} style={GOLD_HANDLE} />
    </>
  );
}

/**
 * The variant with an invisible target anchor on each Colors row. The rows are
 * found by their data-color-role attribute and measured after the card has
 * laid itself out, so a leaf's connector lands on the role it feeds.
 */
function VariantNode(props: NodeProps<Node<ComponentNodeData>>) {
  const ref = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<Array<{ id: string; top: number }>>([]);

  useLayoutEffect(() => {
    const root = ref.current;
    if (!root) return;
    const measure = () => {
      const box = root.getBoundingClientRect();
      const next = Array.from(root.querySelectorAll<HTMLElement>('[data-color-role]')).map((row) => {
        const rect = row.getBoundingClientRect();
        return { id: `role-${(row.dataset.colorRole ?? '').toLowerCase()}`, top: rect.top - box.top + rect.height / 2 };
      });
      setRows((current) =>
        current.length === next.length && current.every((row, i) => row.id === next[i].id && Math.abs(row.top - next[i].top) < 0.5) ? current : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} className="unt-role-node">
      <ComponentNode {...props} />
      {rows.map((row) => (
        <Handle key={row.id} id={row.id} type="target" position={Position.Left} className={HANDLE_DOT} style={{ ...GOLD_HANDLE, top: row.top }} />
      ))}
    </div>
  );
}

/** The ramp column: the shades the leaves import, with the two used ones ringed. */
function RampNode() {
  return (
    <div className="unt-ramp">
      <span className="unt-ramp-head unt-mono">INDIGO RAMP</span>
      {INDIGO.map(([shade, hex], index) => {
        const ring = index === 0 || index === 6;
        return (
          <div key={shade} className={`unt-ramp-row${ring ? ' is-ring' : ''}`}>
            <span className="unt-ramp-swatch" style={{ backgroundColor: hex }} aria-hidden="true" />
            <b className="unt-mono">{shade}</b>
            {ring && <em className="unt-mono">→ {index === 0 ? 'foreground' : 'background'}</em>}
          </div>
        );
      })}
    </div>
  );
}

function LabelNode(props: NodeProps<Node<ComponentNodeData>>) {
  return <div className="unt-col-label unt-mono">{props.data.label}</div>;
}

const NODE_TYPES = { component: ComponentNode, fork: ForkNode, leaf: LeafNode, variant: VariantNode, ramp: RampNode, label: LabelNode };
const EDGE_TYPES = { unt: UntEdge };

export function UntangleCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  return (
    <div className="unt-untangle-canvas dark" aria-hidden="true" ref={containerRef}>
      <ReactFlowProvider>
        <StoryFlow containerRef={containerRef} />
      </ReactFlowProvider>
    </div>
  );
}

/**
 * The canvas, sized to its pane instead of fitView'd inside it. fitView re-runs
 * only once and recentres the content, so its translate pushes the diagram past
 * the pane edges (the wrapper clips overflow) whenever the pane isn't the size
 * it measured. This fit is pane-aligned: the diagram's top-left sits at the
 * pane's top-left — identity transform when it fits, scaled down when the pane
 * is smaller, and re-run on every resize so nothing is ever cut off. Bounds
 * come from the rendered node cards: hidden plan/palette cards take no space
 * and this version of React Flow keeps measured sizes out of the public nodes.
 */
function StoryFlow({ containerRef }: { containerRef: RefObject<HTMLDivElement | null> }) {
  const instance = useReactFlow();
  const nodes = useNodes();

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const fit = () => {
      const box = el.getBoundingClientRect();
      const vp = instance.getViewport();
      if (!(box.width > 0) || !(box.height > 0) || !(vp.zoom > 0)) return;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      el.querySelectorAll<HTMLElement>('.react-flow__node').forEach((nodeEl) => {
        const r = nodeEl.getBoundingClientRect();
        if (!(r.width > 0) || !(r.height > 0)) return;
        const x0 = (r.left - box.left - vp.x) / vp.zoom;
        const y0 = (r.top - box.top - vp.y) / vp.zoom;
        minX = Math.min(minX, x0);
        minY = Math.min(minY, y0);
        maxX = Math.max(maxX, x0 + r.width / vp.zoom);
        maxY = Math.max(maxY, y0 + r.height / vp.zoom);
      });
      if (!(maxX > minX) || !(maxY > minY)) return;
      const zoom = Math.min(box.width / (maxX - minX), box.height / (maxY - minY), 1);
      instance.setViewport({ x: -minX * zoom, y: -minY * zoom, zoom });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    document.fonts?.ready.then(fit).catch(() => undefined);
    return () => observer.disconnect();
  }, [instance, nodes, containerRef]);

  return (
    <ReactFlow
      nodes={DOCUMENT_NODES}
      edges={DOCUMENT_EDGES}
      nodeTypes={NODE_TYPES}
      edgeTypes={EDGE_TYPES}
      nodesDraggable={false}
      nodesConnectable={false}
      elementsSelectable={false}
      nodesFocusable={false}
      edgesFocusable={false}
      panOnDrag={false}
      panOnScroll={false}
      zoomOnScroll={false}
      zoomOnPinch={false}
      zoomOnDoubleClick={false}
      preventScrolling={false}
      className="bg-canvas"
    />
  );
}
