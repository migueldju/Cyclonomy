-- Clasificaciones a mano de las etapas de hoy a cualquier hora (antes solo pasada la llegada prevista): por si
-- termina antes de tiempo. Las de hoy siguen en la lista aunque ya estén puntuadas, por si hay que corregirlas. Cada carga de clasificaciones lleva su llegada prevista para avisar si aún no ha llegado.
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
             'date', s.date, 'lineup_done', r.auto_lineup_done, 'est_finish_at', s.est_finish_at,
             'loaded', (select coalesce(jsonb_agg(distinct f.kind), '[]'::jsonb) from public.result_full f where f.stage_id = s.id))
    from public.stage s join public.race r on r.id = s.race_id
    where (s.status <> 'scored' or s.date = v_today) and s.date between v_today - 7 and v_today
  ) q;
  return out;
end $function$;
