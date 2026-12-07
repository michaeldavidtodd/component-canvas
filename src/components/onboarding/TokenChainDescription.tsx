/** Matches the markdown renderer's inline code, so the tour and findings agree. */
const CODE_CLASSNAME = 'rounded-md bg-muted px-1 py-0.5 font-mono text-[0.85em] text-foreground';

/** The tokens step's description, set with inline code for the two token kinds. */
export const TokenChainDescription = () => (
  <>
    Demystify design tokens by testing different structures right on the canvas. Use <code className={CODE_CLASSNAME}>semantic</code> tokens for meaning and{' '}
    <code className={CODE_CLASSNAME}>literal</code> tokens for raw values like color, radius, and spacing; or assign aliases from a color palette.
  </>
);
