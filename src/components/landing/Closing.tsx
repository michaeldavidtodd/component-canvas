import { Link, useNavigate } from 'react-router-dom';
import { RevealSection } from './RevealSection';
import { reveal } from './reveal';

export function Closing({ signedIn, onGuest }: { signedIn: boolean; onGuest: () => void }) {
  const navigate = useNavigate();
  return (
    <RevealSection className="unt-close" label="Get started">
      <div className="unt-close-inner">
        <span className="unt-kicker unt-mono" {...reveal(0)}>Start the map</span>
        <h2 className="unt-h3 lp-page-title" {...reveal(1)}>Untangle it while it’s still <span className="unt-accent">cheap</span>.</h2>
        <p className="unt-close-sub" {...reveal(2)}>
          Spin up a new project and meet its sample structure: Button → Primary Button → Button Icon beside its brand →
          primary → foreground | background chain. Edit it, audit it, share it with the team.
        </p>
        <div className="unt-close-cta" {...reveal(3)}>
          {signedIn
            ? <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/app')}>Start planning →</button>
            : <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/auth?mode=signup')}>Start free</button>}
          <button type="button" className="unt-btn unt-btn-ghost" onClick={onGuest}>See it live</button>
        </div>
        <footer className="unt-foot" {...reveal(4)}>
          <span className="unt-mono">Component Canvas, modeled on Figma’s structure</span>
          <nav className="unt-foot-links" aria-label="Footer">
            <Link to="/roadmap">Roadmap</Link>
            <Link to="/docs">Docs</Link>
            <Link to="/privacy">Privacy</Link>
          </nav>
          <a className="unt-mono" href="https://michaeldtodd.com" target="_blank" rel="noopener noreferrer">Created by Pixel Uiz, aka Michael David Todd</a>
        </footer>
      </div>
    </RevealSection>
  );
}
