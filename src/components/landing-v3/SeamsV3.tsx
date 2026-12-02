/* The page's strongest statement, placed first after the hero: the product's
   value is making the seams of a design system visible while they're cheap to
   change. The three examples are the actual kinds of breakage. */
export function SeamsV3() {
  return (
    <section className="unt-section unt-seams" aria-label="Why it matters">
      <div className="unt-wrap">
        <span className="unt-kicker unt-mono">Why it matters</span>
        <h2 className="unt-h2">Systems don’t fail in the components. They fail in the <em>seams</em>.</h2>
        <p className="unt-lede">
          The variant nobody documented. The alias that points nowhere. The hierarchy three teams remember three ways.{' '}
          <strong>Component Canvas makes the seams visible</strong> while changing them is still cheap — before a wrong
          structure gets built, adopted, and defended.
        </p>
        <div className="unt-seams-list">
          <span className="unt-seam-chip">The variant nobody documented</span>
          <span className="unt-seam-chip">The alias that points nowhere</span>
          <span className="unt-seam-chip">The hierarchy three teams remember three ways</span>
        </div>
      </div>
    </section>
  );
}
