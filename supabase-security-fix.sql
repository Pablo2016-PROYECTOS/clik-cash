-- ============================================================
-- ClikCash — Security Fix: Bloquear auto-upgrade de plan
-- EJECUTAR en: Supabase Dashboard → SQL Editor → New query
-- ============================================================
-- VULNERABILIDAD: La política RLS perfil_propio_update permite
-- a cualquier usuario autenticado actualizar TODOS los campos
-- de su perfil, incluyendo `plan` y `stripe_customer_id`.
-- Un usuario podría ejecutar desde la consola del navegador:
--   supabase.from('profiles').update({ plan: 'business' }).eq('id', user.id)
-- y obtener el plan Business sin pagar.
--
-- SOLUCIÓN: Trigger BEFORE UPDATE que, cuando el llamante es
-- un usuario autenticado (no el service_role), congela los
-- campos `plan` y `stripe_customer_id` a sus valores actuales.
-- El service_role (usado por stripe-webhook) no tiene JWT sub,
-- por lo que sus actualizaciones sí se aplican correctamente.
-- ============================================================

CREATE OR REPLACE FUNCTION public.guard_plan_update()
RETURNS TRIGGER AS $$
DECLARE
  _jwt_sub text;
BEGIN
  -- Si la llamada viene de un usuario autenticado (tiene JWT sub),
  -- forzar que plan y stripe_customer_id no cambien.
  -- El service_role (stripe-webhook) no tiene sub → puede actualizarlos.
  _jwt_sub := current_setting('request.jwt.claim.sub', true);

  IF _jwt_sub IS NOT NULL AND _jwt_sub != '' THEN
    NEW.plan               := OLD.plan;
    NEW.stripe_customer_id := OLD.stripe_customer_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS guard_plan_update_trigger ON public.profiles;
CREATE TRIGGER guard_plan_update_trigger
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_plan_update();
