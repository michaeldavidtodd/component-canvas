import { useNavigate } from 'react-router-dom';
import { Link } from 'react-router-dom';

/* Closing: the call to action and the footer, set apart by a glow. */
export function ClosingSignal({ signedIn, onGuest }: { signedIn: boolean; onGuest: () => void }) {
  const navigate = useNavigate();

  return (
    <section className="sig-closing" aria-label="Get started">
      <div className="sig-closing-inner">
        <span className="sig-mono" style={{ color: 'var(--sig-cyan)' }}>Start the map</span>
        <h2 className="sig-h3" style={{ marginTop: 20 }}>
          Your system deserves<br />a <span className="sig-accent">living map</span>.
        </h2>
        <p className="sig-closing-sub">
          Spin up a new file and meet the starter plan — Button → Primary Button → Button Icon beside its brand → primary → foreground | background chain. Edit it, audit it, share it with the team.
        </p>
        <div className="sig-closing-cta">
          {signedIn
            ? <button type="button" className="sig-btn sig-btn-fill" onClick={() => navigate('/app')}>Open the map →</button>
            : <button type="button" className="sig-btn sig-btn-fill" onClick={() => navigate('/auth?mode=signup')}>Start free</button>}
          <button type="button" className="sig-btn sig-btn-ghost" onClick={onGuest}>Explore as guest</button>
        </div>

        <footer className="sig-foot">
          <span className="sig-mono">Component Canvas — modeled on Figma’s structure</span>
          <nav className="sig-foot-links" aria-label="Footer">
            <Link to="/roadmap">Roadmap</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/" data-textlink>Original version →</Link>
          </nav>
        </footer>
      </div>
    </section>
  );
}
