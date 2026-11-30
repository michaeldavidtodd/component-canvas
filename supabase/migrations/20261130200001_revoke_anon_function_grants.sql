-- Supabase grants EXECUTE on new functions in `public` to anon and authenticated,
-- and `REVOKE ... FROM PUBLIC` does not take those grants away. get_next_version_number
-- was SECURITY DEFINER with no ownership check, so the publishable key could count
-- any project's versions and a signed-in caller could count projects that are not
-- theirs.

CREATE OR REPLACE FUNCTION public.get_next_version_number(project_uuid UUID)
RETURNS INTEGER
LANGUAGE SQL
STABLE
SET search_path = public
AS $$
  SELECT COALESCE(MAX(version_number), 0) + 1
  FROM public.project_versions
  WHERE project_id = project_uuid;
$$;

-- SECURITY INVOKER, now that DEFINER is gone, so RLS decides which versions this
-- caller may count instead of the owner's privileges.
REVOKE ALL ON FUNCTION public.get_next_version_number(UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_next_version_number(UUID) TO authenticated;

-- Trigger functions are invoked by the trigger, never over the API; close them too.
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
