-- ============================================================
-- ClikCash — Migración Stripe
-- Ejecutar CUANDO tengas cuenta Stripe, antes de activar pagos
-- Supabase Dashboard → SQL Editor → New query → pegar y ejecutar
-- ============================================================

-- Añadir columna stripe_customer_id a profiles
alter table public.profiles
  add column if not exists stripe_customer_id text;

-- Índice para buscar usuario por Stripe customer ID (el webhook lo necesita)
create index if not exists profiles_stripe_customer_id_idx
  on public.profiles (stripe_customer_id)
  where stripe_customer_id is not null;
