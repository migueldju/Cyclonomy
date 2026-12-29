-- Variaciones más suaves (menos peso de la forma y de las carreras cercanas, y ritmo y tope diarios como antes de 0069)
-- y una inflación leve: el nivel general de precios sube un 1 % al mes. Los ciclistas en el valor mínimo siguen en él
-- mientras la subida no llegue a mover su valor redondeado.
alter table public.value_params
  add column if not exists inflation_month numeric not null default 0.01,
  add column if not exists inflation_start date not null default '2026-07-27';
alter table public.value_params alter column form_weight set default 0.5, alter column near_weight set default 0.35;
update public.value_params set form_weight = 0.5, near_weight = 0.35, reversion = 0.10, daily_cap = 0.05;

create or replace function public.update_rider_values() returns integer language plpgsql as $$
declare
  vp public.value_params;
  today date := (public.app_now() at time zone 'Europe/Madrid')::date;
  base_w numeric;
  infl numeric;
  n_leagues integer;
  n integer;
begin
  select * into vp from public.value_params;
  -- peso de los puntos de la temporada base: 1 antes de empezar el juego, baja a 0 en 365 días
  base_w := greatest(0, 1 - greatest(0, today - vp.game_start)::numeric / 365);
  -- inflación: el nivel general de precios sube inflation_month cada mes desde inflation_start
  infl := power(1 + vp.inflation_month, greatest(0, today - vp.inflation_start)::numeric / 30.4375);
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
  ), form as (
    select rs.rider_id, rs.scheme, sum(rs.points) * vp.form_weight as p
    from public.rider_score rs join public.stage s on s.id = rs.stage_id
    where s.date > today - vp.form_days and s.date <= today
    group by rs.rider_id, rs.scheme
  ), coming as (
    -- una fila por carrera: 0 a near_days días de la salida, 1 al empezar, y baja hasta 0 el último día
    select rc.pcs_slug,
           max(case when today < rc.start_date then 1 - (rc.start_date - today)::numeric / vp.near_days
                    else (rc.end_date - today)::numeric / (rc.end_date - rc.start_date + 1) end) as w
    from public.race rc
    where rc.start_date < today + vp.near_days and rc.end_date >= today
    group by rc.pcs_slug
  ), near as (
    select b.rider_id, b.scheme, sum(b.points * c.w) * vp.near_weight as p
    from coming c join public.base_race_points b on b.race_slug = c.pcs_slug
    group by b.rider_id, b.scheme
  ), hype as (
    select l.rider_id,
           sum(case l.kind when 'market_buy' then 1 when 'clause_paid' then 2 when 'sale_game' then -1 end)::numeric as h
    from public.ledger l
    where l.created_at > public.app_now() - interval '7 days'
      and l.kind in ('market_buy', 'clause_paid', 'sale_game') and l.rider_id is not null and l.voided_at is null
    group by l.rider_id
  ), calc as (
    select v.rider_id, v.scheme, v.value::numeric as v,
           public.value_from_points((coalesce(pts.p, 0) + coalesce(b.points, 0) * base_w
                                     + coalesce(form.p, 0) + coalesce(near.p, 0)) * f.factor,
                                    public.age_at(r.birthdate, today), vp.daily_round) * infl as target,
           greatest(-vp.hype_cap, least(vp.hype_cap, coalesce(hype.h, 0) / n_leagues * vp.hype_scale)) as hype_pct
    from public.rider_value v
    join public.rider r on r.id = v.rider_id and r.active
    join public.scheme_factor f on f.scheme = v.scheme
    left join public.rider_base_points b on b.rider_id = v.rider_id and b.scheme = v.scheme
    left join pts on pts.rider_id = v.rider_id and pts.scheme = v.scheme
    left join form on form.rider_id = v.rider_id and form.scheme = v.scheme
    left join near on near.rider_id = v.rider_id and near.scheme = v.scheme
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
end $$;
