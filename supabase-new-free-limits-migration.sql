-- ClikCash — Ajuste límites plan Free
-- Reduce créditos de IA iniciales de 20 a 7 para nuevos usuarios.
-- Los usuarios existentes CONSERVAN sus créditos actuales (no se modifica ninguna fila).

ALTER TABLE public.profiles
  ALTER COLUMN ai_credits SET DEFAULT 7;
