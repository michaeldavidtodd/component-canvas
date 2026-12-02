import { Link, useNavigate } from 'react-router-dom';
import { HeroCanvas } from '@/components/landing/HeroCanvas';
import '@/components/landing/landing.css';

/* The v3 hero uses the product's own canvas — the same React Flow surface, node
   cards and edges as the live app (and the current landing hero) — rather than a
   drawing of it. The copy keeps the left; the real starter plan is framed in the
   right band by the canvas itself (see heroFit). */

export function HeroV3({ signedIn, onGuest }: { signedIn: boolean; onGuest: () => void }) {
  const navigate = useNavigate();

  return (
    <section className="unt-hero" aria-label="Component Canvas — introduction">
      <div className="unt-hero-glow a" aria-hidden="true" />
      <div className="unt-hero-glow b" aria-hidden="true" />
      <div className="unt-hero-canvas"><HeroCanvas /></div>

      <header className="unt-top">
        <Link to="/" className="unt-brand" aria-label="Component Canvas — home">
          <span className="unt-mark" aria-hidden="true"><i /><i /><i /><i /></span>
          <b>Component Canvas</b>
        </Link>
        <nav className="unt-top-links" aria-label="Top">
          <Link to="/roadmap">Roadmap</Link>
          {signedIn
            ? <Link to="/app" className="unt-cta-pill">Open app →</Link>
            : <Link to="/auth" className="unt-cta-pill">Sign in</Link>}
        </nav>
      </header>

      <div className="unt-hero-inner">
        <div className="unt-hero-copy">
          <span className="unt-eyebrow unt-mono"><span className="unt-dot" />Design-system planning</span>
          <h1 className="unt-h1 lp-page-title">Untangle your <span className="unt-accent">design system</span>.</h1>
          <p className="unt-hero-sub">
            Plan color ramps and token structures, then see exactly which components they resolve into — your whole system on one map.
          </p>
          <div className="unt-hero-cta">
            {signedIn
              ? <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/app')}>Open the map →</button>
              : <button type="button" className="unt-btn unt-btn-fill" onClick={() => navigate('/auth?mode=signup')}>Start free</button>}
            <button type="button" className="unt-btn unt-btn-ghost" onClick={onGuest}>See it live</button>
          </div>
          <p className="unt-hero-note unt-mono">Desktop app · coming soon</p>
        </div>
      </div>
    </section>
  );
}
