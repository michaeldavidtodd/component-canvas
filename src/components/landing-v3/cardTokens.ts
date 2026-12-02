/** Shared colours and swatches for the v3 marketing diagrams. */
export type NodeKind = 'main' | 'variant' | 'sub' | 'token';

export const COLORS: Record<NodeKind, { fill: string; ink: string }> = {
  main: { fill: '#8d5cff', ink: '#c3b0ff' },
  variant: { fill: '#29c2ff', ink: '#66d4ff' },
  sub: { fill: '#00e67a', ink: '#4cf2a8' },
  token: { fill: '#f5b800', ink: '#ffd24d' },
};

export const INDIGO: Array<[string, string]> = [
  ['50', '#eef2ff'], ['100', '#e0e7ff'], ['200', '#c7d2fe'], ['300', '#a5b4fc'], ['400', '#818cf8'],
  ['500', '#6366f1'], ['600', '#4f46e5'], ['700', '#4338ca'], ['800', '#3730a3'], ['900', '#312e81'], ['950', '#1e1b4b'],
];
