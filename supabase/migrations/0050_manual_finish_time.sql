-- Cargas manuales: la hora de llegada también se puede cargar (si no, se estima con la distancia)
drop function if exists public.admin_save_stage_info(bigint, text, numeric, integer);

create or replace function public.admin_save_stage_info(p_stage bigint, p_start_time text, p_distance numeric,
                                                         p_vertical integer, p_finish_time text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  s public.stage;
  p_start timestamptz;
  p_finish timestamptz;
begin
  perform public.require_app_admin();
  select * into s from public.stage where id = p_stage;
  if not found then raise exception 'Etapa % no existe', p_stage; end if;
  if p_start_time ~ '^\d{1,2}:\d{2}$' then
    p_start := (s.date + p_start_time::time) at time zone 'Europe/Madrid';
  end if;
  if p_finish_time ~ '^\d{1,2}:\d{2}$' then
    p_finish := (s.date + p_finish_time::time) at time zone 'Europe/Madrid';
    if p_finish <= coalesce(p_start, s.start_at, p_finish - interval '1 minute') then
      raise exception 'La llegada tiene que ser posterior a la salida';
    end if;
  end if;
  update public.stage
     set start_at = coalesce(p_start, start_at),
         distance_km = coalesce(p_distance, distance_km),
         vertical_m = coalesce(p_vertical, vertical_m),
         est_finish_at = case when p_finish is not null then p_finish
                              when p_start is null then est_finish_at
                              else p_start + make_interval(secs => coalesce(p_distance, distance_km, 170) / 42.0 * 3600)
                                   + interval '15 minutes' end
   where id = p_stage
  returning * into s;
  if p_start is not null and s.number = (select min(x.number) from public.stage x where x.race_id = s.race_id) then
    update public.race set entries_close_at = p_start
     where id = s.race_id and public.app_now() < entries_close_at and not auto_lineup_done;
  end if;
end $$;

revoke execute on function public.admin_save_stage_info(bigint, text, numeric, integer, text) from public, anon;
grant execute on function public.admin_save_stage_info(bigint, text, numeric, integer, text) to authenticated;

CREATE OR REPLACE FUNCTION public.admin_pending_loads()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_now timestamptz := public.app_now();
  v_today date := (public.app_now() at time zone 'Europe/Madrid')::date;
  out jsonb;
begin
  perform public.require_app_admin();
  select coalesce(jsonb_agg(x order by x->>'date', x->>'order', x->>'race'), '[]'::jsonb) into out from (
    select jsonb_build_object(
             'type', 'info', 'order', '1', 'race_id', r.id, 'stage_id', s.id, 'race', r.name, 'category', r.category,
             'slug', r.pcs_slug, 'season', r.season, 'number', s.number, 'stage_race', r.is_stage_race,
             'last', s.number = (select max(x.number) from public.stage x where x.race_id = r.id),
             'date', s.date, 'start_at', s.start_at, 'est_finish_at', s.est_finish_at, 'distance_km', s.distance_km, 'vertical_m', s.vertical_m) as x
    from public.stage s join public.race r on r.id = s.race_id
    where s.date between v_today and v_today + 1 and s.status = 'scheduled'
    union all
    select jsonb_build_object(
             'type', 'startlist', 'order', '0', 'race_id', r.id, 'race', r.name, 'category', r.category,
             'slug', r.pcs_slug, 'season', r.season, 'stage_race', r.is_stage_race, 'date', r.start_date,
             'riders', (select count(*) from public.startlist sl where sl.race_id = r.id),
             'closes_at', r.entries_close_at, 'lineup_done', r.auto_lineup_done)
    from public.race r
    where (r.start_date between v_today and v_today + 1 or (r.start_date <= v_today and not r.auto_lineup_done))
      and r.end_date >= v_today - 7
    union all
    select jsonb_build_object(
             'type', 'results', 'order', '2', 'race_id', r.id, 'stage_id', s.id, 'race', r.name, 'category', r.category,
             'slug', r.pcs_slug, 'season', r.season, 'number', s.number, 'stage_race', r.is_stage_race,
             'last', s.number = (select max(x.number) from public.stage x where x.race_id = r.id),
             'date', s.date, 'lineup_done', r.auto_lineup_done,
             'loaded', (select coalesce(jsonb_agg(distinct f.kind), '[]'::jsonb) from public.result_full f where f.stage_id = s.id))
    from public.stage s join public.race r on r.id = s.race_id
    where s.status <> 'scored' and s.date between v_today - 7 and v_today
      and coalesce(s.est_finish_at, (s.date + time '18:00') at time zone 'Europe/Madrid') < v_now
  ) q;
  return out;
end $function$;
