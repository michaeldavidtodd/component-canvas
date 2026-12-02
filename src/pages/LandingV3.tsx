import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { HeroV3 } from '@/components/landing-v3/HeroV3';
import { SeamsV3 } from '@/components/landing-v3/SeamsV3';
import { PillarsV3 } from '@/components/landing-v3/PillarsV3';
import { UntangleV3 } from '@/components/landing-v3/UntangleV3';
import { ClosingV3 } from '@/components/landing-v3/ClosingV3';
import { SkipLink } from '@/components/SkipLink';
import '@/components/landing-v3/v3.css';

/* v3 homepage. The narrative is built around one takeaway: Component Canvas
   untangles the relationships in a design system — color ramps, token
   structures, and how they map back to components. The seams statement leads
   immediately after the hero. */

const LandingV3 = () => {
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
    <div className="unt dark">
      <div ref={progressRef} className="unt-progress" aria-hidden="true"><i /></div>
      <SkipLink targetId="unt-main">Skip to content</SkipLink>
      <main id="unt-main" tabIndex={-1} className="focus:outline-hidden">
        <HeroV3 signedIn={signedIn} onGuest={handleGuest} />
        <SeamsV3 />
        <PillarsV3 />
        <UntangleV3 />
        <ClosingV3 signedIn={signedIn} onGuest={handleGuest} />
      </main>
    </div>
  );
};

export default LandingV3;
