export interface SpotlightInsets {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * A step points at real UI by selector rather than by coordinate, so the tour
 * follows the layout instead of asserting positions that drift.
 */
export interface SpotlightTarget {
  /** Element(s) outlined by the hairline. Multiple matches are unioned. */
  ring: string;
  /** Element(s) kept clear of the scrim. Defaults to `ring`. */
  mask?: string;
  /** Inflates the cleared area so a panel that expands on hover stays visible. */
  pad?: Partial<SpotlightInsets>;
}

export interface OnboardingStep {
  id: string;
  title: string;
  description: string;
  /** A token alias, rendered in the mono register as `a → b → c`. */
  chain?: string[];
  /** Renders the node-type colour key: the five types, with their real colours. */
  legend?: boolean;
  /** A menu path, set in the mono register. */
  hint?: string;
  link?: { href: string; label: string };
  /** `null` centres the panel over a full scrim: nothing on screen to point at. */
  target: SpotlightTarget | null;
}

export interface OnboardingContext {
  isAnonymous: boolean;
  isMobile: boolean;
}

const REPOSITORY = 'https://github.com/michaeldavidtodd/fig-node-planner';

/**
 * Node cards carry `data-component-type`, so a step can frame every node of a
 * given type. Node ids are generated per project and would not survive a reload.
 */
const NODES = '[data-component-type]';
const TOKEN_NODES = '[data-component-type="token"]';
const DOCK = '[data-onboarding-target="dock"]';
const PLAN_PAD = { top: 24, right: 24, bottom: 24, left: 24 };

const planStep: OnboardingStep = {
  id: 'plan',
  title: 'This is a plan, not a picture',
  description:
    'The starter project maps one main component, its variants, and the tokens they use — the structure you would otherwise hold in your head, or in a Figma library.',
  legend: true,
  target: { ring: NODES, pad: PLAN_PAD },
};

const tokensStep: OnboardingStep = {
  id: 'tokens',
  title: 'Tokens chain instead of repeating',
  description:
    'A semantic token carries one segment; the chain is what gives it meaning. Only the leaf maps to a literal value per theme, so one change moves the whole chain.',
  chain: ['brand', 'primary', 'foreground'],
  target: { ring: TOKEN_NODES, pad: PLAN_PAD },
};

const viewsStep: OnboardingStep = {
  id: 'views',
  title: 'One plan, three views',
  description:
    'Canvas is for building. The structured map reads the same plan as a hierarchy grid — columns are levels, rows are leaves. Palettes holds the colour ramps your tokens point at.',
  target: { ring: '[data-onboarding-target="view-toggles"]' },
};

const layoutStep: OnboardingStep = {
  id: 'layout',
  title: 'Layout options a click away',
  description:
    'Auto-optimize re-runs the tree layout as you build, so the plan stays readable without manual tidying.',
  hint: 'Layout → Auto-optimize',
  target: { ring: '[data-onboarding-target="dock-group-layout"]', mask: DOCK },
};

const projectStep: OnboardingStep = {
  id: 'project',
  title: 'Saved automatically, shareable in one click',
  description:
    'Every change is versioned. History browses and restores any version; Invite your team for a review with a read-only share link.',
  hint: 'Project → History, Share',
  target: { ring: '[data-onboarding-target="dock-group-project"]', mask: DOCK },
};

const feedbackStep: OnboardingStep = {
  id: 'feedback',
  title: 'Support and feedback',
  description:
    'Bugs, feature requests, and contributions all go through the repository. The tour can be replayed from the Account menu or from Settings.',
  link: { href: REPOSITORY, label: 'Open the repository' },
  target: null,
};

/** Guests start on an unsaved demo project, so they learn that before they invest in it. */
const guestStep = (isMobile: boolean): OnboardingStep => ({
  id: 'guest',
  title: 'This is a demo',
  description: isMobile
    ? 'You are not signed in, so nothing here is saved — reloading resets the plan. Use Sign in at the bottom of the screen to keep your work.'
    : 'You are not signed in, so nothing here is saved — reloading resets the plan. Sign in from the Account menu to keep your work, share it, and see the features below.',
  target: isMobile
    ? { ring: '[data-onboarding-target="mobile-account"]' }
    : { ring: '[data-onboarding-target="dock-group-account"]', mask: DOCK },
});

const readOnlyStep: OnboardingStep = {
  id: 'read-only',
  title: 'Built for a larger screen',
  description:
    'This phone view is read-only: pan the plan to read it, then open it on a laptop to edit, connect, and rearrange nodes.',
  target: null,
};

/**
 * Steps are assembled per audience. Below 768px the dock, the properties panel,
 * and the view switch are not rendered and the canvas is read-only, so pointing
 * at them would teach affordances the screen does not have.
 */
export const buildOnboardingSteps = ({ isAnonymous, isMobile }: OnboardingContext): OnboardingStep[] => {
  if (isMobile) {
    return [planStep, ...(isAnonymous ? [guestStep(true)] : []), readOnlyStep];
  }

  return [
    planStep,
    ...(isAnonymous ? [guestStep(false)] : []),
    tokensStep,
    viewsStep,
    layoutStep,
    projectStep,
    feedbackStep,
  ];
};
