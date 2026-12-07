import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type Ref } from 'react';
import { ArrowLeft, ArrowRight, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { COMPONENT_TYPES } from '@/lib/componentTypes';
import { cn } from '@/lib/utils';

import { VIEWPORT_MARGIN, inflateRect, measureSelector, placePanel, sameBox, type Box, type Rect, type Size } from './spotlight';
import { buildOnboardingSteps, type OnboardingStep, type SpotlightTarget } from './steps';

interface OnboardingFlowProps {
  isAnonymous: boolean;
  isMobile: boolean;
  /** Finished or explicitly skipped: this audience has seen the tour. */
  onComplete: () => void;
  onSkip: () => void;
  /** Closed with Esc or the close button: show it again next visit. */
  onDismiss: () => void;
  /** Reports whether the current step needs the dock's menu panel open, so the host can stage it for the spotlight. */
  onMenuOpenRequest?: (open: boolean) => void;
}

const PANEL_WIDTH = 380;
/** Keep re-measuring after a step change so a canvas that is still settling lands in frame. */
const SETTLE_MS = 1400;

/**
 * Resolve a step's target to viewport coordinates, re-measuring while the step
 * settles and whenever an observed element resizes — the dock grows when a menu
 * opens, and the mask has to grow with it.
 */
const useSpotlightBox = (target: SpotlightTarget | null): Box | null => {
  const [box, setBox] = useState<Box | null>(null);

  useEffect(() => {
    setBox(null);
    if (!target) return;

    const update = () => {
      const ring = measureSelector(target.ring);
      const mask = target.mask ? measureSelector(target.mask) : ring;
      const next = ring && mask ? { ring, hole: inflateRect(mask, target.pad) } : null;
      setBox((current) => (sameBox(current, next) ? current : next));
    };

    const startedAt = performance.now();
    let frame = requestAnimationFrame(function settle() {
      update();
      if (performance.now() - startedAt < SETTLE_MS) frame = requestAnimationFrame(settle);
    });

    const onViewportChange = () => update();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => update());
    for (const selector of new Set([target.ring, target.mask].filter(Boolean) as string[])) {
      document.querySelectorAll(selector).forEach((element) => observer?.observe(element));
    }

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
      observer?.disconnect();
    };
  }, [target]);

  return box;
};

const useViewport = (): Size | null => {
  const [viewport, setViewport] = useState<Size | null>(null);

  useEffect(() => {
    const sync = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    sync();
    window.addEventListener('resize', sync);
    return () => window.removeEventListener('resize', sync);
  }, []);

  return viewport;
};

/**
 * Four panels around the hole, so whatever sits inside it stays crisp and
 * clickable. The hole snaps to a new step's target rather than easing: the
 * spring overshoots, and four panels animating different edges at once pull
 * apart from each other mid-flight, showing daylight through the seams.
 */
const Scrim = ({ box, viewport }: { box: Box | null; viewport: Size }) => {
  const hole = box?.hole ?? null;
  const clamp = (value: number) => Math.max(0, value);
  const panels = hole
    ? [
        { top: 0, left: 0, width: viewport.width, height: clamp(hole.top) },
        { top: hole.top + hole.height, left: 0, width: viewport.width, height: clamp(viewport.height - hole.top - hole.height) },
        { top: hole.top, left: 0, width: clamp(hole.left), height: clamp(hole.height) },
        { top: hole.top, left: hole.left + hole.width, width: clamp(viewport.width - hole.left - hole.width), height: clamp(hole.height) },
      ]
    : [{ top: 0, left: 0, width: viewport.width, height: viewport.height }];

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40">
      {panels.map((panel, index) => (
        <div key={index} className="pointer-events-auto absolute bg-black/30 backdrop-blur-[2px]" style={panel} />
      ))}
    </div>
  );
};

/** The app's focus colour is the one place violet appears in chrome; a spotlight is a focus state. */
const Ring = ({ rect }: { rect: Rect }) => (
  <div
    aria-hidden="true"
    className="pointer-events-none fixed z-40 rounded-2xl border border-ring/70"
    style={{ top: rect.top - 4, left: rect.left - 4, width: rect.width + 8, height: rect.height + 8 }}
  />
);

const NodeTypeLegend = () => (
  <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5">
    {COMPONENT_TYPES.filter((meta) => meta.type !== 'group').map((meta) => (
      <li key={meta.type} className="flex items-center gap-2 text-xs text-foreground">
        <span className={cn('size-2 shrink-0 rounded-full', meta.bgClass)} aria-hidden="true" />
        {meta.label}
      </li>
    ))}
  </ul>
);

export interface OnboardingPanelProps {
  step: OnboardingStep;
  index: number;
  total: number;
  style?: CSSProperties;
  className?: string;
  ref?: Ref<HTMLDivElement>;
  onNext: () => void;
  onPrevious: () => void;
  onSkip: () => void;
  onDismiss: () => void;
}

/**
 * The step card on its own: no spotlight, no measurement, no state. Kept
 * separate so its copy and labels can be rendered and asserted without a
 * browser, the way the settings body is.
 */
export const OnboardingPanel = ({ step, index, total, style, className, ref, onNext, onPrevious, onSkip, onDismiss }: OnboardingPanelProps) => {
  const titleId = useId();
  const descriptionId = useId();
  const isFirstStep = index === 0;
  const isLastStep = index === total - 1;
  const progress = ((index + 1) / total) * 100;

  return (
    <div
      ref={ref}
      role="dialog"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      tabIndex={-1}
      style={style}
      className={cn(
        'fixed z-60 flex max-h-[calc(100dvh-2rem)] flex-col overflow-hidden rounded-xl border border-border bg-card text-card-foreground shadow-lg outline-none',
        className,
      )}
    >
      <div className="h-0.75 w-full shrink-0 bg-border">
        <div className="h-full bg-primary transition-[width] duration-300 ease-spring motion-reduce:transition-none" style={{ width: `${progress}%` }} />
      </div>

      <div className="overflow-y-auto p-4">
        <div className="flex items-start justify-between gap-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            Step {index + 1} of {total}
          </p>
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Close the tour"
            className="-mr-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        <h2 id={titleId} className="mt-1 font-display text-base leading-snug tracking-wide text-foreground">
          {step.title}
        </h2>
        <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-muted-foreground text-pretty">
          {step.description}
        </p>

        {step.chain && step.chain.length > 0 ? (
          <p className="mt-3 flex flex-wrap items-center gap-1.5 font-mono text-xs text-foreground">
            {step.chain.map((segment, segmentIndex) => (
              <span key={segment} className="flex items-center gap-1.5">
                {segmentIndex > 0 ? (
                  <span aria-hidden="true" className="text-muted-foreground">
                    →
                  </span>
                ) : null}
                {segment}
              </span>
            ))}
          </p>
        ) : null}

        {step.legend ? <NodeTypeLegend /> : null}

        {step.hint ? (
          <p className="mt-3 rounded-lg bg-muted px-2.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-muted-foreground">
            {step.hint}
          </p>
        ) : null}

        <div className="mt-4 flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onPrevious}
            disabled={isFirstStep}
            className={cn('gap-1 px-2 text-muted-foreground', isFirstStep && 'invisible')}
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Previous
          </Button>

          <div className="flex items-center gap-1">
            {!isLastStep ? (
              <Button variant="ghost" size="sm" onClick={onSkip} className="text-muted-foreground">
                Skip tour
              </Button>
            ) : null}
            <Button size="sm" onClick={onNext} className="gap-1">
              {isLastStep ? 'Get started' : 'Next'}
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const OnboardingFlow = ({ isAnonymous, isMobile, onComplete, onSkip, onDismiss, onMenuOpenRequest }: OnboardingFlowProps) => {
  const steps = useMemo(() => buildOnboardingSteps({ isAnonymous, isMobile }), [isAnonymous, isMobile]);
  const [index, setIndex] = useState(0);
  const stepIndex = Math.min(index, steps.length - 1);
  const step = steps[stepIndex];
  const isLastStep = stepIndex === steps.length - 1;

  const panelRef = useRef<HTMLDivElement>(null);
  const box = useSpotlightBox(step.target);
  const viewport = useViewport();

  const [panelSize, setPanelSize] = useState<Size | null>(null);
  // The panel glides between steps but appears in place on first paint, so it
  // never slides in from the top-left corner of the screen.
  const [hasPlacedPanel, setHasPlacedPanel] = useState(false);

  // Measured before paint, so the panel appears in its final place instead of jumping.
  useLayoutEffect(() => {
    const element = panelRef.current;
    if (!element) return;
    const next = { width: element.offsetWidth, height: element.offsetHeight };
    setPanelSize((current) =>
      current && current.width === next.width && current.height === next.height ? current : next,
    );
  }, [stepIndex, steps, viewport]);

  const panelWidth = viewport ? Math.min(PANEL_WIDTH, viewport.width - VIEWPORT_MARGIN * 2) : PANEL_WIDTH;
  const position = useMemo(
    () =>
      panelSize && viewport
        ? placePanel(box?.hole ?? null, { ...panelSize, width: panelWidth }, viewport, step.panelSide, box?.ring ?? undefined)
        : null,
    [box, panelSize, panelWidth, viewport, step.panelSide],
  );
  const isPositioned = position !== null;

  useEffect(() => {
    if (isPositioned) setHasPlacedPanel(true);
  }, [isPositioned]);

  const goNext = useCallback(() => {
    if (isLastStep) onComplete();
    else setIndex((current) => Math.min(current + 1, steps.length - 1));
  }, [isLastStep, onComplete, steps.length]);

  const goPrevious = useCallback(() => {
    setIndex((current) => Math.max(0, current - 1));
  }, []);

  // Reading the step is the task at hand; put focus on the panel once it is on
  // screen, but keep the canvas reachable by pointer (this layer is not modal).
  useEffect(() => {
    if (!isPositioned) return;
    panelRef.current?.focus({ preventScroll: true });
  }, [stepIndex, isPositioned]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        goNext();
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goPrevious();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goNext, goPrevious, onDismiss]);

  // A step can point at a row inside the dock's menu panel, which stays shut
  // until a pointer opens it: report the step's need up so the host can open the
  // panel for the spotlight, and let the request go when the tour is gone.
  useEffect(() => {
    onMenuOpenRequest?.(step.openMenu === true);
  }, [step, onMenuOpenRequest]);

  useEffect(() => () => onMenuOpenRequest?.(false), [onMenuOpenRequest]);

  if (!viewport) return null;

  const panelStyle: CSSProperties = position
    ? { top: position.top, left: position.left, width: panelWidth }
    : { top: 0, left: 0, width: panelWidth, visibility: 'hidden' };

  return (
    <>
      <Scrim box={box} viewport={viewport} />
      {box ? <Ring rect={box.ring} /> : null}

      <OnboardingPanel
        ref={panelRef}
        step={step}
        index={stepIndex}
        total={steps.length}
        style={panelStyle}
        className={cn(hasPlacedPanel && 'transition-[top,left] duration-300 ease-spring motion-reduce:transition-none')}
        onNext={goNext}
        onPrevious={goPrevious}
        onSkip={onSkip}
        onDismiss={onDismiss}
      />

      <p aria-live="polite" className="sr-only">
        Step {stepIndex + 1} of {steps.length}: {step.title}
      </p>
    </>
  );
};
