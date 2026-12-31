-- Al blindar a un ciclista, su cláusula vale un 10 % más desde ese momento hasta que termina el blindaje.
-- El extra no se guarda en ownership.clause (que sigue siendo la que fija el dueño): se suma al leerla y al pagarla, así
-- desaparece solo el lunes en que acaba, y renovar el blindaje no lo acumula.
create or replace function public.live_clause(p_clause bigint, p_locked_week date, p_at timestamptz)
returns bigint language sql stable set search_path = public as $$
  select case when p_locked_week >= public.week_start(p_at) then round(p_clause * 1.1)::bigint else p_clause end
$$;
revoke all on function public.live_clause(bigint, date, timestamptz) from public, anon, authenticated;

drop function public.get_roster(uuid, uuid);
CREATE OR REPLACE FUNCTION public.get_roster(p_league uuid, p_member uuid DEFAULT NULL::uuid)
 RETURNS TABLE(ownership_id bigint, rider_id bigint, rider_name text, pro_team text, nationality text, age integer, market_value bigint, price_paid bigint, clause bigint, clause_base bigint, locked boolean, locked_next boolean, lock_cost bigint, season_points integer, league_points integer, status text, available_from timestamp with time zone, for_sale boolean, game_offer_id bigint, game_offer_amount bigint, game_offer_expires timestamp with time zone, transferable boolean, photo_url text, trend integer, clause_set bigint)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_scheme text := public.league_scheme(p_league);
  me public.league_member := public.my_member(p_league);
  v_target uuid := coalesce(p_member, me.id);
  v_mine boolean := coalesce(p_member, me.id) = me.id;
  v_now timestamptz := public.app_now();
  v_season integer := extract(year from public.app_now() at time zone 'Europe/Madrid');
begin
  if not exists (select 1 from public.league_member where id = v_target and league_id = p_league) then
    raise exception 'Ese jugador no está en esta liga';
  end if;
  return query
  select o.id, r.id, r.name, t.name, r.nationality, public.age_at(r.birthdate)::int,
         public.rider_value(r.id, v_scheme), o.price_paid, public.live_clause(o.clause, o.locked_week, v_now),   -- con el 10 % del blindaje
         public.clause_base(o.price_paid, r.id, p_league),                   -- base de la cláusula
         public.is_locked(o.locked_from, o.locked_week, v_now),         -- blindado esta semana
         coalesce(o.locked_week = public.week_start(v_now) + 7, false),     -- blindado la que viene
         round(public.rider_value(r.id, v_scheme) * 0.08)::bigint,          -- lo que cuesta blindarlo
         coalesce(sp.points, 0),
         coalesce((select sum(ms.points)::int from public.member_score ms
                   where ms.member_id = v_target and ms.rider_id = r.id), 0),
         case when o.pending_member_id = v_target then 'incoming'
              when o.pending_member_id is not null then 'leaving'
              when o.eligible_from > v_now then 'incoming'
              else 'ok' end,
         coalesce(o.transfer_at, case when o.eligible_from > v_now then o.eligible_from end),
         case when v_mine then o.for_sale else false end,
         g.id, g.amount, g.expires_at,
         o.member_id = v_target and o.pending_member_id is null,   -- se puede ofertar o pagar su cláusula
         r.photo_url,
         public.rider_trend(r.id, v_scheme),
         o.clause                                                            -- la que fijó su dueño, sin el 10 %
  from public.ownership o
  join public.rider r on r.id = o.rider_id
  left join public.team t on t.id = r.team_id
  left join public.rider_season_points sp on sp.rider_id = r.id and sp.season = v_season and sp.scheme = v_scheme
  left join lateral (select go.id, go.amount, go.expires_at from public.game_offer go
                     where v_mine and go.ownership_id = o.id and go.status = 'open' and go.expires_at > v_now
                     order by go.created_at desc limit 1) g on true
  where o.league_id = p_league and (o.member_id = v_target or o.pending_member_id = v_target)
  order by public.rider_value(r.id, v_scheme) desc;
end $function$;
revoke all on function public.get_roster(uuid, uuid) from public, anon;
grant execute on function public.get_roster(uuid, uuid) to authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_rider(p_league uuid, p_rider bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me public.league_member := public.my_member(p_league);
  v_scheme text := public.league_scheme(p_league);
  v_season integer := extract(year from public.app_now() at time zone 'Europe/Madrid');
  v_today date := (public.app_now() at time zone 'Europe/Madrid')::date;
begin
  if not exists (select 1 from public.rider where id = p_rider) then
    raise exception 'El ciclista no existe';
  end if;
  return jsonb_build_object(
    'rider', (select jsonb_build_object(
                'id', r.id, 'name', r.name, 'pro_team', t.name, 'nationality', r.nationality,
                'age', public.age_at(r.birthdate)::int, 'market_value', public.rider_value(r.id, v_scheme),
                'season_points', coalesce((select sp.points from public.rider_season_points sp
                                           where sp.rider_id = r.id and sp.season = v_season and sp.scheme = v_scheme), 0),
                'photo', case when r.photo_url is null then null else jsonb_build_object(
                           'url', r.photo_url, 'author', r.photo_author, 'license', r.photo_license,
                           'license_url', r.photo_license_url, 'page_url', r.photo_page_url) end)
              from public.rider r left join public.team t on t.id = r.team_id where r.id = p_rider),
    'owner', (select jsonb_build_object('member_id', m.id, 'team_name', m.team_name, 'is_mine', m.id = me.id,
                                        'clause', public.live_clause(o.clause, o.locked_week, public.app_now()),
                                        'locked', coalesce(public.is_locked(o.locked_from, o.locked_week, public.app_now()), false))
              from public.ownership o join public.league_member m on m.id = o.member_id
              where o.league_id = p_league and o.rider_id = p_rider),
    'values', coalesce((
      select jsonb_agg(jsonb_build_object('day', h.day, 'value', h.value) order by h.day)
      from public.rider_value_history h
      where h.rider_id = p_rider and h.scheme = v_scheme and h.day > v_today - 365 and h.day <= v_today), '[]'::jsonb),
    'results', coalesce((
      select jsonb_agg(jsonb_build_object(
               'stage_id', x.stage_id, 'race_key', x.race_key, 'race_start', x.race_start, 'race_end', x.race_end,
               'race_name', x.race_name, 'country', x.country, 'category', x.category,
               'is_stage_race', x.is_stage_race, 'number', x.number, 'date', x.date, 'kind', x.kind,
               'position', x.position, 'points', x.points)
             order by x.date desc, x.kind_order)
      from (
        -- resultados del juego
        (select s.id stage_id, 'g' || rc.id race_key, rc.start_date race_start, rc.end_date race_end, rc.name race_name, rc.country, rc.category, rc.is_stage_race, s.number, s.date,
                res.kind, res.position,
                case res.kind when 'stage' then 0 when 'gc' then 1 when 'points' then 2 else 3 end kind_order,
                coalesce((select sum(rs.points)::int from public.rider_score rs
                          where rs.stage_id = s.id and rs.rider_id = p_rider and rs.scheme = v_scheme
                            and rs.kind = case res.kind when 'stage' then (case when rc.is_stage_race then 'stage' else 'oneday' end)
                                                        when 'gc' then 'gc' when 'points' then 'points_final'
                                                        else 'kom_final' end), 0) points
         from public.result res
         join public.stage s on s.id = res.stage_id
         join public.race rc on rc.id = s.race_id
         where res.rider_id = p_rider and s.date <= v_today
           and (res.kind = 'stage'
                or (rc.is_stage_race and res.kind in ('gc', 'points', 'kom')
                    and s.number = (select max(s2.number) from public.stage s2 where s2.race_id = rc.id))))
        union all
        -- historial: los puntos son los que daría la tabla de puntuación de la liga
        (select null::bigint, 'h' || h.season || '-' || h.race_slug,
                min(h.date) over (partition by h.season, h.race_slug), max(h.date) over (partition by h.season, h.race_slug),
                h.race_name, h.country, h.category, h.is_stage_race, h.number, h.date, h.kind, h.position,
                case h.kind when 'stage' then 0 when 'gc' then 1 when 'points' then 2 else 3 end,
                coalesce((select sr.points from public.scoring_points sr
                          where sr.scheme = v_scheme and sr.grp = public.scoring_group(v_scheme, h.category, h.race_slug)
                            and sr.position = h.position
                            and sr.kind = case h.kind when 'stage' then (case when h.is_stage_race then 'stage' else 'oneday' end)
                                                      when 'gc' then 'gc' when 'points' then 'points_final'
                                                      else 'kom_final' end), 0)
         from public.rider_history_result h
         where h.rider_id = p_rider and h.date <= v_today
           -- si la carrera también está en el calendario del juego, valen sus resultados (no se repiten)
           and not exists (select 1 from public.race g where g.pcs_slug = h.race_slug and g.season = h.season))
        order by 10 desc
        limit 600) x), '[]'::jsonb));
end $function$;

CREATE OR REPLACE FUNCTION public.pay_clause(p_ownership bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o public.ownership;
  lg public.league;
  m public.league_member;
  v_now timestamptz := public.app_now();
  madrid timestamp := public.app_now() at time zone 'Europe/Madrid';
  v_week timestamptz := public.week_start(public.app_now())::timestamp at time zone 'Europe/Madrid';
begin
  select * into o from public.ownership where id = p_ownership;
  if not found then raise exception 'Ese ciclista ya no pertenece a ese jugador'; end if;
  m := public.my_member(o.league_id);
  -- los clausulazos de una liga, de uno en uno: así se cuentan bien los límites de la semana
  select * into lg from public.league where id = o.league_id for no key update;
  select * into o from public.ownership where id = p_ownership for update;
  if not found then raise exception 'Ese ciclista ya no pertenece a ese jugador'; end if;
  if not lg.clauses_enabled then raise exception 'Los clausulazos están desactivados en esta liga'; end if;
  if extract(isodow from madrid) = 7 and extract(hour from madrid) >= 14 then
    raise exception 'Los clausulazos están cerrados los domingos de 14:00 a 24:00';
  end if;
  if o.member_id = m.id then raise exception 'Este ciclista ya es tuyo'; end if;
  if o.pending_member_id is not null then raise exception 'Este ciclista ya tiene un traspaso pendiente'; end if;
  if public.is_locked(o.locked_from, o.locked_week, v_now) then
    raise exception 'Este ciclista está blindado: no se puede pagar su cláusula hasta que termine el blindaje';
  end if;
  -- límites semanales de la liga (de lunes a domingo; los traspasos anulados no cuentan)
  if lg.clause_max_paid is not null and lg.clause_max_paid <= (
       select count(*) from public.ledger l where l.member_id = m.id and l.kind = 'clause_paid'
          and l.voided_at is null and l.created_at >= v_week) then
    raise exception 'Ya has llegado al máximo de clausulazos de esta semana (%)', lg.clause_max_paid;
  end if;
  if lg.clause_max_received is not null and lg.clause_max_received <= (
       select count(*) from public.ledger l where l.member_id = o.member_id and l.kind = 'clause_received'
          and l.voided_at is null and l.created_at >= v_week) then
    raise exception 'Ese jugador ya ha recibido el máximo de clausulazos de esta semana (%)', lg.clause_max_received;
  end if;
  if lg.clause_one_per_rival and exists (
       select 1 from public.ledger p join public.ledger r on r.rider_id = p.rider_id and r.created_at = p.created_at
          and r.kind = 'clause_received' and r.member_id = o.member_id and r.voided_at is null
        where p.member_id = m.id and p.kind = 'clause_paid' and p.voided_at is null and p.created_at >= v_week) then
    raise exception 'Ya has pagado una cláusula a ese jugador esta semana';
  end if;
  if public.roster_count(m.id) >= lg.max_riders then
    raise exception 'No tienes hueco en la plantilla (máximo % ciclistas)', lg.max_riders;
  end if;
  o.clause := public.live_clause(o.clause, o.locked_week, v_now);        -- blindado para la semana que viene: un 10 % más
  if not public.can_spend(m.id, o.clause) then raise exception 'No tienes saldo suficiente para pagar la cláusula'; end if;

  perform public.post_ledger(m.id, -o.clause, 'clause_paid', o.rider_id, 'Clausulazo');
  perform public.post_ledger(o.member_id, o.clause, 'clause_received', o.rider_id, 'Clausulazo recibido');
  update public.game_offer set status = 'expired' where ownership_id = o.id and status = 'open';
  update public.transfer_offer set status = 'cancelled' where ownership_id = o.id and status = 'open';

  -- cambia de equipo ya. Fuera de las inscripciones de su antiguo dueño que siguen abiertas
  delete from public.race_entry_rider er
   using public.race_entry e, public.race rc
   where er.entry_id = e.id and rc.id = e.race_id and er.rider_id = o.rider_id
     and e.league_id = o.league_id and e.member_id = o.member_id and rc.entries_close_at > v_now;
  -- la cláusula nueva la pone el disparador de ownership (130 % de lo pagado o del valor)
  update public.ownership
     set member_id = m.id, price_paid = o.clause, acquired_at = v_now, eligible_from = v_now, for_sale = false
   where id = o.id;
end $function$;
