import { chordLabel } from "@/lib/platform";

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
  /** `null` centres the panel over a full scrim: nothing on screen to point at. */
  target: SpotlightTarget | null;
}

export interface OnboardingContext {
  isAnonymous: boolean;
  isMobile: boolean;
}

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
    "The sample structure maps one main component, its variants, and the tokens they use. It's the structure you'd otherwise hold in your head, or in a Figma library.",
  legend: true,
  target: { ring: NODES, pad: PLAN_PAD },
};

const tokensStep: OnboardingStep = {
  id: 'tokens',
  title: 'Tokens chain instead of repeating',
  description:
    'A semantic token carries one segment; the chain is what gives it meaning. Only the end node maps to a literal value per theme, so one change moves the whole chain.',
  chain: ['brand', 'primary', 'foreground'],
  target: { ring: TOKEN_NODES, pad: PLAN_PAD },
};

const viewsStep: OnboardingStep = {
  id: 'views',
  title: 'One plan, three views',
  description:
    'Canvas is for building. The Structured Map reads the same plan as a hierarchy grid: columns are levels, and each row is one chain down to its end node.',
  target: { ring: '[data-onboarding-target="view-toggles"]' },
};

const palettesStep: OnboardingStep = {
  id: 'palettes',
  title: 'Every shade is a token',
  description:
    "One hue per row, one shade per column, one color token per cell. Tailwind's 26 hues at 11 shades (50–950) are already there in a new project. A swatch edits like any other token, and removing a hue or a shade takes its tokens with it.",
  hint: 'Palettes view',
  target: { ring: '[data-onboarding-target="view-palettes"]' },
};

const healthStep: OnboardingStep = {
  id: 'health',
  title: 'The review runs itself',
  description:
    'The review lists invalid values, dangling theme entries, aliases sitting on a branch segment, and color roles bound straight to a literal. Pick a finding and the canvas points at the node it came from.',
  hint: 'Review',
  target: { ring: '[data-onboarding-target="token-health"]' },
};

/** The advisor needs an account, so a guest is told that instead of being walked to a locked door. */
const advisorStep = (isAnonymous: boolean): OnboardingStep => ({
  id: 'advisor',
  title: 'A second opinion, on request',
  description:
    'The advisor reads a whitelisted projection of the plan and proposes fixes, each one checked against the live document before it can be applied.',
  hint: isAnonymous ? `Advisor ${chordLabel("K")} · sign in to use` : `Advisor ${chordLabel("K")}`,
  target: { ring: '[data-onboarding-target="advisor"]' },
});

const importStep: OnboardingStep = {
  id: 'import',
  title: 'Bring a stylesheet in',
  description:
    'Paste custom properties, or upload the file, and each one becomes a typed token with its scope for light and dark. The parsed table is a preview: nothing lands until you accept it.',
  hint: 'Import → CSS',
  target: { ring: '[data-onboarding-target="dock-group-import"]', mask: DOCK },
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
    'Every change is versioned. History browses and restores any version; Share gives you a read-only share link for review.',
  hint: 'Project → History, Share',
  target: { ring: '[data-onboarding-target="dock-group-project"]', mask: DOCK },
};

/** Guests start on an unsaved demo project, so they learn that before they invest in it. */
const guestStep: OnboardingStep = {
  id: 'guest',
  title: 'This is guest mode',
  description:
    "You're not signed in, so nothing here is saved; reloading resets the plan. Sign in from the Account menu to keep your work, share it, and see the features below.",
  target: { ring: '[data-onboarding-target="dock-group-account"]', mask: DOCK },
};

const readOnlyStep: OnboardingStep = {
  id: 'read-only',
  title: 'Built for a larger screen',
  description:
    'This phone view is read-only for editing: pan the plan, switch between Canvas, Structured Map and Palettes, and open it on a laptop to edit, connect, and rearrange nodes.',
  target: null,
};

/**
 * Steps are assembled per audience. Below 768px editing stays desktop-only, so
 * the tour skips the edit-only steps but still points at the dock: the view
 * switch, the palettes, and — for a signed-in session — the project menu.
 */
export const buildOnboardingSteps = ({ isAnonymous, isMobile }: OnboardingContext): OnboardingStep[] => {
  if (isMobile) {
    return [
      planStep,
      ...(isAnonymous ? [guestStep] : []),
      tokensStep,
      viewsStep,
      palettesStep,
      // The Project menu holds history and share links and is only rendered for
      // a signed-in session: a guest has no group to point at and no work to save.
      ...(isAnonymous ? [] : [projectStep]),
      readOnlyStep,
    ];
  }

  return [
    planStep,
    ...(isAnonymous ? [guestStep] : []),
    tokensStep,
    viewsStep,
    palettesStep,
    healthStep,
    advisorStep(isAnonymous),
    importStep,
    layoutStep,
    // The Project menu holds auto-save and share links and is only rendered for
    // a signed-in session: a guest has no group to point at and no work to save.
    ...(isAnonymous ? [] : [projectStep]),
  ];
};
