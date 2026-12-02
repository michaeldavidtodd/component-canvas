import { Link, useNavigate } from 'react-router-dom';

export function ClosingV3({ signedIn, onGuest }: { signedIn: boolean; onGuest: () => void }) {
  const navigate = useNavigate();
  return (
    <section className="unt-close" aria-label="Get started">
      <div className="unt-close-inner">
        <span className="unt-kicker unt-mono">Start the map</span>
        <h2 className="unt-h3">Untangle it while it’s still <span className="unt-accent">cheap</span>.</h2>
        <p className="unt-close-sub">
          Spin up a new file and meet the starter plan — Button → Primary Button → Button Icon beside its brand → primary →
          foreground | background chain. Edit it, audit it, share it with the team.
        </p>
        <div className="unt-close-cta">
          {signedIn
            ? <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/app')}>Open the map →</button>
            : <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/auth?mode=signup')}>Start free</button>}
          <button type="button" className="unt-btn unt-btn-ghost" onClick={onGuest}>Explore as guest</button>
        </div>
        <footer className="unt-foot">
          <span className="unt-mono">Component Canvas — modeled on Figma’s structure</span>
          <nav className="unt-foot-links" aria-label="Footer">
            <Link to="/roadmap">Roadmap</Link>
            <Link to="/privacy">Privacy</Link>
            <Link to="/v2" data-textlink>Previous version →</Link>
          </nav>
        </footer>
      </div>
    </section>
  );
}
