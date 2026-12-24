-- Dos repartos semanales opcionales en cada liga, además de los 1000 € por punto. Los decide el administrador.
--  · Premios de la semana: un importe por puesto en la clasificación semanal (payout_by_position = {1.º, 2.º, …}).
--  · Compensación: todos los equipos menos el primero cobran 100 € por cada punto de desventaja con el líder de la general.
-- Necesita la 0059 y la 0060.

alter table public.league add column if not exists catch_up_enabled boolean not null default false;

-- los puntos se pagan siempre a 1000 €; los premios por puesto, si los hay, se suman
create or replace function public.league_payout_trg() returns trigger
language plpgsql as $$
declare v bigint[] := coalesce(new.payout_by_position, '{}');
begin
  while cardinality(v) > 0 and coalesce(v[cardinality(v)], 0) = 0 loop v := trim_array(v, 1); end loop;
  if cardinality(v) > 20 or exists (select 1 from unnest(v) x where x is null or x < 0 or x > 10000000) then
    raise exception 'Los premios de la semana son para 20 puestos como mucho, de 0 a 10.000.000 € cada uno';
  end if;
  new.payout_by_position := v;
  new.payout_mode := case when cardinality(v) > 0 then 'mixed' else 'per_point' end;
  new.payout_per_point := 1000;
  return new;
end $$;

alter table public.ledger drop constraint ledger_kind_check;
alter table public.ledger add constraint ledger_kind_check check (kind in (
  'initial', 'market_buy', 'market_sale', 'clause_paid', 'clause_received', 'clause_raise', 'clause_lower', 'clause_lock',
  'sale_game', 'offer_paid', 'offer_received', 'payout_points', 'payout_position', 'adjustment', 'payout_catch_up'));

CREATE OR REPLACE FUNCTION public.rollover_league(p_league uuid, p_week date)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare
  lg public.league;
  prev date := p_week - 7;
  v_now timestamptz := public.app_now();
  r record;
  n_pos integer;
begin
  select * into lg from public.league where id = p_league for update;
  if exists (select 1 from public.week_run where league_id = p_league and week_start = p_week) then
    return;
  end if;
  n_pos := coalesce(array_length(lg.payout_by_position, 1), 0);

  -- 1. Pago de la semana anterior
  for r in
    with pts as (
      select m.id as member_id, coalesce(sum(ms.points), 0)::bigint as pts
      from public.league_member m
      left join public.member_score ms
             on ms.member_id = m.id
            and ms.stage_id in (select s.id from public.stage s where s.date >= prev and s.date < p_week)
      where m.league_id = p_league
      group by m.id
    )
    select member_id, pts, rank() over (order by pts desc) as rk from pts
  loop
    if lg.payout_mode in ('per_point', 'mixed') and r.pts > 0 and lg.payout_per_point > 0 then
      perform public.post_ledger(r.member_id, r.pts * lg.payout_per_point, 'payout_points', null,
                                 r.pts || ' puntos, semana del ' || to_char(prev, 'DD/MM'));
    end if;
    if lg.payout_mode in ('by_position', 'mixed') and r.pts > 0 and r.rk <= n_pos
       and lg.payout_by_position[r.rk] > 0 then
      perform public.post_ledger(r.member_id, lg.payout_by_position[r.rk], 'payout_position', null,
                                 r.rk || '.º de la semana del ' || to_char(prev, 'DD/MM'));
    end if;
  end loop;

  -- 1 bis. Compensación (opcional): 100 € por cada punto de desventaja con el líder de la general, con las etapas
  -- disputadas hasta el domingo. El líder (o los que empaten en cabeza) no cobra
  if lg.catch_up_enabled then
    for r in
      with pts as (
        select m.id as member_id, coalesce(sum(ms.points) filter (where s.date < p_week), 0)::bigint as pts
        from public.league_member m
        left join public.member_score ms on ms.member_id = m.id
        left join public.stage s on s.id = ms.stage_id
        where m.league_id = p_league
        group by m.id
      )
      select member_id, max(pts) over () - pts as gap from pts
    loop
      if r.gap > 0 then
        perform public.post_ledger(r.member_id, r.gap * 100, 'payout_catch_up', null,
                                   r.gap || ' puntos de desventaja, semana del ' || to_char(prev, 'DD/MM'));
      end if;
    end loop;
  end if;

  -- 2. Traspasos pendientes (clausulazos y ofertas aceptadas)
  update public.ownership
     set member_id = pending_member_id, price_paid = pending_price, clause = round(pending_price * 1.5),
         acquired_at = transfer_at, eligible_from = transfer_at,
         pending_member_id = null, pending_price = null, transfer_at = null, for_sale = false
   where league_id = p_league and pending_member_id is not null and transfer_at <= v_now;

  -- 3. Control de deuda: saldo negativo = sin puntos esta semana
  insert into public.member_week (member_id, week_start, eligible)
  select id, p_week, balance >= 0 from public.league_member where league_id = p_league
  on conflict (member_id, week_start) do update set eligible = excluded.eligible;

  insert into public.week_run (league_id, week_start) values (p_league, p_week);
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
                             scoring_system, wt_split, catch_up_enabled)
  values (trim(p_name), auth.uid(), public.gen_invite_code(),
          coalesce((s->>'max_riders')::smallint, 22),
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
