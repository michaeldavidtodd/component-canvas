import type { LockFunc } from '@supabase/supabase-js';

/**
 * Lock supabase-js uses to serialize auth operations.
 *
 * Auth reads and writes touch the stored session and can rotate the refresh
 * token, so supabase-js runs them behind a `navigator.locks` lock named after
 * the storage key. That is what keeps two tabs from refreshing at the same
 * time. For its background refresh tick the SDK asks for the lock with
 * `ifAvailable: true`, so a tick that arrives while another auth operation holds
 * the lock gives up immediately. On start-up that is the normal case: the first
 * tick fires about a millisecond after the initial session load, and the
 * rejected lock request shows up in WebKit's console as
 *
 *   Uncaught (in promise) Error: Acquiring an exclusive Navigator LockManager
 *   lock "lock:sb-…-auth-token" immediately failed
 *
 * Waiting for the lock instead of failing keeps the same cross-tab
 * serialization. The only cost is a refresh tick that starts once the operation
 * ahead of it has finished.
 */
export const authLock: LockFunc = async (name, _acquireTimeout, operation) => {
  // Webviews without the LockManager API (older WebKit) run unserialized, which
  // is what supabase-js does when `navigator.locks` is missing.
  if (!globalThis.navigator?.locks) return operation();

  // The callback ignores its lock argument on purpose: WebKit builds that hand
  // back a null lock still have to run the operation, as supabase-js does.
  return globalThis.navigator.locks.request(name, { mode: 'exclusive' }, () => operation());
};
