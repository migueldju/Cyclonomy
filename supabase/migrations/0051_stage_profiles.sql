-- =====================================================================================
-- 0051 · Perfiles de etapa: el administrador sube el GPX de una etapa (se procesa en la app) y se guarda su perfil
--        ya listo para dibujar: una altitud cada «step_m» metros, la distancia y el desnivel positivo.
-- =====================================================================================

create table if not exists public.stage_profile (
  stage_id   bigint primary key references public.stage(id) on delete cascade,
  step_m     integer not null check (step_m between 10 and 1000),
  elev       smallint[] not null check (cardinality(elev) between 2 and 20000),
  total_km   numeric(6, 2) not null check (total_km > 0),
  gain_m     integer not null check (gain_m >= 0),
  updated_at timestamptz not null default now()
);
alter table public.stage_profile enable row level security;   -- solo por las funciones de abajo

-- Etapas de una carrera que tienen perfil (para saber cuáles se pueden desplegar sin pedir todos los perfiles)
create or replace function public.race_profile_stages(p_race bigint) returns bigint[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(p.stage_id order by s.number), '{}')
  from public.stage_profile p join public.stage s on s.id = p.stage_id
  where s.race_id = p_race and auth.uid() is not null
$$;

-- El perfil de una etapa, o null si no tiene
create or replace function public.stage_profile(p_stage bigint) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('stage_id', p.stage_id, 'step_m', p.step_m, 'elev', to_jsonb(p.elev),
                            'total_km', p.total_km, 'gain_m', p.gain_m)
  from public.stage_profile p
  where p.stage_id = p_stage and auth.uid() is not null
$$;

-- Guarda (o sustituye) el perfil de una etapa. Si la etapa aún no tiene distancia o desnivel, se toman del GPX.
create or replace function public.admin_save_stage_profile(p_stage bigint, p_step_m integer, p_elev integer[],
                                                           p_total_km numeric, p_gain_m integer)
returns void language plpgsql security definer set search_path = public as $$
begin
  perform public.require_app_admin();
  if not exists (select 1 from public.stage where id = p_stage) then
    raise exception 'Etapa % no existe', p_stage;
  end if;
  if exists (select 1 from unnest(p_elev) e where e is null or e < -500 or e > 9000) then
    raise exception 'Altitudes fuera de rango';
  end if;
  insert into public.stage_profile (stage_id, step_m, elev, total_km, gain_m, updated_at)
  values (p_stage, p_step_m, p_elev::smallint[], round(p_total_km, 2), p_gain_m, now())
  on conflict (stage_id) do update
    set step_m = excluded.step_m, elev = excluded.elev, total_km = excluded.total_km,
        gain_m = excluded.gain_m, updated_at = now();
  update public.stage
     set distance_km = coalesce(distance_km, round(p_total_km, 1)),
         vertical_m = coalesce(vertical_m, p_gain_m)
   where id = p_stage;
end $$;

create or replace function public.admin_delete_stage_profile(p_stage bigint) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_app_admin();
  delete from public.stage_profile where stage_id = p_stage;
end $$;

revoke execute on function public.race_profile_stages(bigint) from public, anon;
revoke execute on function public.stage_profile(bigint) from public, anon;
revoke execute on function public.admin_save_stage_profile(bigint, integer, integer[], numeric, integer) from public, anon;
revoke execute on function public.admin_delete_stage_profile(bigint) from public, anon;
grant execute on function public.race_profile_stages(bigint) to authenticated;
grant execute on function public.stage_profile(bigint) to authenticated;
grant execute on function public.admin_save_stage_profile(bigint, integer, integer[], numeric, integer) to authenticated;
grant execute on function public.admin_delete_stage_profile(bigint) to authenticated;
