import { RevealSection } from './RevealSection';
import { reveal } from './reveal';

/* The page's strongest statement, placed first after the hero: the product's
   value is making the seams of a design system visible while they're cheap to
   change. The three examples are the actual kinds of breakage. */
const SEAMS = [
  'The variant nobody documented',
  'The alias that points nowhere',
  'The hierarchy three teams remember three ways',
];

export function SeamsV3() {
  return (
    <RevealSection className="unt-section unt-seams" label="Why it matters">
      <div className="unt-wrap">
        <span className="unt-kicker unt-mono" {...reveal(0)}>Why it matters</span>
        <h2 className="unt-h2 lp-page-title" {...reveal(1)}>Systems don’t fail in the components. They fail in the <em>seams</em>.</h2>
        <p className="unt-lede" {...reveal(2)}>
          The variant nobody documented. The alias that points nowhere. The hierarchy three teams remember three ways.{' '}
          <strong>Component Canvas makes the seams visible</strong> while changing them is still cheap — before a wrong
          structure gets built, adopted, and defended.
        </p>
        <div className="unt-seams-list">
          {SEAMS.map((seam, i) => (
            <span className="unt-seam-chip" key={seam} {...reveal(3 + i)}>{seam}</span>
          ))}
        </div>
      </div>
    </RevealSection>
  );
}
