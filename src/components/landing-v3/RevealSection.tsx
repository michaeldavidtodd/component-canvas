import { useState, type ReactNode } from 'react';
import { useInViewOnce } from '@/components/landing/useInViewOnce';

/* A section that assembles as the page scrolls to it.

   Scrolling down the page, each section arrives as a sequence rather than as a
   block: its heading group first, then whatever the section is actually made of
   — the seam chips, the three pillar cards, the actions. Children marked with
   reveal(step) rise into place in that order, one step apart (90 ms, see
   reveal.ts); the motion itself lives in v3.css so every section moves the same
   way.

   The trigger is the same one-shot in-view check the untangle map uses: a
   visitor who jumps past a section still gets it (see useInViewOnce), and
   nothing replays on the way back up. Focus also reveals — a keyboard visitor
   can reach the closing actions before the section has been scrolled to, and a
   control waiting out a stagger must never be invisible under the caret. */

export function RevealSection({
  className,
  label,
  children,
}: {
  className: string;
  label: string;
  children: ReactNode;
}) {
  const { ref, on } = useInViewOnce<HTMLElement>(0.2);
  const [focused, setFocused] = useState(false);
  const revealed = on || focused;

  return (
    <section
      ref={ref}
      data-section-reveal=""
      aria-label={label}
      className={revealed ? `${className} is-revealed` : className}
      onFocusCapture={() => setFocused(true)}
    >
      {children}
    </section>
  );
}
