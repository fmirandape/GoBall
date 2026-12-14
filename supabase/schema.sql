-- CanchaGo: esquema de base de datos para Supabase (plan gratis).
-- Pegar completo en Supabase > SQL Editor > New query > Run.
-- Es idempotente: se puede volver a correr sin romper nada.

create extension if not exists btree_gist;

-- Dueños de complejos. El id es el mismo que el usuario de Supabase Auth.
create table if not exists public.owners (
  id uuid primary key references auth.users (id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) between 3 and 40),
  business_name text not null,
  owner_name text not null default '',
  city text not null default '',
  whatsapp text,
  created_at timestamptz not null default now()
);

create table if not exists public.courts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.owners (id) on delete cascade,
  name text not null,
  sport text not null check (sport in ('soccer', 'basketball', 'padel')),
  description text not null default '',
  address text not null default '',
  city text not null default '',
  price_per_hour numeric(10, 2) not null check (price_per_hour >= 0),
  images text[] not null default '{}',
  amenities text[] not null default '{}',
  open_time time not null default '08:00',
  close_time time not null default '23:00',
  available boolean not null default true,
  created_at timestamptz not null default now()
);
create index if not exists courts_owner_idx on public.courts (owner_id);

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  court_id uuid not null references public.courts (id) on delete cascade,
  owner_id uuid not null references public.owners (id) on delete cascade,
  date date not null,
  start_time time not null,
  hours int not null check (hours between 1 and 6),
  total_price numeric(10, 2) not null,
  guest_name text not null check (length(guest_name) between 2 and 80),
  guest_phone text not null check (length(regexp_replace(guest_phone, '\D', '', 'g')) between 8 and 15),
  status text not null default 'confirmed' check (status in ('confirmed', 'pending', 'cancelled', 'completed')),
  code text not null default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now(),
  -- Rango horario para impedir reservas superpuestas en la misma cancha
  slot tsrange generated always as (
    tsrange(date + start_time, date + start_time + make_interval(hours => hours), '[)')
  ) stored
);
create index if not exists bookings_owner_date_idx on public.bookings (owner_id, date);
do $$ begin
  alter table public.bookings add constraint bookings_no_overlap
    exclude using gist (court_id with =, slot with &&) where (status <> 'cancelled');
exception when duplicate_object or duplicate_table then null; end $$;

-- Seguridad por filas (RLS)
alter table public.owners enable row level security;
alter table public.courts enable row level security;
alter table public.bookings enable row level security;

drop policy if exists "owners public read" on public.owners;
create policy "owners public read" on public.owners for select using (true);
drop policy if exists "owners insert self" on public.owners;
create policy "owners insert self" on public.owners for insert with check (auth.uid() = id);
drop policy if exists "owners update self" on public.owners;
create policy "owners update self" on public.owners for update using (auth.uid() = id);

drop policy if exists "courts public read" on public.courts;
create policy "courts public read" on public.courts for select using (true);
drop policy if exists "courts owner write" on public.courts;
create policy "courts owner write" on public.courts for all
  using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

-- Las reservas (con nombre y teléfono del jugador) solo las ve y edita su dueño.
-- Los jugadores no leen ni escriben la tabla directo: usan las funciones de abajo.
drop policy if exists "bookings owner read" on public.bookings;
create policy "bookings owner read" on public.bookings for select using (auth.uid() = owner_id);
drop policy if exists "bookings owner update" on public.bookings;
create policy "bookings owner update" on public.bookings for update using (auth.uid() = owner_id);

-- Horarios ocupados de una cancha en un día (sin datos personales).
create or replace function public.booked_slots(p_court_id uuid, p_date date)
returns table (start_time time, hours int)
language sql stable security definer set search_path = public as $$
  select b.start_time, b.hours from public.bookings b
  where b.court_id = p_court_id and b.date = p_date and b.status <> 'cancelled';
$$;

-- Crea una reserva de invitado. El precio se calcula aquí, no en el navegador.
create or replace function public.create_booking(
  p_court_id uuid, p_date date, p_start_time time, p_hours int,
  p_guest_name text, p_guest_phone text
) returns table (id uuid, code text, total_price numeric)
language plpgsql security definer set search_path = public as $$
declare c public.courts;
begin
  select * into c from public.courts where courts.id = p_court_id and available;
  if not found then raise exception 'Cancha no disponible'; end if;
  if p_date < current_date or p_date > current_date + 60 then raise exception 'Fecha fuera de rango'; end if;
  if p_start_time < c.open_time
     or extract(epoch from p_start_time) + p_hours * 3600 > extract(epoch from c.close_time) then
    raise exception 'Horario fuera del horario de la cancha';
  end if;
  return query
    insert into public.bookings (court_id, owner_id, date, start_time, hours, total_price, guest_name, guest_phone)
    values (c.id, c.owner_id, p_date, p_start_time, p_hours, c.price_per_hour * p_hours, trim(p_guest_name), trim(p_guest_phone))
    returning bookings.id, bookings.code, bookings.total_price;
exception when exclusion_violation then
  raise exception 'Ese horario ya fue reservado';
end $$;

revoke all on function public.booked_slots(uuid, date) from public;
revoke all on function public.create_booking(uuid, date, time, int, text, text) from public;
grant execute on function public.booked_slots(uuid, date) to anon, authenticated;
grant execute on function public.create_booking(uuid, date, time, int, text, text) to anon, authenticated;

-- Al registrarse un dueño, crea su fila en owners con los datos del formulario.
create or replace function public.handle_new_owner()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.raw_user_meta_data ->> 'slug' is not null then
    insert into public.owners (id, slug, business_name, owner_name, city, whatsapp)
    values (
      new.id,
      lower(new.raw_user_meta_data ->> 'slug'),
      coalesce(new.raw_user_meta_data ->> 'business_name', 'Mi complejo'),
      coalesce(new.raw_user_meta_data ->> 'owner_name', ''),
      coalesce(new.raw_user_meta_data ->> 'city', ''),
      nullif(new.raw_user_meta_data ->> 'whatsapp', '')
    );
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created_owner on auth.users;
create trigger on_auth_user_created_owner
  after insert on auth.users
  for each row execute function public.handle_new_owner();
