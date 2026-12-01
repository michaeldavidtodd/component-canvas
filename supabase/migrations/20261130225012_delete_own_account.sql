-- Account deletion: what an account owns, and the one link that was missing.
--
-- The rule this file settles is that account data hangs off `auth.users` by a
-- cascading foreign key, so deleting the user row deletes everything it owns:
--
--   profiles           ON DELETE CASCADE, since sign-up
--   projects           ON DELETE CASCADE, added below
--   project_versions   ON DELETE CASCADE, through projects
--   ai_usage           ON DELETE CASCADE (the advisor's daily request budget)
--   auth.identities, auth.sessions, auth.refresh_tokens, auth.mfa_factors,
--   auth.one_time_tokens — GoTrue's own tables, cascaded by its schema
--
-- `projects.user_id` was the exception: it never referenced `auth.users`, so a
-- deleted account left its projects behind — unreadable to everyone (the
-- policies filter by user_id) but still stored, still counted, and still served
-- to any share link that had been made public. The constraint below is the fix;
-- the function no longer has to remember to delete them by hand.
--
-- The second half of the file is the display name: it lives in
-- `raw_user_meta_data.username`, written by the app (auth updateUser) the same
-- way sign-up sets it, and copied into public.profiles by handle_new_user. A
-- rename needs the same copy, so handle_user_rename mirrors later changes.

-- Projects whose owner is already gone are what earlier deletions left behind.
-- No account can reach them, and the constraint below would refuse them, so
-- they are cleared here rather than left to block the migration.
DELETE FROM public.projects
WHERE NOT EXISTS (SELECT 1 FROM auth.users WHERE auth.users.id = projects.user_id);

ALTER TABLE public.projects
  ADD CONSTRAINT projects_user_id_fkey
  FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE;

-- Deleting an account is privileged: only the JWT's owner may remove it, and
-- the caller cannot pass a user id. `auth.uid()` is the entire input.
CREATE OR REPLACE FUNCTION public.delete_own_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  caller uuid := auth.uid();
BEGIN
  IF caller IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '28000';
  END IF;

  -- Everything the account owns follows this row down.
  DELETE FROM auth.users WHERE id = caller;
END;
$$;

-- Supabase grants EXECUTE on new functions in `public` to anon as well, and
-- REVOKE ... FROM PUBLIC does not take that grant away (see
-- 20261130200001_revoke_anon_function_grants.sql). Only a signed-in account can
-- reach this one.
REVOKE ALL ON FUNCTION public.delete_own_account() FROM public;
REVOKE ALL ON FUNCTION public.delete_own_account() FROM anon;
GRANT EXECUTE ON FUNCTION public.delete_own_account() TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_user_rename()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (user_id, username)
  VALUES (NEW.id, NEW.raw_user_meta_data ->> 'username')
  ON CONFLICT (user_id) DO UPDATE SET username = EXCLUDED.username;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_renamed ON auth.users;

-- Only the name: auth.users is updated for every sign-in and password change,
-- and those have no profiles row to touch.
CREATE TRIGGER on_auth_user_renamed
AFTER UPDATE ON auth.users
FOR EACH ROW
WHEN (NEW.raw_user_meta_data ->> 'username' IS DISTINCT FROM OLD.raw_user_meta_data ->> 'username')
EXECUTE FUNCTION public.handle_user_rename();

-- Triggers check EXECUTE when they fire. GoTrue updates auth.users as
-- supabase_auth_admin, so that role needs the grant even though the function is
-- security definer.
GRANT EXECUTE ON FUNCTION public.handle_user_rename() TO postgres, supabase_auth_admin, service_role;
