-- País de cada equipo ciclista, para poner su bandera en las etapas que gana un equipo (contrarreloj por equipos).
-- Lo mantiene la ingesta; la clave es el nombre en minúsculas y solo con letras y cifras, porque cada
-- fuente pone los guiones y espacios a su manera.

create table if not exists public.team_country (
  name_key text primary key check (name_key ~ '^[a-z0-9]+$'),
  country  text not null check (country ~ '^[a-z]{2}$')
);
alter table public.team_country enable row level security;      -- solo se lee desde las funciones
revoke all on public.team_country from anon, authenticated;

create or replace function public.stage_winner(p_ttt boolean, p_winner jsonb) returns jsonb
language sql stable set search_path = public as $$
  select case when p_ttt and p_winner is not null
              then jsonb_build_object(
                     'name', coalesce(p_winner->>'team', p_winner->>'name'),
                     'nationality', (select c.country from public.team_country c where c.name_key = regexp_replace(lower(p_winner->>'team'), '[^a-z0-9]+', '', 'g')),
                     'team', null)
              else p_winner end
$$;
