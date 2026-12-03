-- ============================================================
-- ClikCash — Business Model Migration: Success Fee
-- EJECUTAR en: Supabase Dashboard → SQL Editor → New query
-- ============================================================
-- Añade campos para el sistema de comisión de venta (8% del beneficio neto).
-- Los primeros 3 artículos vendidos con beneficio son GRATIS.
-- A partir del 4º, se cobra un 8% del beneficio neto via Stripe.
-- ============================================================

-- Campos en la tabla items para rastrear el pago de la comisión
ALTER TABLE public.items
  ADD COLUMN IF NOT EXISTS success_fee_paid   boolean     DEFAULT false,
  ADD COLUMN IF NOT EXISTS success_fee_amount numeric(10,2) DEFAULT 0;

-- Índice para acelerar el conteo de ventas gratuitas por usuario
CREATE INDEX IF NOT EXISTS idx_items_fee_check
  ON public.items (user_id, status, success_fee_paid)
  WHERE status = 'sold';
