-- The previous migration revoked EXECUTE on the trigger functions from PUBLIC,
-- which also took it away from the roles that actually fire them: handle_new_user
-- runs on auth.users as supabase_auth_admin, and update_updated_at_column runs on
-- public tables as postgres. Triggers check EXECUTE when they fire, so without
-- these grants a sign-up would fail at the users insert.

GRANT EXECUTE ON FUNCTION public.handle_new_user() TO postgres, supabase_auth_admin, service_role;
GRANT EXECUTE ON FUNCTION public.update_updated_at_column() TO postgres, supabase_auth_admin, service_role;
