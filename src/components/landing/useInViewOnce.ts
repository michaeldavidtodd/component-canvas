import { useCallback, useEffect, useRef, useState } from 'react';

/*
 * One-shot in-view trigger for diagram entrances.
 *
 * A block the visitor jumped past counts as seen: it was in view on the way by,
 * even if no frame caught it there, and leaving a diagram blank behind them —
 * after a scrollbar drag or a restored scroll position — reads as broken. An
 * IntersectionObserver cannot see that case (it only reports threshold
 * crossings, and a jump from below the viewport to above it crosses none), so
 * the check is read from the box directly: the share of the element on screen,
 * or a box that now sits above the viewport.
 *
 * An optional extraRef receives the same element — stages pass one so a sibling
 * (the token trace) can watch the well without owning the reveal trigger.
 */
export function useInViewOnce<T extends HTMLElement>(threshold = 0.3, extraRef?: { current: T | null }) {
        const ref = useRef<T>(null);
        const [on, setOn] = useState(false);

        useEffect(() => {
                const el = ref.current;
                if (!el) return;

                let seen = false;
                const check = () => {
                        if (seen) return;
                        const box = el.getBoundingClientRect();
                        const onScreen = Math.min(box.bottom, window.innerHeight) - Math.max(box.top, 0);
                        const share = onScreen / Math.max(box.height, 1);
                        if (share < threshold && box.bottom >= 0) return;

                        seen = true;
                        setOn(true);
                        window.removeEventListener('scroll', check);
                        window.removeEventListener('resize', check);
                };

                check();
                window.addEventListener('scroll', check, { passive: true });
                window.addEventListener('resize', check);
                return () => {
                        window.removeEventListener('scroll', check);
                        window.removeEventListener('resize', check);
                };
        }, [threshold]);

        const merged = useCallback(
                (el: T | null) => {
                        ref.current = el;
                        if (extraRef) extraRef.current = el;
                },
                [extraRef],
        );

        return { ref: merged, on };
}
