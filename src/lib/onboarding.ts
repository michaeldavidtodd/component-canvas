/**
 * The local half of the onboarding record.
 *
 * The guest flag lives here — a guest has no account to ask. The member flag
 * moved server-side to `public.profiles.onboarding_completed_at` (see
 * `onboardingAccount.ts`) so the once-per-account promise holds across devices;
 * the local member and legacy keys below are kept only so "replay the tour"
 * can clear what older versions of the app wrote.
 *
 * A guest who later signs in still needs the tour that covers the dock and
 * sharing, so the two audiences keep separate flags instead of sharing one key.
 */
export type OnboardingAudience = 'guest' | 'member';

const STORAGE_PREFIX = 'hasSeenOnboarding';
/** Written by the pre-spotlight tour; honoured so the redesign never interrupts an existing account. */
const LEGACY_KEY = STORAGE_PREFIX;

export const onboardingAudience = (isAnonymous: boolean): OnboardingAudience => (isAnonymous ? 'guest' : 'member');

const storageKey = (audience: OnboardingAudience): string => `${STORAGE_PREFIX}:${audience}`;

const read = (key: string): string | null => {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const write = (key: string, value: string | null): void => {
  if (typeof window === 'undefined') return;
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage can be unavailable (private mode). The tour simply shows again.
  }
};

export const hasSeenOnboarding = (audience: OnboardingAudience): boolean =>
  read(storageKey(audience)) === 'true' || (audience === 'member' && read(LEGACY_KEY) === 'true');

export const markOnboardingSeen = (audience: OnboardingAudience): void => {
  write(storageKey(audience), 'true');
};

/** Forget every flag, so "replay the tour" works for whichever audience is signed in. */
export const forgetOnboarding = (): void => {
  write(LEGACY_KEY, null);
  write(storageKey('guest'), null);
  write(storageKey('member'), null);
};
