-- =====================================================================================
-- 0059 · Gestión de la liga: varios administradores, anular traspasos, repartir dinero, expulsar jugadores, borrar la
--        liga y cambiar los parámetros en cualquier momento.
--        · Los administradores que nombra el creador (o un administrador) pueden hacer lo mismo que él, salvo borrar la
--          liga, quitar administradores y expulsar a uno.
--        · Anular: el ciclista vuelve a quien lo tenía (o queda libre) y se devuelve el dinero. Solo el último traspaso
--          de cada ciclista. Los puntos ya conseguidos no cambian.
-- =====================================================================================

-- --- Administradores -----------------------------------------------------------------

alter table public.league_member add column if not exists is_admin boolean not null default false;

/* league.admin_id es el creador; los demás administradores van en league_member.is_admin */
create or replace function public.is_league_admin(p_league uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.league where id = p_league and admin_id = auth.uid())
      or exists (select 1 from public.league_member where league_id = p_league and user_id = auth.uid() and is_admin)
$$;

create or replace function public.require_admin(p_league uuid) returns public.league
language plpgsql stable security definer set search_path = public as $$
declare lg public.league;
begin
  select * into lg from public.league where id = p_league;
  if not found or not public.is_league_admin(p_league) then
    raise exception 'Solo el administrador de la liga puede hacer esto' using errcode = '42501';
  end if;
  return lg;
end $$;

create or replace function public.require_owner(p_league uuid) returns public.league
language plpgsql stable security definer set search_path = public as $$
declare lg public.league;
begin
  select * into lg from public.league where id = p_league;
  if not found or lg.admin_id is distinct from auth.uid() then
    raise exception 'Solo el creador de la liga puede hacer esto' using errcode = '42501';
  end if;
  return lg;
end $$;

-- --- Estado anterior de cada ciclista (para poder anular) -------------------------------

create table if not exists public.ownership_past (
  id          bigserial primary key,
  league_id   uuid not null references public.league (id) on delete cascade,
  member_id   uuid not null references public.league_member (id) on delete cascade,
  rider_id    bigint not null references public.rider (id) on delete cascade,
  price_paid  bigint not null,
  clause_pct  numeric not null,
  locked_week date,
  acquired_at timestamptz not null,
  ended_at    timestamptz not null
);
create index if not exists ownership_past_idx on public.ownership_past (league_id, rider_id, ended_at);
alter table public.ownership_past enable row level security;
revoke all on public.ownership_past from anon, authenticated;

create or replace function public.ownership_past_trg() returns trigger
language plpgsql as $$
begin
  if tg_op = 'UPDATE' and new.member_id = old.member_id then return null; end if;
  -- al borrar la liga o el jugador, sus filas se van en cascada: no hay nada que guardar
  insert into public.ownership_past (league_id, member_id, rider_id, price_paid, clause_pct, locked_week, acquired_at, ended_at)
  select old.league_id, old.member_id, old.rider_id, old.price_paid, old.clause_pct, old.locked_week, old.acquired_at, public.app_now()
  where exists (select 1 from public.league where id = old.league_id)
    and exists (select 1 from public.league_member where id = old.member_id)
    and exists (select 1 from public.rider where id = old.rider_id);
  return null;
end $$;
drop trigger if exists ownership_past on public.ownership;
create trigger ownership_past after update of member_id or delete on public.ownership
  for each row execute function public.ownership_past_trg();

-- --- Anular un traspaso ----------------------------------------------------------------

alter table public.ledger add column if not exists voided_at timestamptz;

create or replace function public.admin_undo_move(p_league uuid, p_move bigint) returns void
language plpgsql security definer set search_path = public as $$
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
    update public.ownership set clause_pct = prev.clause_pct, locked_week = prev.locked_week where id = o.id;
  end if;
end $$;

-- --- Jugadores -------------------------------------------------------------------------

create or replace function public.admin_members(p_league uuid)
returns table (member_id uuid, team_name text, display_name text, country text, is_owner boolean, is_admin boolean, is_me boolean)
language plpgsql stable security definer set search_path = public as $$
declare lg public.league := public.require_admin(p_league);
begin
  return query
  select m.id, m.team_name, p.display_name, m.country, m.user_id = lg.admin_id, m.is_admin or m.user_id = lg.admin_id,
         m.user_id = auth.uid()
  from public.league_member m left join public.profile p on p.user_id = m.user_id
  where m.league_id = p_league
  order by m.user_id = lg.admin_id desc, m.is_admin desc, m.joined_at;
end $$;

create or replace function public.admin_set_admin(p_league uuid, p_member uuid, p_admin boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_admin then perform public.require_admin(p_league); else perform public.require_owner(p_league); end if;
  update public.league_member set is_admin = coalesce(p_admin, false) where id = p_member and league_id = p_league;
  if not found then raise exception 'Ese jugador no está en la liga'; end if;
end $$;

create or replace function public.admin_give_money(p_league uuid, p_members uuid[], p_amount bigint) returns integer
language plpgsql security definer set search_path = public as $$
declare v_member uuid; n integer := 0;
begin
  perform public.require_admin(p_league);
  if p_amount is null or p_amount <= 0 or p_amount > 100000000 then
    raise exception 'La cantidad tiene que estar entre 1 € y 100.000.000 €';
  end if;
  for v_member in select id from public.league_member where league_id = p_league and id = any (p_members) loop
    perform public.post_ledger(v_member, p_amount, 'adjustment', null, 'Reparto del administrador');
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Ese jugador no está en la liga'; end if;
  return n;
end $$;

/* Traspasos a medias de un equipo que va a desaparecer: los ciclistas que esperaba se quedan con su dueño y los que ya
   le habían pagado pasan ahora a su comprador (si no, se perderían al borrar el equipo) */
create or replace function public.settle_member(p_member uuid) returns void
language plpgsql as $$
begin
  update public.ownership set pending_member_id = null, pending_price = null, transfer_at = null
   where pending_member_id = p_member;
  update public.ownership
     set member_id = pending_member_id, price_paid = pending_price, acquired_at = public.app_now(),
         eligible_from = public.app_now(), pending_member_id = null, pending_price = null, transfer_at = null, for_sale = false
   where member_id = p_member and pending_member_id is not null;
end $$;

create or replace function public.admin_kick_member(p_league uuid, p_member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  lg public.league := public.require_admin(p_league);
  m public.league_member;
begin
  perform 1 from public.league where id = p_league for update;
  select * into m from public.league_member where id = p_member and league_id = p_league;
  if not found then raise exception 'Ese jugador no está en la liga'; end if;
  if m.user_id = auth.uid() then raise exception 'No puedes expulsarte a ti mismo'; end if;
  if m.user_id = lg.admin_id then raise exception 'No se puede expulsar al creador de la liga'; end if;
  if m.is_admin then perform public.require_owner(p_league); end if;
  perform public.settle_member(m.id);
  delete from public.league_member where id = m.id;
  -- código nuevo: con el antiguo podría volver a entrar
  update public.league set invite_code = public.gen_invite_code() where id = p_league;
end $$;

create or replace function public.admin_delete_league(p_league uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_owner(p_league);
  delete from public.league where id = p_league;
end $$;

-- --- Funciones que ya existían -----------------------------------------------------------

-- parámetros: el máximo puede quedar por debajo de alguna plantilla (ese equipo no ficha hasta bajar); la hora nueva no
-- toca las ventas de los jugadores, que duran 48 horas; al reducir el calendario se quitan las inscripciones aún abiertas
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

-- puntúa toda carrera con inscripción: así, reducir el calendario no quita puntos de carreras ya cerradas
CREATE OR REPLACE FUNCTION public.score_stage(p_stage bigint)
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare
  s public.stage;
  rc public.race;
  is_last boolean;
  n integer;
begin
  select * into s from public.stage where id = p_stage;
  if not found then raise exception 'Etapa % no existe', p_stage; end if;
  select * into rc from public.race where id = s.race_id;
  is_last := s.number = (select max(number) from public.stage where race_id = s.race_id);

  delete from public.member_score where stage_id = p_stage;
  delete from public.rider_score where stage_id = p_stage;

  -- puntos de cada ciclista en cada sistema: Cyclonomy ('cyc', WT en A y B; 'cyc_wt', WT junto) y UCI ('uci')
  insert into public.rider_score (stage_id, rider_id, scheme, kind, points)
  select p_stage, r.rider_id, sch.scheme, x.score_kind,
         -- contrarreloj por equipos: a cada corredor, un quinto de los puntos del puesto de su equipo
         case when s.is_ttt and x.result_kind = 'stage' then round(sum(sp.points) / 5.0)::int else sum(sp.points) end
  from public.result r
  cross join (values ('cyc'), ('cyc_wt'), ('uci')) as sch(scheme)
  join (values
          -- resultado, puntuación, solo en la última etapa, en vueltas (true) o en clásicas (false)
          ('stage', 'oneday', false, false), ('stage', 'stage', false, true),
          ('kom_leader', 'kom_jersey', false, true), ('gc', 'leader', false, true),
          ('points', 'points_jersey', false, true),
          ('gc', 'gc', true, true), ('points', 'points_final', true, true), ('kom', 'kom_final', true, true))
       as x(result_kind, score_kind, only_last, stage_race) on x.result_kind = r.kind and x.stage_race = rc.is_stage_race
  join public.scoring_points sp on sp.scheme = sch.scheme
                                and sp.grp = public.scoring_group(sch.scheme, rc.category, rc.pcs_slug)
                                and sp.kind = x.score_kind and sp.position = r.position
  where r.stage_id = p_stage and (not x.only_last or is_last)
  group by r.rider_id, sch.scheme, x.score_kind, x.result_kind;
  get diagnostics n = row_count;

  -- Cyclonomy: los compañeros de equipo (los de la lista de salida que terminan) del ganador de la etapa o la clásica
  -- se llevan el 10 % de sus puntos; en la general final, el 10 % de los del ganador y, en Tour, Giro y Vuelta, el
  -- 10 %, 7 % y 5 % de los del 1.º, 2.º y 3.º. Sobre los puntos del puesto, aunque el ganador no esté en el juego.
  -- En una contrarreloj por equipos no hay extra de etapa: ya puntúa todo el equipo.
  insert into public.rider_score (stage_id, rider_id, scheme, kind, points)
  select p_stage, mate.rider_id, sch.scheme, w.bonus_kind, round(sum(sp.points * w.pct))::int
  from (
    select c.result_kind, c.position, c.rider_slug,
           case when c.result_kind = 'stage' then 'team_stage' else 'team_gc' end as bonus_kind,
           case when c.result_kind = 'stage' or c.position = 1 then 0.10 when c.position = 2 then 0.07 else 0.05 end as pct,
           case when c.result_kind = 'gc' then 'gc' when rc.is_stage_race then 'stage' else 'oneday' end as score_kind
    from (
      select f.kind as result_kind, f.position, f.rider_slug from public.result_full f
      where f.stage_id = p_stage and f.kind in ('stage', 'gc') and f.position <= 3
      union
      select r.kind, r.position, rd.pcs_slug from public.result r join public.rider rd on rd.id = r.rider_id
      where r.stage_id = p_stage and r.kind in ('stage', 'gc') and r.position <= 3
        and not exists (select 1 from public.result_full f where f.stage_id = p_stage)
    ) c
    where (c.result_kind = 'stage' and c.position = 1 and not s.is_ttt)
       or (c.result_kind = 'gc' and rc.is_stage_race and is_last
           and c.position <= case when rc.category in ('TDF', 'GT') then 3 else 1 end)
  ) w
  join public.startlist_rider ws on ws.race_id = rc.id and ws.rider_slug = w.rider_slug
  join public.startlist_rider mate on mate.race_id = rc.id and mate.team_name = ws.team_name
                                  and mate.rider_slug <> w.rider_slug and mate.rider_id is not null
  cross join (values ('cyc'), ('cyc_wt')) as sch(scheme)
  join public.scoring_points sp on sp.scheme = sch.scheme
                                and sp.grp = public.scoring_group(sch.scheme, rc.category, rc.pcs_slug)
                                and sp.kind = w.score_kind and sp.position = w.position
  where exists (select 1 from public.result_full f where f.stage_id = p_stage and f.kind = w.result_kind
                and f.rider_slug = mate.rider_slug)
     or exists (select 1 from public.result r where r.stage_id = p_stage and r.kind = w.result_kind
                and r.rider_id = mate.rider_id)
  group by mate.rider_id, sch.scheme, w.bonus_kind
  having round(sum(sp.points * w.pct)) > 0;

  -- Puntos de cada jugador, con el sistema de su liga: ciclistas inscritos (aunque la liga haya reducido
  -- después su calendario), y solo si el jugador no está sancionado por deuda esa semana
  insert into public.member_score (league_id, member_id, stage_id, rider_id, points)
  select e.league_id, e.member_id, p_stage, rs.rider_id, sum(rs.points)
  from public.race_entry e
  join public.league lg on lg.id = e.league_id
  join public.race_entry_rider er on er.entry_id = e.id
  join public.rider_score rs on rs.rider_id = er.rider_id and rs.stage_id = p_stage
                            and rs.scheme = public.league_scheme_of(lg)
  left join public.member_week mw on mw.member_id = e.member_id
                                 and mw.week_start = date_trunc('week', s.date)::date
  where e.race_id = rc.id and coalesce(mw.eligible, true)
  group by e.league_id, e.member_id, rs.rider_id;

  update public.stage set status = 'scored', scored_at = public.app_now() where id = p_stage;
  return n;
end $function$;

-- los traspasos anulados no cuentan para el valor
CREATE OR REPLACE FUNCTION public.update_rider_values()
 RETURNS integer
 LANGUAGE plpgsql
AS $function$
declare
  vp public.value_params;
  today date := (public.app_now() at time zone 'Europe/Madrid')::date;
  base_w numeric;
  n_leagues integer;
  n integer;
begin
  select * into vp from public.value_params;
  -- peso de los puntos de la temporada base: 1 antes de empezar el juego, baja a 0 en 365 días
  base_w := greatest(0, 1 - greatest(0, today - vp.game_start)::numeric / 365);
  select greatest(count(*), 1) into n_leagues from public.league;
  -- ciclistas nuevos (fichajes de la temporada): empiezan en cada sistema con su valor inicial
  insert into public.rider_value (rider_id, scheme, value)
  select r.id, f.scheme, r.market_value from public.rider r cross join public.scheme_factor f where r.active
  on conflict (rider_id, scheme) do nothing;

  with pts as (
    select rs.rider_id, rs.scheme, sum(rs.points) as p
    from public.rider_score rs join public.stage s on s.id = rs.stage_id join public.race rc on rc.id = s.race_id
    where s.date > today - 365 and s.date <= today and rc.season > vp.base_season
    group by rs.rider_id, rs.scheme
  ), hype as (
    select l.rider_id,
           sum(case l.kind when 'market_buy' then 1 when 'clause_paid' then 2 when 'sale_game' then -1 end)::numeric as h
    from public.ledger l
    where l.created_at > public.app_now() - interval '7 days'
      and l.kind in ('market_buy', 'clause_paid', 'sale_game') and l.rider_id is not null and l.voided_at is null
    group by l.rider_id
  ), calc as (
    select v.rider_id, v.scheme, v.value::numeric as v,
           public.value_from_points((coalesce(pts.p, 0) + coalesce(b.points, 0) * base_w) * f.factor,
                                    public.age_at(r.birthdate, today), vp.daily_round)::numeric as target,
           greatest(-vp.hype_cap, least(vp.hype_cap, coalesce(hype.h, 0) / n_leagues * vp.hype_scale)) as hype_pct
    from public.rider_value v
    join public.rider r on r.id = v.rider_id and r.active
    join public.scheme_factor f on f.scheme = v.scheme
    left join public.rider_base_points b on b.rider_id = v.rider_id and b.scheme = v.scheme
    left join pts on pts.rider_id = v.rider_id and pts.scheme = v.scheme
    left join hype on hype.rider_id = v.rider_id
  )
  update public.rider_value rv
     set value = greatest(vp.floor_value,
           round((c.v + greatest(-vp.daily_cap * c.v,
                                 least(vp.daily_cap * c.v, vp.reversion * (c.target - c.v) + c.hype_pct * c.v)))
                 / vp.daily_round) * vp.daily_round)::bigint
  from calc c where c.rider_id = rv.rider_id and c.scheme = rv.scheme;
  get diagnostics n = row_count;

  update public.rider r set market_value = v.value, updated_at = now()
  from public.rider_value v where v.rider_id = r.id and v.scheme = 'cyc';

  insert into public.rider_value_history (rider_id, scheme, day, value)
  select v.rider_id, v.scheme, today, v.value from public.rider_value v join public.rider r on r.id = v.rider_id
  where r.active
  on conflict (rider_id, scheme, day) do update set value = excluded.value;
  insert into public.job_state (key, last_day) values ('rider_values', today)
  on conflict (key) do update set last_day = excluded.last_day, updated_at = now();
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.get_me(p_league uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  m public.league_member := public.my_member(p_league);
  lg public.league;
  st record;
begin
  select * into lg from public.league where id = p_league;
  select * into st from public.get_standings(p_league) g where g.member_id = m.id;
  return jsonb_build_object(
    'member_id', m.id, 'league_id', lg.id, 'league_name', lg.name, 'invite_code', lg.invite_code,
    'is_admin', public.is_league_admin(lg.id), 'is_owner', lg.admin_id = auth.uid(), 'team_name', m.team_name,
    'display_name', st.display_name, 'avatar_url', st.avatar_url,
    'position', st.pos, 'members', (select count(*) from public.league_member where league_id = p_league),
    'points_total', st.points_total, 'points_week', st.points_week,
    'balance', m.balance, 'team_value', public.team_value(m.id),
    'committed_bids', public.committed_bids(m.id), 'debt_limit', public.debt_limit(m.id),
    'available', m.balance - public.committed_bids(m.id) + public.debt_limit(m.id),
    'roster_count', public.roster_count(m.id), 'max_riders', lg.max_riders,
    'sanctioned_this_week', exists (select 1 from public.member_week w where w.member_id = m.id
                                     and w.week_start = public.week_start(public.app_now()) and not w.eligible),
    'next_market_at', lg.next_market_at);
end $function$;

CREATE OR REPLACE FUNCTION public.my_leagues()
 RETURNS TABLE(league_id uuid, name text, team_name text, member_id uuid, is_admin boolean, members integer)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select lg.id, lg.name, m.team_name, m.id, lg.admin_id = auth.uid() or m.is_admin,
         (select count(*)::int from public.league_member x where x.league_id = lg.id)
  from public.league_member m join public.league lg on lg.id = m.league_id
  where m.user_id = auth.uid()
  order by m.joined_at
$function$;

-- al borrar la cuenta, la liga pasa antes a otro administrador que al jugador más antiguo
CREATE OR REPLACE FUNCTION public.delete_my_account()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_uid uuid := auth.uid();
  l record;
  v_next uuid;
begin
  if v_uid is null then raise exception 'Inicia sesión'; end if;

  -- traspasos pendientes hacia mis equipos: se anulan y el ciclista se queda con su dueño (si no, al borrar mi
  -- equipo la fila de la plantilla caería en cascada y el dueño lo perdería)
  perform public.settle_member(m.id) from public.league_member m where m.user_id = v_uid;

  -- ligas que administro: pasan al jugador más antiguo que quede; si no queda nadie, la liga se borra
  for l in select id from public.league where admin_id = v_uid loop
    select m.user_id into v_next from public.league_member m
     where m.league_id = l.id and m.user_id <> v_uid order by m.is_admin desc, m.joined_at limit 1;
    if v_next is null then
      delete from public.league where id = l.id;
    else
      update public.league set admin_id = v_next where id = l.id;
    end if;
  end loop;

  delete from auth.users where id = v_uid;
end $function$;

drop function if exists public.get_league_moves(uuid, uuid, integer, timestamptz);
CREATE OR REPLACE FUNCTION public.get_league_moves(p_league uuid, p_member uuid DEFAULT NULL::uuid, p_limit integer DEFAULT 50, p_before timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS TABLE(id bigint, created_at timestamp with time zone, kind text, amount bigint, rider_id bigint, rider_name text, nationality text, pro_team text, buyer_id uuid, buyer_team text, seller_id uuid, seller_team text, voided boolean, can_undo boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare me public.league_member := public.my_member(p_league);   -- solo para los miembros de la liga
begin
  return query
  with moves as (
    -- el lado que compra (o el que vende al juego) da el movimiento; la otra parte, el apunte gemelo
    select l.id, l.created_at, l.rider_id, l.voided_at, abs(l.amount)::bigint as amount,
           case l.kind
             when 'market_buy' then case when s.id is null then 'signing' else 'purchase' end
             when 'clause_paid' then 'clause'
             when 'offer_paid' then 'offer'
             else 'sale_game' end as kind,
           case when l.kind = 'sale_game' then null else l.member_id end as buyer_id,
           case when l.kind = 'sale_game' then l.member_id else s.member_id end as seller_id
    from public.ledger l
    join public.league_member m on m.id = l.member_id and m.league_id = p_league
    left join lateral (
      select x.id, x.member_id from public.ledger x
      join public.league_member xm on xm.id = x.member_id and xm.league_id = p_league
      where x.rider_id = l.rider_id and x.created_at = l.created_at
        and x.kind = case l.kind when 'market_buy' then 'market_sale' when 'clause_paid' then 'clause_received'
                                 when 'offer_paid' then 'offer_received' end
      limit 1) s on true
    where l.kind in ('market_buy', 'clause_paid', 'offer_paid', 'sale_game')
      and (p_before is null or l.created_at < p_before)
  )
  select mv.id, mv.created_at, mv.kind, mv.amount, mv.rider_id, r.name, r.nationality, t.name,
         mv.buyer_id, b.team_name, mv.seller_id, sl.team_name, mv.voided_at is not null,
         -- solo el último traspaso de cada ciclista
         mv.voided_at is null and not exists (
           select 1 from public.ledger x join public.league_member xm on xm.id = x.member_id
           where xm.league_id = p_league and x.rider_id = mv.rider_id and x.voided_at is null
             and x.kind in ('market_buy', 'clause_paid', 'offer_paid', 'sale_game')
             and (x.created_at, x.id) > (mv.created_at, mv.id))
  from moves mv
  join public.rider r on r.id = mv.rider_id
  left join public.team t on t.id = r.team_id
  left join public.league_member b on b.id = mv.buyer_id
  left join public.league_member sl on sl.id = mv.seller_id
  where p_member is null or mv.buyer_id = p_member or mv.seller_id = p_member
  order by mv.created_at desc, mv.id desc
  limit least(greatest(p_limit, 1), 200);
end $function$;

-- --- Permisos --------------------------------------------------------------------------

revoke execute on function public.is_league_admin(uuid), public.require_admin(uuid), public.require_owner(uuid),
  public.settle_member(uuid), public.ownership_past_trg(), public.admin_undo_move(uuid, bigint), public.admin_members(uuid),
  public.admin_set_admin(uuid, uuid, boolean), public.admin_give_money(uuid, uuid[], bigint),
  public.admin_kick_member(uuid, uuid), public.admin_delete_league(uuid),
  public.get_league_moves(uuid, uuid, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.admin_undo_move(uuid, bigint), public.admin_members(uuid),
  public.admin_set_admin(uuid, uuid, boolean), public.admin_give_money(uuid, uuid[], bigint),
  public.admin_kick_member(uuid, uuid), public.admin_delete_league(uuid),
  public.get_league_moves(uuid, uuid, integer, timestamptz) to authenticated;
