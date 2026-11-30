-- The first ai_advisor_charge version revoked execute from PUBLIC only.
-- Supabase grants anon and authenticated EXECUTE on new functions in this schema,
-- so the publishable key could call it and record its own cost — including a
-- negative one, which would erase a caller's spend, or a cost against another
-- account, which would exhaust theirs.

REVOKE ALL ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC)
  FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC)
  TO service_role;

-- Belt and braces: a cost that cannot be negative, whatever writes the row.
ALTER TABLE public.ai_usage
  ADD CONSTRAINT ai_usage_cost_non_negative CHECK (cost_usd >= 0),
  ADD CONSTRAINT ai_usage_tokens_non_negative CHECK (prompt_tokens >= 0 AND completion_tokens >= 0);

CREATE OR REPLACE FUNCTION public.ai_advisor_charge(
  p_user UUID,
  p_model TEXT,
  p_prompt_tokens INTEGER,
  p_completion_tokens INTEGER,
  p_cost NUMERIC,
  p_limit NUMERIC
)
RETURNS TABLE(spent NUMERIC, allowed BOOLEAN)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  current_spend NUMERIC;
BEGIN
  IF p_cost < 0 THEN
    RAISE EXCEPTION 'cost must not be negative';
  END IF;

  -- Serialise concurrent requests for one account, so two calls cannot both read
  -- the same total and squeeze past the limit.
  PERFORM pg_advisory_xact_lock(hashtext(p_user::text));

  SELECT coalesce(sum(cost_usd), 0) INTO current_spend
  FROM public.ai_usage
  WHERE user_id = p_user;

  IF current_spend + p_cost > p_limit THEN
    RETURN QUERY SELECT current_spend, false;
    RETURN;
  END IF;

  INSERT INTO public.ai_usage (user_id, model, prompt_tokens, completion_tokens, cost_usd)
  VALUES (p_user, p_model, p_prompt_tokens, p_completion_tokens, p_cost);

  RETURN QUERY SELECT current_spend + p_cost, true;
END;
$$;

REVOKE ALL ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC)
  TO service_role;
