-- =====================================================================================
-- 0049 · Carga asistida: el administrador abre las páginas de PCS (en la app o copiándolas) y la app guarda lo que
--        lee. Lo que falta por cargar, y guardar horarios, listas de salida y clasificaciones como la ingesta.
-- =====================================================================================

-- Lo que falta por cargar, con lo necesario para formar el enlace de PCS:
--   · info       etapas de hoy y mañana aún sin correr (hora de salida, distancia, desnivel)
--   · startlist  carreras que empiezan hoy o mañana, o ya empezadas sin las alineaciones cerradas
--   · results    etapas de los últimos 7 días ya terminadas (según la llegada estimada) y sin puntuar
create or replace function public.admin_pending_loads() returns jsonb
language plpgsql stable security definer set search_path = public as $$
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
             'date', s.date, 'start_at', s.start_at, 'distance_km', s.distance_km, 'vertical_m', s.vertical_m) as x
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
end $$;

-- Hora de salida (hora de España, como la da PCS: «HH:MM» del día de la etapa), distancia y desnivel. La llegada se
-- estima como hace la ingesta; si es la primera etapa, la inscripción cierra a la hora de salida (si aún no ha cerrado).
create or replace function public.admin_save_stage_info(p_stage bigint, p_start_time text, p_distance numeric,
                                                        p_vertical integer) returns void
language plpgsql security definer set search_path = public as $$
declare
  s public.stage;
  p_start timestamptz;
begin
  perform public.require_app_admin();
  select * into s from public.stage where id = p_stage;
  if not found then raise exception 'Etapa % no existe', p_stage; end if;
  if p_start_time ~ '^\d{1,2}:\d{2}$' then
    p_start := (s.date + p_start_time::time) at time zone 'Europe/Madrid';
  end if;
  update public.stage
     set start_at = coalesce(p_start, start_at),
         distance_km = coalesce(p_distance, distance_km),
         vertical_m = coalesce(p_vertical, vertical_m),
         est_finish_at = case when p_start is null then est_finish_at
                              else p_start + make_interval(secs => coalesce(p_distance, distance_km, 170) / 42.0 * 3600)
                                   + interval '15 minutes' end
   where id = p_stage
  returning * into s;
  if p_start is not null and s.number = (select min(x.number) from public.stage x where x.race_id = s.race_id) then
    update public.race set entries_close_at = p_start
     where id = s.race_id and public.app_now() < entries_close_at and not auto_lineup_done;
  end if;
end $$;

-- Lista de salida: la del juego (ciclistas que puntúan) y la completa (para enseñarla). Si la inscripción ya cerró,
-- alineaciones automáticas de quien no se inscribió.
create or replace function public.admin_save_startlist(p_race bigint, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  n_all integer;
  n_ours integer;
  v_lineup boolean := false;
begin
  perform public.require_app_admin();
  delete from public.startlist where race_id = p_race;
  insert into public.startlist (race_id, rider_id)
  select distinct p_race, r.id
  from jsonb_to_recordset(p_rows) as x(slug text) join public.rider r on r.pcs_slug = x.slug
  on conflict do nothing;
  get diagnostics n_ours = row_count;
  delete from public.startlist_rider where race_id = p_race;
  insert into public.startlist_rider (race_id, rider_slug, rider_name, nationality, bib, team_name, rider_id)
  select p_race, x.slug, x.name, x.nationality, x.bib, coalesce(x.team, 'Sin equipo'), r.id
  from jsonb_to_recordset(p_rows) as x(slug text, name text, nationality text, bib integer, team text)
  left join public.rider r on r.pcs_slug = x.slug
  on conflict do nothing;
  get diagnostics n_all = row_count;
  if public.app_now() >= (select entries_close_at from public.race where id = p_race)
     and not (select auto_lineup_done from public.race where id = p_race) then
    perform public.auto_lineup(p_race);
    v_lineup := true;
    update public.ingest_task set status = 'done', last_error = null, updated_at = now()
     where race_id = p_race and kind in ('lineup', 'startlist') and status <> 'done';
  end if;
  return jsonb_build_object('riders', n_all, 'ours', n_ours, 'lineup', v_lineup);
end $$;

-- Una clasificación de una etapa (stage, gc, points o kom), en orden: la completa (para enseñarla) y la de los
-- ciclistas del juego. En vueltas, el 1.º de la montaña es el líder de la montaña tras la etapa. Con el resultado de la
-- etapa (o de la clásica) se calculan los puntos; al recargar cualquier clasificación se recalculan.
create or replace function public.admin_save_results(p_stage bigint, p_kind text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s public.stage;
  rc public.race;
  n_all integer;
  n_ours integer;
  v_scored boolean := false;
begin
  perform public.require_app_admin();
  if p_kind not in ('stage', 'gc', 'points', 'kom') then raise exception 'Clasificación no válida: %', p_kind; end if;
  select * into s from public.stage where id = p_stage;
  if not found then raise exception 'Etapa % no existe', p_stage; end if;
  select * into rc from public.race where id = s.race_id;
  if not rc.auto_lineup_done then
    if public.app_now() < rc.entries_close_at or not exists (select 1 from public.startlist where race_id = rc.id) then
      raise exception 'Antes carga la lista de salida de la carrera';
    end if;
    perform public.auto_lineup(rc.id);
  end if;

  delete from public.result_full where stage_id = p_stage and kind = p_kind;
  insert into public.result_full (stage_id, kind, position, rider_slug, rider_id)
  select p_stage, p_kind, x.position, x.slug, r.id
  from jsonb_to_recordset(p_rows) as x(slug text, position integer)
  left join public.rider r on r.pcs_slug = x.slug
  where x.position >= 1
  on conflict do nothing;
  get diagnostics n_all = row_count;

  delete from public.result where stage_id = p_stage and kind = p_kind;
  insert into public.result (stage_id, kind, rider_id, position)
  select p_stage, p_kind, r.id, x.position
  from jsonb_to_recordset(p_rows) as x(slug text, position integer)
  join public.rider r on r.pcs_slug = x.slug
  where x.position >= 1
  on conflict do nothing;
  get diagnostics n_ours = row_count;

  if p_kind = 'kom' and rc.is_stage_race then
    delete from public.result where stage_id = p_stage and kind = 'kom_leader';
    delete from public.result_full where stage_id = p_stage and kind = 'kom_leader';
    insert into public.result_full (stage_id, kind, position, rider_slug, rider_id)
    select p_stage, 'kom_leader', 1, f.rider_slug, f.rider_id from public.result_full f
    where f.stage_id = p_stage and f.kind = 'kom' order by f.position limit 1;
    insert into public.result (stage_id, kind, rider_id, position)
    select p_stage, 'kom_leader', r.rider_id, 1 from public.result r
    where r.stage_id = p_stage and r.kind = 'kom' order by r.position limit 1;
  end if;

  update public.stage set status = 'finished' where id = p_stage and status = 'scheduled';
  if exists (select 1 from public.result where stage_id = p_stage and kind = 'stage') then
    perform public.score_stage(p_stage);
    v_scored := true;
    update public.ingest_task set status = 'done', last_error = null, updated_at = now()
     where stage_id = p_stage and kind = 'results' and status <> 'done';
  end if;
  return jsonb_build_object('riders', n_all, 'ours', n_ours, 'scored', v_scored);
end $$;

revoke execute on function public.admin_pending_loads() from public, anon;
revoke execute on function public.admin_save_stage_info(bigint, text, numeric, integer) from public, anon;
revoke execute on function public.admin_save_startlist(bigint, jsonb) from public, anon;
revoke execute on function public.admin_save_results(bigint, text, jsonb) from public, anon;
grant execute on function public.admin_pending_loads() to authenticated;
grant execute on function public.admin_save_stage_info(bigint, text, numeric, integer) to authenticated;
grant execute on function public.admin_save_startlist(bigint, jsonb) to authenticated;
grant execute on function public.admin_save_results(bigint, text, jsonb) to authenticated;
