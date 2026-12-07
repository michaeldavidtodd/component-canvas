-- The onboarding tour is offered once per account, and the account's profile is
-- the only record that survives a new device or a cleared browser. The flag used
-- to live in localStorage under `hasSeenOnboarding:member`, which is per browser
-- profile, not per account: the same account saw the tour again on every device,
-- and a second account signing into one browser never saw it at all.
--
-- The guest flag stays in localStorage — a guest has no account to ask — but the
-- member flag moves here. `profiles` is the right home: the row is created by
-- handle_new_user at sign-up, RLS already lets a user update only their own row,
-- and account deletion cascades it away, so a deleted account leaves no flag
-- behind to suppress the tour for whoever signs up next on that account's place.
--
-- A timestamp rather than a boolean: "seen" is the only question the app asks,
-- but when it was seen costs nothing to keep and answers support questions.

ALTER TABLE public.profiles
ADD COLUMN onboarding_completed_at TIMESTAMP WITH TIME ZONE;

COMMENT ON COLUMN public.profiles.onboarding_completed_at IS
  'When this account completed or skipped the onboarding tour. Null means it has not.';