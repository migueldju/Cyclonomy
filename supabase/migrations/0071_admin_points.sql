-- Los administradores de la liga pueden dar y quitar dinero (antes solo dar) y dar y quitar puntos.
-- Los puntos van aparte de los de las carreras: cuentan en la clasificación general (y en la compensación por
-- desventaja, que se calcula con ella), pero no en la semanal ni en el reparto de dinero por puntos.
create table if not exists public.point_adjustment (
  id bigint generated always as identity primary key,
  member_id uuid not null references public.league_member(id) on delete cascade,
  points integer not null check (points <> 0 and abs(points) <= 100000),
  made_by uuid default auth.uid(),
  created_at timestamptz not null default public.app_now()
);
create index if not exists point_adjustment_member on public.point_adjustment (member_id);
alter table public.point_adjustment enable row level security;
revoke all on public.point_adjustment from public, anon, authenticated;

create or replace function public.admin_give_points(p_league uuid, p_member uuid, p_points integer) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform public.require_admin(p_league);
  if p_points is null or p_points = 0 or abs(p_points) > 100000 then
    raise exception 'La cantidad tiene que estar entre 1 y 100.000 puntos';
  end if;
  if not exists (select 1 from public.league_member where id = p_member and league_id = p_league) then
    raise exception 'Ese jugador no está en la liga';
  end if;
  insert into public.point_adjustment (member_id, points) values (p_member, p_points);
end $$;
revoke all on function public.admin_give_points(uuid, uuid, integer) from public, anon;
grant execute on function public.admin_give_points(uuid, uuid, integer) to authenticated;

CREATE OR REPLACE FUNCTION public.admin_give_money(p_league uuid, p_members uuid[], p_amount bigint)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_member uuid; n integer := 0;
begin
  perform public.require_admin(p_league);
  if p_amount is null or p_amount = 0 or abs(p_amount) > 100000000 then
    raise exception 'La cantidad tiene que estar entre 1 € y 100.000.000 €';
  end if;
  for v_member in select id from public.league_member where league_id = p_league and id = any (p_members) loop
    perform public.post_ledger(v_member, p_amount, 'adjustment', null, case when p_amount > 0 then 'Reparto del administrador' else 'Retirada del administrador' end);
    n := n + 1;
  end loop;
  if n = 0 then raise exception 'Ese jugador no está en la liga'; end if;
  return n;
end $function$;

CREATE OR REPLACE FUNCTION public.get_standings(p_league uuid)
 RETURNS TABLE(pos integer, member_id uuid, user_id uuid, team_name text, display_name text, avatar_url text, points_total integer, points_week integer, team_value bigint, country text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_week date := public.week_start(public.app_now());
begin
  if not public.is_member(p_league) then raise exception 'No perteneces a esta liga' using errcode = '42501'; end if;
  return query
  with pts as (
    select m.id,
           (coalesce(sum(ms.points), 0)
            + coalesce((select sum(a.points) from public.point_adjustment a where a.member_id = m.id), 0))::int as total,
           coalesce(sum(ms.points) filter (where s.date >= v_week), 0)::int as week
    from public.league_member m
    left join public.member_score ms on ms.member_id = m.id
    left join public.stage s on s.id = ms.stage_id
    where m.league_id = p_league
    group by m.id
  )
  select (rank() over (order by pts.total desc))::int, m.id, m.user_id, m.team_name, p.display_name, p.avatar_url,
         pts.total, pts.week, public.team_value(m.id), m.country
  from pts join public.league_member m on m.id = pts.id
  left join public.profile p on p.user_id = m.user_id
  order by pts.total desc, m.joined_at;
end $function$;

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
        select m.id as member_id, (coalesce(sum(ms.points) filter (where s.date < p_week), 0)
               + coalesce((select sum(a.points) from public.point_adjustment a where a.member_id = m.id), 0))::bigint as pts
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
