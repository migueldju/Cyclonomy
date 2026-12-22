-- Clasificaciones a mano antes de que cierre la inscripción (la etapa ha acabado antes de lo previsto): se cierra
-- la inscripción al guardarlas y se hacen las alineaciones automáticas, en vez de pedir la lista de salida.
CREATE OR REPLACE FUNCTION public.admin_save_results(p_stage bigint, p_kind text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
    if not exists (select 1 from public.startlist where race_id = rc.id) then
      raise exception 'Antes carga la lista de salida de la carrera';
    end if;
    -- con resultados la carrera ya se ha corrido: si la inscripción seguía abierta (la carga va antes de la llegada
    -- prevista), se cierra ahora y se hacen las alineaciones automáticas
    update public.race set entries_close_at = public.app_now() where id = rc.id and entries_close_at > public.app_now();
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
end $function$;
