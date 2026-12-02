import { UntangleCanvas } from './UntangleCanvas';
import { RevealSection } from './RevealSection';
import { reveal } from './reveal';

/* The centrepiece: one system, untangled. A ramp swatch resolves into a token,
   the token fills a component role, and the role resolves back to a swatch —
   drawn on the real canvas, in three columns (ramp, tokens, component), with
   each leaf's connector landing on the exact Colors row it feeds. */

export function Untangle() {
  return (
    <RevealSection className="unt-section unt-untangle" label="Untangle one relationship">
      <div className="unt-wrap">
        <div className="unt-untangle-head">
          <span className="unt-kicker unt-mono" {...reveal(0)}>See it end to end</span>
          <h2 className="unt-h2 lp-page-title" {...reveal(1)}>Every role, traced back to the <em>swatch</em> it came from.</h2>
          <p className="unt-lede" {...reveal(2)}>
            A component role is only as good as the chain behind it. Here is one sample structure: the indigo ramp, the token
            alias chain, and the variant whose colour roles resolve back to those tokens.
          </p>
        </div>

        <UntangleCanvas />
        <p className="unt-untangle-caption unt-mono">Ramp → token → role · all editable, all on one map</p>
      </div>
    </RevealSection>
  );
}
