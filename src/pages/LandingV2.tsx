import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { ConstellationHero } from '@/components/landing-v2/ConstellationHero';
import { SeamMap } from '@/components/landing-v2/SeamMap';
import { TokenTrace } from '@/components/landing-v2/TokenTrace';
import { ClosingSignal } from '@/components/landing-v2/ClosingSignal';
import { SkipLink } from '@/components/SkipLink';
import '@/components/landing-v2/signal.css';

/* A separate, more dramatic homepage version: the network assembles, a light
   flows through the token chain, and the copy arrives after. Same surface,
   fonts and node colours as the marketing landing — a different story. */

const LandingV2 = () => {
  const { user, isAnonymous, switchToAnonymous, loading } = useAuth();
  const navigate = useNavigate();
  const signedIn = !!user && !isAnonymous;
  const progressRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prevBg = document.body.style.backgroundColor;
    const prevScroll = document.documentElement.style.scrollbarColor;
    document.body.style.backgroundColor = '#05070f';
    document.documentElement.style.scrollbarColor = '#26304e #05070f';
    return () => {
      document.body.style.backgroundColor = prevBg;
      document.documentElement.style.scrollbarColor = prevScroll;
    };
  }, []);

  useEffect(() => {
    const bar = progressRef.current;
    if (!bar) return;
    const apply = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      bar.style.setProperty('--p', p.toFixed(4));
    };
    apply();
    window.addEventListener('scroll', apply, { passive: true });
    window.addEventListener('resize', apply);
    return () => {
      window.removeEventListener('scroll', apply);
      window.removeEventListener('resize', apply);
    };
  }, []);

  const handleGuest = () => {
    switchToAnonymous();
    navigate('/app');
  };

  return (
    <div className="sig">
      <div ref={progressRef} className="sig-progress" aria-hidden="true"><i /></div>
      <SkipLink targetId="sig-main">Skip to content</SkipLink>
      <main id="sig-main" tabIndex={-1} className="focus:outline-hidden">
        <ConstellationHero signedIn={signedIn} onGuest={handleGuest} />

        <section className="sig-thesis" aria-label="The problem">
          <div className="sig-thesis-inner">
            <h2 className="sig-h2">Systems don’t fail in the components. They fail in the <em>seams</em>.</h2>
            <p className="sig-thesis-sub">
              The variant nobody documented. The alias that points nowhere. The hierarchy three teams remember three ways. <strong>Component Canvas makes the seams visible</strong> while changing them is still cheap — before a wrong structure gets built, adopted, and defended.
            </p>
          </div>
        </section>

        <SeamMap />
        <TokenTrace />
        <ClosingSignal signedIn={signedIn} onGuest={handleGuest} />
      </main>
    </div>
  );
};

export default LandingV2;
