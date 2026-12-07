import { createElement, type ReactNode } from 'react';

import type { PanelSide } from './spotlight';
import { TokenChainDescription } from './TokenChainDescription';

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
  /** May hold JSX (inline `<code>` for token kinds), so it is a ReactNode, not a string. */
  description: ReactNode;
  /** A token alias, rendered in the mono register as `a → b → c`. */
  chain?: string[];
  /** Renders the node-type colour key: the five types, with their real colours. */
  legend?: boolean;
  /** A menu path, set in the mono register. */
  hint?: string;
  /** The step's target is a row inside the dock's menu panel, which stays shut until a pointer opens it: the tour asks the host to open the panel so the row is there to point at. */
  openMenu?: boolean;
  /** Which side of the spotlight the step's panel goes on when there is room, so the context the step points at stays in view. */
  panelSide?: PanelSide;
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
const MENU = '[data-onboarding-target="dock-menu"]';
/** The menu card above the bar; it only has height while the panel is open. */
const MENU_PANEL = '[data-onboarding-target="dock-menu-panel"]';
const PALETTES_ROW = '[data-onboarding-target="dock-menu-palettes"]';
const REVIEW_ROW = '[data-onboarding-target="dock-menu-review"]';
const ADVISOR_ROW = '[data-onboarding-target="dock-menu-advisor"]';
const IMPORT_ROW = '[data-onboarding-target="dock-menu-import"]';
/** The whole dock surface — the bar and, while it is open, the menu card above it. */
const DOCK_SURFACE = `${DOCK}, ${MENU_PANEL}`;
const PLAN_PAD = { top: 24, right: 24, bottom: 24, left: 24 };

const planStep: OnboardingStep = {
  id: 'plan',
  title: "Visualize system structure",
  description: "Quickly diagram complex relationships between components and tokens before committing to hours or days of building them Figma or code.",
  legend: true,
  target: { ring: NODES, pad: PLAN_PAD },
};

const tokensStep: OnboardingStep = {
  id: 'tokens',
  title: 'Stategize token semantics',
  description: createElement(TokenChainDescription),
  chain: ['brand', 'primary', 'foreground'],
  target: { ring: TOKEN_NODES, pad: PLAN_PAD },
};

const viewsStep: OnboardingStep = {
  id: 'views',
  title: 'One system plan. Three views.',
  description:
    "Strategize on the open Canvas. Refine and audit in the Grid view's precice and structured layout. Build out color palettes with light and dark mode support in the Palettes view.",
  hint: 'Menu → Views',
  target: { ring: MENU },
};

/**
 * The view rows sit on the left of the menu card, so a desktop anchors its panel
 * to the left of the dock — close to the row it points at — and crosses to the
 * right only when the left would cover that row. A phone's dock spans the
 * window, so there is no side to anchor to and it keeps the default placement.
 */
const palettesStep = (isMobile: boolean): OnboardingStep => ({
  id: 'palettes',
  title: 'Every shade is a token',
  description:
    "One hue per row, one shade per column, one color token per cell. Tailwind's 26 hues at 11 shades (50–950) are already there in a new project. A swatch edits like any other token, and removing a hue or a shade takes its tokens with it.",
  hint: 'Menu → Palettes',
  openMenu: true,
  // The dock nav is the context this step is about: the panel goes to the left of
  // it, where the view rows are, and only crosses right if that would cover them.
  panelSide: isMobile ? undefined : 'left',
  target: { ring: PALETTES_ROW, mask: DOCK_SURFACE },
});

/**
 * The system health row sits right under the palettes row, so this step opens the menu
 * the same way and anchors its panel to the left of the dock on desktop; the step
 * is desktop-only, so there is no phone placement to choose.
 */
const healthStep: OnboardingStep = {
  id: 'health',
  title: 'System health',
  description:
    'Autodetect issues across your system, including invalid values or orphaned aliases. Pick a finding and the canvas points at the node it came from.',
  hint: 'Menu → System health',
  openMenu: true,
  panelSide: 'left',
  target: { ring: REVIEW_ROW, mask: DOCK_SURFACE },
};

/**
 * The advisor row sits right under the system health row, so this step opens the menu
 * the same way and anchors its panel to the left of the dock on desktop; the step
 * is desktop-only, so there is no phone placement to choose. The advisor needs an
 * account, so a guest is told that instead of being walked to a locked door.
 */
const advisorStep = (isAnonymous: boolean): OnboardingStep => ({
  id: 'advisor',
  title: 'A second opinion, on request',
  description: 'Ask the built-in AI agent to review your project, suggest improvements, and apply fixes. Free limited usage is included to help you get started.',
  hint: isAnonymous ? 'Menu → AI advisor · sign in to use' : 'Menu → AI advisor',
  openMenu: true,
  panelSide: 'left',
  target: { ring: ADVISOR_ROW, mask: DOCK_SURFACE },
});

/**
 * The import row sits in the menu's workspace column, so this step opens the menu
 * the same way and anchors its panel to the left of the dock. The row is edit-only,
 * so the step is desktop-only and there is no phone placement to choose.
 */
const importStep: OnboardingStep = {
  id: 'import',
  title: 'Start from existing CSS',
  description:
    'Import existing tokens your app already uses. Then audit the findings and chat with the advisor to quickly address existing issues before planning more design changes.',
  hint: 'Menu → Import CSS',
  openMenu: true,
  panelSide: 'left',
  target: { ring: IMPORT_ROW, mask: DOCK_SURFACE },
};

const layoutStep: OnboardingStep = {
  id: 'layout',
  title: 'Layout options a click away',
  description:
    'Optimize canvas tree layouts to keep things tidy. Apply changes as you go or let the app handle it automatically.',
  hint: 'Layout → Auto-optimize',
  target: { ring: '[data-onboarding-target="dock-group-layout"]', mask: DOCK },
};

/**
 * The closing step centers over the canvas with nothing to point at: the tour
 * ends on the product itself rather than on one more menu row. Signed-in
 * only, like the step it replaces.
 */
const exploreStep: OnboardingStep = {
  id: 'explore',
  title: 'Get ready to explore',
  description: 'Other features include sharing your project, additional settings, and keyboard shortcuts. Your support and feedback would be greatly appreciated.',
  hint: 'Thanks for trying Component Canvas',
  target: null,
};

/** Guests start on an unsaved demo project, so they learn that before they invest in it. */
const guestStep: OnboardingStep = {
  id: 'guest',
  title: 'This is guest mode',
  description:
    "You're not signed in, so nothing here is saved; reloading resets the project. Sign in from the menu to keep your work, share it, and see the features below.",
  hint: 'Menu → Sign in',
  target: { ring: MENU, mask: DOCK },
};

const readOnlyStep: OnboardingStep = {
  id: 'read-only',
  title: 'Built for a larger screen',
  description:
    'This mobile view is read-only, but you can still explore to get familiar with the app. Open it on a laptop for the full intended experience.',
  target: null,
};

/**
 * Steps are assembled per audience. Below 768px editing stays desktop-only, so
 * the tour skips the edit-only steps but still points at the dock: the view
 * switch and the palettes. A signed-in session closes on the explore step.
 */
export const buildOnboardingSteps = ({ isAnonymous, isMobile }: OnboardingContext): OnboardingStep[] => {
  if (isMobile) {
    return [
      planStep,
      ...(isAnonymous ? [guestStep] : []),
      tokensStep,
      viewsStep,
      palettesStep(isMobile),
      // The explore close is for a signed-in session; a guest's phone tour ends
      // on the read-only step.
      ...(isAnonymous ? [] : [exploreStep]),
      readOnlyStep,
    ];
  }

  return [
    planStep,
    ...(isAnonymous ? [guestStep] : []),
    tokensStep,
    viewsStep,
    palettesStep(isMobile),
    healthStep,
    advisorStep(isAnonymous),
    importStep,
    layoutStep,
    // The explore close is for a signed-in session; a guest ends on the layout step.
    ...(isAnonymous ? [] : [exploreStep]),
  ];
};
