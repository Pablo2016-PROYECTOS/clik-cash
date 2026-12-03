-- ClikCash — Migración: créditos de IA
-- Añade la columna ai_credits a la tabla profiles.
-- Los usuarios nuevos empiezan con 20 créditos (suficiente para explorar bien la app).
-- Los usuarios existentes también reciben 20 créditos al ejecutar esta migración.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS ai_credits integer DEFAULT 20;

-- Dar 20 créditos a usuarios existentes que aún tienen NULL o 0
UPDATE public.profiles
  SET ai_credits = 20
  WHERE ai_credits IS NULL OR ai_credits = 0;
