export interface SpotlightInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

export interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

/** `ring` is the element a step names; `hole` is the region kept clear of the scrim. */
export interface Box {
  ring: Rect;
  hole: Rect;
}

export interface Size {
  width: number;
  height: number;
}

export const VIEWPORT_MARGIN = 16;
const SPOTLIGHT_GAP = 16;

export const DEFAULT_PAD: SpotlightInsets = { top: 12, right: 12, bottom: 12, left: 12 };

const toRect = (rect: DOMRect | Rect): Rect => ({ top: rect.top, left: rect.left, width: rect.width, height: rect.height });

export const unionRects = (rects: Rect[]): Rect | null => {
  if (rects.length === 0) return null;
  const top = Math.min(...rects.map((rect) => rect.top));
  const left = Math.min(...rects.map((rect) => rect.left));
  const right = Math.max(...rects.map((rect) => rect.left + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.top + rect.height));
  return { top, left, width: right - left, height: bottom - top };
};

export const inflateRect = (rect: Rect, pad: Partial<SpotlightInsets> = {}): Rect => {
  const top = pad.top ?? DEFAULT_PAD.top;
  const right = pad.right ?? DEFAULT_PAD.right;
  const bottom = pad.bottom ?? DEFAULT_PAD.bottom;
  const left = pad.left ?? DEFAULT_PAD.left;
  return {
    top: rect.top - top,
    left: rect.left - left,
    width: rect.width + left + right,
    height: rect.height + top + bottom,
  };
};

export const sameRect = (a: Rect | null, b: Rect | null): boolean => {
  if (!a || !b) return a === b;
  return (
    Math.abs(a.top - b.top) < 0.5 &&
    Math.abs(a.left - b.left) < 0.5 &&
    Math.abs(a.width - b.width) < 0.5 &&
    Math.abs(a.height - b.height) < 0.5
  );
};

export const sameBox = (a: Box | null, b: Box | null): boolean =>
  (a === null && b === null) || (!!a && !!b && sameRect(a.ring, b.ring) && sameRect(a.hole, b.hole));

/**
 * Bounding box of every visible element matching a selector; unioned, so a
 * whole type can be framed at once. Off-screen nodes are still rendered by
 * React Flow, and unioning them with the visible ones would frame the whole
 * project instead of what is on screen.
 */
export const measureSelector = (selector: string): Rect | null => {
  const elements = Array.from(document.querySelectorAll<HTMLElement>(selector));
  const rects = elements
    .filter((element) => element.getClientRects().length > 0)
    .map((element) => toRect(element.getBoundingClientRect()))
    .filter((rect) => rect.width > 1 && rect.height > 1)
    .filter(
      (rect) =>
        rect.left < window.innerWidth &&
        rect.top < window.innerHeight &&
        rect.left + rect.width > 0 &&
        rect.top + rect.height > 0,
    );
  return unionRects(rects);
};

/**
 * Place the panel in the largest free band around the spotlight: above or below
 * the hole when either has room, otherwise beside it, otherwise pinned to the
 * bottom edge of the viewport. Every result stays inside the viewport.
 */
export const placePanel = (hole: Rect | null, size: Size, viewport: Size): { top: number; left: number } => {
  const maxLeft = Math.max(VIEWPORT_MARGIN, viewport.width - size.width - VIEWPORT_MARGIN);
  const maxTop = Math.max(VIEWPORT_MARGIN, viewport.height - size.height - VIEWPORT_MARGIN);
  const clampLeft = (left: number) => Math.min(Math.max(left, VIEWPORT_MARGIN), maxLeft);
  const clampTop = (top: number) => Math.min(Math.max(top, VIEWPORT_MARGIN), maxTop);

  if (!hole) {
    return { left: clampLeft((viewport.width - size.width) / 2), top: clampTop((viewport.height - size.height) / 2) };
  }

  const spaceAbove = hole.top - SPOTLIGHT_GAP - VIEWPORT_MARGIN;
  const spaceBelow = viewport.height - (hole.top + hole.height) - SPOTLIGHT_GAP - VIEWPORT_MARGIN;

  if (size.height <= spaceAbove || size.height <= spaceBelow) {
    const above = spaceAbove >= spaceBelow;
    return {
      left: clampLeft(hole.left + hole.width / 2 - size.width / 2),
      top: clampTop(above ? hole.top - SPOTLIGHT_GAP - size.height : hole.top + hole.height + SPOTLIGHT_GAP),
    };
  }

  const spaceRight = viewport.width - (hole.left + hole.width) - SPOTLIGHT_GAP - VIEWPORT_MARGIN;
  const spaceLeft = hole.left - SPOTLIGHT_GAP - VIEWPORT_MARGIN;

  if (size.width <= spaceRight || size.width <= spaceLeft) {
    const right = spaceRight >= spaceLeft;
    return {
      left: clampLeft(right ? hole.left + hole.width + SPOTLIGHT_GAP : hole.left - SPOTLIGHT_GAP - size.width),
      top: clampTop(hole.top + hole.height / 2 - size.height / 2),
    };
  }

  return { left: clampLeft((viewport.width - size.width) / 2), top: clampTop(viewport.height - size.height - VIEWPORT_MARGIN) };
};
