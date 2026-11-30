-- The advisor runs on free models now: what one account can take is a share of
-- the day's free requests, not money, so the charge counts requests per UTC day.

CREATE OR REPLACE FUNCTION public.ai_advisor_charge_request(
  p_user UUID,
  p_model TEXT,
  p_limit INTEGER
)
RETURNS TABLE(used INTEGER, allowed BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  today_count INTEGER;
BEGIN
  -- Serialise concurrent requests for one account, so two calls cannot both read
  -- the same count and squeeze past the limit.
  PERFORM pg_advisory_xact_lock(hashtext(p_user::text));

  SELECT count(*) INTO today_count
  FROM public.ai_usage
  WHERE user_id = p_user
    AND created_at >= date_trunc('day', now());

  IF today_count + 1 > p_limit THEN
    RETURN QUERY SELECT today_count, false;
    RETURN;
  END IF;

  INSERT INTO public.ai_usage (user_id, model, prompt_tokens, completion_tokens, cost_usd)
  VALUES (p_user, p_model, 0, 0, 0);

  RETURN QUERY SELECT today_count + 1, true;
END;
$$;

REVOKE ALL ON FUNCTION public.ai_advisor_charge_request(UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_advisor_charge_request(UUID, TEXT, INTEGER) TO service_role;
