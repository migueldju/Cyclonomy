-- Calendario: el ganador de cada etapa, para enseñarlo en la lista de carreras del día sin abrirlas.

CREATE OR REPLACE FUNCTION public.get_calendar(p_league uuid, p_from date DEFAULT NULL::date)
 RETURNS TABLE(race_id bigint, name text, category text, category_name text, country text, start_date date, end_date date, is_stage_race boolean, n_stages integer, entries_close_at timestamp with time zone, entries_open boolean, max_entries integer, my_entry_count integer, status text, stages jsonb)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me public.league_member := public.my_member(p_league);
  lg public.league;
  v_today date := (public.app_now() at time zone 'Europe/Madrid')::date;
begin
  select * into lg from public.league where id = p_league;
  return query
  select rc.id, rc.name, rc.category, c.name, rc.country, rc.start_date, rc.end_date, rc.is_stage_race,
         (select count(*)::int from public.stage s where s.race_id = rc.id),
         rc.entries_close_at, public.app_now() < rc.entries_close_at, c.max_entries::int,
         (select count(*)::int from public.race_entry e join public.race_entry_rider er on er.entry_id = e.id
           where e.race_id = rc.id and e.member_id = me.id),
         case when rc.end_date < v_today then 'finished'
              when public.app_now() >= rc.entries_close_at then 'live'
              else 'upcoming' end,
         coalesce((select jsonb_agg(jsonb_build_object('number', s.number, 'date', s.date,
                   -- ganador de la etapa: de la clasificación completa si existe; si no, de los del juego
                   'winner', case when s.status <> 'scored' and not exists (select 1 from public.result_full x where x.stage_id = s.id) then null else coalesce(
                     (select jsonb_build_object(
                               'name', coalesce(rd.name, sl.rider_name, initcap(replace(f.rider_slug, '-', ' '))),
                               'nationality', coalesce(rd.nationality, sl.nationality),
                               'team', coalesce(sl.team_name, tm.name))
                      from public.result_full f
                      left join public.rider rd on rd.id = f.rider_id
                      left join public.team tm on tm.id = rd.team_id
                      left join public.startlist_rider sl on sl.race_id = rc.id and sl.rider_slug = f.rider_slug
                      where f.stage_id = s.id and f.kind = 'stage' and f.position = 1 limit 1),
                     (select jsonb_build_object('name', rd.name, 'nationality', rd.nationality,
                                                'team', coalesce(sl.team_name, tm.name))
                      from public.result r join public.rider rd on rd.id = r.rider_id
                      left join public.team tm on tm.id = rd.team_id
                      left join public.startlist_rider sl on sl.race_id = rc.id and sl.rider_id = rd.id
                      where r.stage_id = s.id and r.kind = 'stage' and r.position = 1 limit 1)) end) order by s.number)
                   from public.stage s where s.race_id = rc.id), '[]'::jsonb)
  from public.race rc join public.race_category c on c.code = rc.category
  where c.depth_level <= lg.calendar_depth
    and rc.start_date >= coalesce(p_from, make_date(extract(year from v_today)::int, 1, 1))
  order by rc.start_date, rc.name;
end $function$;
