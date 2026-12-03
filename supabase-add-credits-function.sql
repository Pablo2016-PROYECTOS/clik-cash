-- ClikCash — Función SQL: add_ai_credits
-- Suma créditos de IA de forma segura (evita race conditions).
-- Llamada desde stripe-webhook tras un pago de success_fee.

CREATE OR REPLACE FUNCTION add_ai_credits(p_user_id uuid, p_amount integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.profiles
  SET ai_credits = ai_credits + p_amount
  WHERE id = p_user_id;
END;
$$;
