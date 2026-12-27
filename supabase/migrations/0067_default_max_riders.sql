-- Máximo de ciclistas por equipo por defecto en las ligas nuevas: 30 (antes, 22). Las que ya existen no cambian.

alter table public.league alter column max_riders set default 30;

CREATE OR REPLACE FUNCTION public.create_league(p_name text, p_team_name text, p_settings jsonb DEFAULT '{}'::jsonb, p_country text DEFAULT NULL::text)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  s jsonb := coalesce(p_settings, '{}');
  v_id uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión para crear una liga'; end if;
  insert into public.league (name, admin_id, invite_code, max_riders, calendar_depth, market_size, market_hour,
                             clauses_enabled, payout_mode, payout_per_point, payout_by_position, next_market_at,
                             scoring_system, wt_split, catch_up_enabled)
  values (trim(p_name), auth.uid(), public.gen_invite_code(),
          coalesce((s->>'max_riders')::smallint, 30),
          coalesce((s->>'calendar_depth')::smallint, 2),
          coalesce((s->>'market_size')::smallint, 10),
          coalesce((s->>'market_hour')::smallint, 8),
          coalesce((s->>'clauses_enabled')::boolean, true),
          coalesce((s->>'payout_mode')::public.payout_mode, 'per_point'),
          coalesce((s->>'payout_per_point')::integer, 100),
          coalesce((select array_agg(x::bigint) from jsonb_array_elements_text(s->'payout_by_position') x), '{}'),
          public.app_now(),
          coalesce(s->>'scoring_system', 'cyclonomy'),
          coalesce((s->>'wt_split')::boolean, true),
          coalesce((s->>'catch_up_enabled')::boolean, false))
  returning id into v_id;
  -- la semana de creación cuenta como ya iniciada: el primer cambio de semana es el próximo lunes
  insert into public.week_run (league_id, week_start) values (v_id, public.week_start(public.app_now()));
  perform public.add_member(v_id, auth.uid(), trim(p_team_name), p_country);
  perform public.resolve_market(v_id);          -- primer mercado
  return v_id;
end $function$;
