-- Blindaje de verdad: mientras un ciclista está blindado (la semana elegida, de lunes a domingo) no se puede pagar su
-- cláusula. Antes se podía y el traspaso se aplazaba. Los traspasos aplazados que ya existan se siguen cumpliendo.
-- Límites semanales de clausulazos, opcionales y por liga: los que paga cada jugador, los que recibe y uno por rival.
alter table public.league
  add column if not exists clause_max_paid smallint check (clause_max_paid between 1 and 20),
  add column if not exists clause_max_received smallint check (clause_max_received between 1 and 20),
  add column if not exists clause_one_per_rival boolean not null default false;

-- primera semana del blindaje en curso: al renovarlo, la semana actual sigue protegida
alter table public.ownership add column if not exists locked_from date;
alter table public.ownership_past add column if not exists locked_from date;
update public.ownership set locked_from = locked_week where locked_week is not null and locked_from is null;

create or replace function public.is_locked(p_from date, p_week date, p_at timestamptz) returns boolean
language sql stable as $$
  select coalesce(p_week >= public.week_start(p_at) and coalesce(p_from, p_week) <= public.week_start(p_at), false)
$$;
revoke execute on function public.is_locked(date, date, timestamptz) from public, anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_undo_move(p_league uuid, p_move bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  l public.ledger;
  twin public.ledger;
  o public.ownership;
  prev public.ownership_past;
  v_seller uuid;
  v_price bigint;
  v_now timestamptz := public.app_now();
begin
  perform public.require_admin(p_league);
  perform 1 from public.league where id = p_league for update;

  select x.* into l from public.ledger x join public.league_member m on m.id = x.member_id
   where x.id = p_move and m.league_id = p_league and x.rider_id is not null
     and x.kind in ('market_buy', 'clause_paid', 'offer_paid', 'sale_game')
   for update of x;
  if not found then raise exception 'Ese traspaso no existe'; end if;
  if l.voided_at is not null then raise exception 'Ese traspaso ya está anulado'; end if;
  if exists (select 1 from public.ledger x join public.league_member m on m.id = x.member_id
              where m.league_id = p_league and x.rider_id = l.rider_id and x.voided_at is null
                and x.kind in ('market_buy', 'clause_paid', 'offer_paid', 'sale_game')
                and (x.created_at, x.id) > (l.created_at, l.id)) then
    raise exception 'Este ciclista ha tenido otro traspaso después: anula primero el más reciente';
  end if;

  select * into o from public.ownership where league_id = p_league and rider_id = l.rider_id for update;

  if l.kind = 'sale_game' then
    if o.id is not null then raise exception 'El ciclista ya está en otro equipo'; end if;
    v_seller := l.member_id;
  else
    if o.id is null or l.member_id is distinct from coalesce(o.pending_member_id, o.member_id) then
      raise exception 'El ciclista ya no está en ese equipo';
    end if;
    select x.* into twin from public.ledger x join public.league_member m on m.id = x.member_id
     where m.league_id = p_league and x.rider_id = l.rider_id and x.created_at = l.created_at
       and x.kind = case l.kind when 'market_buy' then 'market_sale' when 'clause_paid' then 'clause_received'
                                else 'offer_received' end;
    v_seller := twin.member_id;                       -- null: venía del mercado (o su dueño ya no está en la liga)
  end if;

  -- el dinero, a su sitio (el vendedor puede quedarse en negativo)
  if l.kind = 'sale_game' then
    perform public.post_ledger(l.member_id, -l.amount, 'adjustment', l.rider_id, 'Venta anulada');
  else
    perform public.post_ledger(l.member_id, -l.amount, 'adjustment', l.rider_id, 'Traspaso anulado');
    if twin.id is not null then
      perform public.post_ledger(twin.member_id, -twin.amount, 'adjustment', l.rider_id, 'Traspaso anulado');
    end if;
  end if;
  update public.ledger set voided_at = v_now where id in (l.id, twin.id);

  -- clausulazo a un blindado que aún no se ha ido: basta con cancelarlo
  if o.pending_member_id is not null then
    update public.ownership set pending_member_id = null, pending_price = null, transfer_at = null where id = o.id;
    return;
  end if;

  -- fuera del mercado, sin pujas ni ofertas
  delete from public.bid where listing_id in
    (select id from public.market_listing where league_id = p_league and rider_id = l.rider_id and not resolved);
  update public.market_listing set resolved = true
   where league_id = p_league and rider_id = l.rider_id and not resolved;
  if o.id is not null then
    update public.game_offer set status = 'expired' where ownership_id = o.id and status = 'open';
    update public.transfer_offer set status = 'cancelled' where ownership_id = o.id and status = 'open';
    -- fuera de las inscripciones de quien lo pierde que siguen abiertas
    delete from public.race_entry_rider er
     using public.race_entry e, public.race rc
     where er.entry_id = e.id and rc.id = e.race_id and er.rider_id = l.rider_id
       and e.league_id = p_league and e.member_id = o.member_id and rc.entries_close_at > v_now;
  end if;

  if v_seller is null then
    delete from public.ownership where id = o.id;     -- queda libre
    return;
  end if;

  -- vuelve con lo que costó y la cláusula que tenía
  select * into prev from public.ownership_past
   where league_id = p_league and rider_id = l.rider_id and member_id = v_seller and ended_at >= l.created_at
   order by ended_at, id limit 1;
  -- de los traspasos anteriores a este registro: lo que pagó, o el valor del ciclista
  v_price := coalesce(prev.price_paid,
    (select -x.amount from public.ledger x where x.member_id = v_seller and x.rider_id = l.rider_id and x.voided_at is null
        and x.kind in ('market_buy', 'clause_paid', 'offer_paid') and x.created_at < l.created_at
      order by x.created_at desc limit 1),
    public.rider_value(l.rider_id, public.league_scheme(p_league)), 0);

  if o.id is null then
    insert into public.ownership (league_id, rider_id, member_id, price_paid, clause, acquired_at, eligible_from)
    values (p_league, l.rider_id, v_seller, v_price, 0, coalesce(prev.acquired_at, v_now), v_now)
    returning * into o;
  else
    update public.ownership
       set member_id = v_seller, price_paid = v_price, acquired_at = coalesce(prev.acquired_at, v_now),
           eligible_from = v_now, for_sale = false
     where id = o.id;
  end if;
  -- aparte: al cambiar de equipo, el disparador reinicia la cláusula y el blindaje
  if prev.id is not null then
    update public.ownership set clause_pct = prev.clause_pct, locked_week = prev.locked_week,
                                locked_from = prev.locked_from where id = o.id;
  end if;
end $function$;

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
                             scoring_system, wt_split, catch_up_enabled,
                             clause_max_paid, clause_max_received, clause_one_per_rival)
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
          coalesce((s->>'catch_up_enabled')::boolean, false),
          (s->>'clause_max_paid')::smallint, (s->>'clause_max_received')::smallint,
          coalesce((s->>'clause_one_per_rival')::boolean, false))
  returning id into v_id;
  -- la semana de creación cuenta como ya iniciada: el primer cambio de semana es el próximo lunes
  insert into public.week_run (league_id, week_start) values (v_id, public.week_start(public.app_now()));
  perform public.add_member(v_id, auth.uid(), trim(p_team_name), p_country);
  perform public.resolve_market(v_id);          -- primer mercado
  return v_id;
end $function$;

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
                                        'clause', o.clause,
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

CREATE OR REPLACE FUNCTION public.get_roster(p_league uuid, p_member uuid DEFAULT NULL::uuid)
 RETURNS TABLE(ownership_id bigint, rider_id bigint, rider_name text, pro_team text, nationality text, age integer, market_value bigint, price_paid bigint, clause bigint, clause_base bigint, locked boolean, locked_next boolean, lock_cost bigint, season_points integer, league_points integer, status text, available_from timestamp with time zone, for_sale boolean, game_offer_id bigint, game_offer_amount bigint, game_offer_expires timestamp with time zone, transferable boolean, photo_url text, trend integer)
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
         public.rider_value(r.id, v_scheme), o.price_paid, o.clause,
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
         public.rider_trend(r.id, v_scheme)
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

CREATE OR REPLACE FUNCTION public.lock_rider(p_ownership bigint)
 RETURNS date
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  o public.ownership;
  m public.league_member;
  v_week date := public.week_start(public.app_now()) + 7;
  v_cost bigint;
begin
  select * into o from public.ownership where id = p_ownership for update;
  if not found then raise exception 'Ese ciclista ya no está en tu plantilla'; end if;
  m := public.my_member(o.league_id);
  if o.member_id <> m.id or o.pending_member_id is not null then
    raise exception 'Solo puedes blindar tus ciclistas que no tengan un traspaso pendiente';
  end if;
  if o.locked_week = v_week then raise exception 'Este ciclista ya está blindado la semana que viene'; end if;
  v_cost := round(public.rider_value(o.rider_id, public.league_scheme(o.league_id)) * 0.08)::bigint;
  if not public.can_spend(m.id, v_cost) then raise exception 'No tienes saldo suficiente'; end if;
  perform public.post_ledger(m.id, -v_cost, 'clause_lock', o.rider_id, 'Blindaje de una semana');
  -- si ya está blindado esta semana, el blindaje se alarga; si no, empieza el lunes que viene
  update public.ownership
     set locked_from = case when locked_week = v_week - 7 then coalesce(locked_from, locked_week) else v_week end,
         locked_week = v_week
   where id = o.id;
  return v_week;
end $function$;

CREATE OR REPLACE FUNCTION public.ownership_clause_trg()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op = 'UPDATE' and new.member_id is distinct from old.member_id then
    new.clause_pct := 1.3;
    new.locked_week := null;
    new.locked_from := null;
  end if;
  new.clause := round(public.clause_base(new.price_paid, new.rider_id, new.league_id) * new.clause_pct)::bigint;
  return new;
end $function$;

CREATE OR REPLACE FUNCTION public.ownership_past_trg()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if tg_op = 'UPDATE' and new.member_id = old.member_id then return null; end if;
  -- al borrar la liga o el jugador, sus filas se van en cascada: no hay nada que guardar
  insert into public.ownership_past (league_id, member_id, rider_id, price_paid, clause_pct, locked_week, locked_from, acquired_at, ended_at)
  select old.league_id, old.member_id, old.rider_id, old.price_paid, old.clause_pct, old.locked_week, old.locked_from, old.acquired_at, public.app_now()
  where exists (select 1 from public.league where id = old.league_id)
    and exists (select 1 from public.league_member where id = old.member_id)
    and exists (select 1 from public.rider where id = old.rider_id);
  return null;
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

CREATE OR REPLACE FUNCTION public.update_league_settings(p_league uuid, p_settings jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  lg public.league := public.require_admin(p_league);
  s jsonb := coalesce(p_settings, '{}');
  v_max smallint := coalesce((s->>'max_riders')::smallint, lg.max_riders);
  v_hour smallint := coalesce((s->>'market_hour')::smallint, lg.market_hour);
  v_next timestamptz;
begin
  update public.league set
    name               = coalesce(nullif(trim(s->>'name'), ''), name),
    max_riders         = v_max,
    calendar_depth     = coalesce((s->>'calendar_depth')::smallint, calendar_depth),
    market_size        = coalesce((s->>'market_size')::smallint, market_size),
    market_hour        = v_hour,
    clauses_enabled    = coalesce((s->>'clauses_enabled')::boolean, clauses_enabled),
    -- null = sin límite: solo se cambia si viene en los ajustes
    clause_max_paid      = case when s ? 'clause_max_paid' then (s->>'clause_max_paid')::smallint else clause_max_paid end,
    clause_max_received  = case when s ? 'clause_max_received' then (s->>'clause_max_received')::smallint else clause_max_received end,
    clause_one_per_rival = coalesce((s->>'clause_one_per_rival')::boolean, clause_one_per_rival),
    catch_up_enabled   = coalesce((s->>'catch_up_enabled')::boolean, catch_up_enabled),
    payout_mode        = coalesce((s->>'payout_mode')::public.payout_mode, payout_mode),
    payout_per_point   = coalesce((s->>'payout_per_point')::integer, payout_per_point),
    payout_by_position = coalesce((select array_agg(x::bigint) from jsonb_array_elements_text(s->'payout_by_position') x),
                                  case when s ? 'payout_by_position' then '{}'::bigint[] else payout_by_position end)
  where id = p_league;
  if v_hour <> lg.market_hour then
    v_next := public.next_market_time(v_hour);
    update public.league set next_market_at = v_next where id = p_league;
    update public.market_listing set closes_at = v_next where league_id = p_league and not resolved and seller_member_id is null;
  end if;
  delete from public.race_entry e using public.race rc, public.race_category c, public.league l
   where e.league_id = p_league and l.id = p_league and rc.id = e.race_id and c.code = rc.category
     and c.depth_level > l.calendar_depth and rc.entries_close_at > public.app_now();
end $function$;
