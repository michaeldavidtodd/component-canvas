import { useEffect, useMemo, useRef, type RefObject } from 'react';

/**
 * The token trace: a scroll-driven walk along the alias chain.
 *
 * As the stage crosses the viewport, a single progress value advances the walk:
 * brand lights first, then primary, then the two leaves, each over its own ramp.
 * Everything a step lights stays lit — the walk does not filter, it illuminates.
 * Elements carry data-step and read a single --lit custom property (0..1), so the
 * walk is applied with a handful of style writes and never re-renders.
 *
 * Hovering a segment or swatch jumps the walk there transiently; clicking pins it
 * (clicking the same segment again releases). A pin persists until the walk is
 * re-driven or the segment is clicked again — it is a deliberate override, not a
 * filter to fight with scroll.
 *
 * Application is synchronous, matching the stage's own in-view check: correctness
 * must not depend on requestAnimationFrame, which is frozen in occluded tabs.
 */
const RAMPS: Record<number, readonly [number, number]> = {
	0: [0.0, 0.25], // brand
	1: [0.2, 0.45], // primary
	2: [0.4, 0.7], // foreground
	3: [0.65, 1.0], // background
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

export interface TraceApi {
	/** Transient: light the walk at a step while the pointer is on it. */
	hover: (step: number | null) => void;
	/** Pin the walk at a step; clicking the same step releases it. */
	pin: (step: number) => void;
}

export function useTrace(wellRef: RefObject<HTMLElement | null>): TraceApi {
	const hoverRef = useRef<number | null>(null);
	const pinnedRef = useRef<number | null>(null);
	const apiRef = useRef<TraceApi>({ hover: () => {}, pin: () => {} });

	useEffect(() => {
		const well = wellRef.current;
		if (!well) return;

		const setAll = (value: string) => {
			well.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => el.style.setProperty('--lit', value));
		};

		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
			/* A static drawing: the whole chain is lit and nothing moves. */
			setAll('1');
			return;
		}

		const apply = () => {
			/* Always write the walk, even far off-screen: the progress below clamps
			   to zero, so segments start dim and light up as the well approaches.
			   Leaving it unset would strand the CSS default (fully lit) on screen. */
			const rect = well.getBoundingClientRect();
			const vh = window.innerHeight;
			const progress = clamp01((vh - rect.top) / (rect.height + vh));
			const override = hoverRef.current ?? pinnedRef.current;
			/* Pinning a step lights the whole prefix up to it — the walk reaches that step. */
			const traceP = override == null ? progress : RAMPS[override][1];
			well.querySelectorAll<HTMLElement>('[data-step]').forEach((el) => {
				const step = Number(el.dataset.step);
				const ramp = RAMPS[step];
				if (!ramp) return;
				const [start, end] = ramp;
				el.style.setProperty('--lit', clamp01((traceP - start) / (end - start)).toFixed(3));
			});
		};

		apply();
		window.addEventListener('scroll', apply, { passive: true });
		window.addEventListener('resize', apply);
		apiRef.current = {
			hover: (step) => {
				hoverRef.current = step;
				apply();
			},
			pin: (step) => {
				pinnedRef.current = pinnedRef.current === step ? null : step;
				apply();
			},
		};
		return () => {
			window.removeEventListener('scroll', apply);
			window.removeEventListener('resize', apply);
		};
	}, [wellRef]);

	return useMemo<TraceApi>(
		() => ({
			hover: (step) => apiRef.current.hover(step),
			pin: (step) => apiRef.current.pin(step),
		}),
		[],
	);
}
