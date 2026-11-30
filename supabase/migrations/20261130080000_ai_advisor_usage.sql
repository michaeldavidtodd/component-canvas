-- Advisor usage, one row per request, so a shared OpenRouter key cannot be spent
-- without limit by any single account.

CREATE TABLE public.ai_usage (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  model TEXT NOT NULL,
  prompt_tokens INTEGER NOT NULL,
  completion_tokens INTEGER NOT NULL,
  cost_usd NUMERIC(12, 6) NOT NULL
);

ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

-- No policies on purpose: the table is written and read only by the
-- security-definer function below, which the edge function calls with the
-- service role. A user who could insert here could credit themselves.

CREATE INDEX idx_ai_usage_user_created ON public.ai_usage(user_id, created_at DESC);

-- Charge one request against an account's budget. Returns the spend after the
-- charge and whether it was allowed; a refused charge records nothing.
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

REVOKE ALL ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ai_advisor_charge(UUID, TEXT, INTEGER, INTEGER, NUMERIC, NUMERIC) TO service_role;
