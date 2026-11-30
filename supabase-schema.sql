-- ============================================================
-- ClikCash — Esquema Supabase
-- Ejecutar en: Supabase Dashboard → SQL Editor → New query
-- ============================================================

-- Tabla de perfiles (una fila por usuario)
create table if not exists public.profiles (
  id        uuid references auth.users on delete cascade primary key,
  language  text not null default 'es',
  currency  text not null default 'EUR',
  plan      text not null default 'free',
  created_at timestamptz not null default now()
);

-- Tabla de artículos
create table if not exists public.items (
  id              text primary key,
  user_id         uuid references auth.users on delete cascade not null,
  name            text not null,
  category        text not null,
  photo_base64    text,
  buy_price       numeric(10,2) not null default 0,
  sell_price_est  numeric(10,2) not null default 0,
  sell_price_real numeric(10,2),
  platform        text not null,
  shipping_est    numeric(10,2) not null default 0,
  shipping_real   numeric(10,2),
  status          text not null default 'available',
  notes           text,
  created_at      timestamptz not null default now(),
  sold_at         timestamptz
);

-- Seguridad por filas (cada usuario solo ve sus datos)
alter table public.profiles enable row level security;
alter table public.items    enable row level security;

-- Políticas de profiles
create policy "perfil_propio_select" on public.profiles for select using (auth.uid() = id);
create policy "perfil_propio_insert" on public.profiles for insert with check (auth.uid() = id);
create policy "perfil_propio_update" on public.profiles for update using (auth.uid() = id);

-- Políticas de items
create policy "items_propios_select" on public.items for select using (auth.uid() = user_id);
create policy "items_propios_insert" on public.items for insert with check (auth.uid() = user_id);
create policy "items_propios_update" on public.items for update using (auth.uid() = user_id);
create policy "items_propios_delete" on public.items for delete using (auth.uid() = user_id);

-- Trigger: crear perfil automáticamente al registrarse
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id)
  values (new.id)
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
