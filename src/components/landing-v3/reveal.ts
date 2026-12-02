import type { CSSProperties } from 'react';

const STEP_MS = 90;

/** Marks an element for the section's entrance, `step` stagger steps after the first. */
export function reveal(step: number) {
  return {
    'data-reveal': '',
    style: { '--reveal-delay': `${step * STEP_MS}ms` } as CSSProperties,
  };
}
