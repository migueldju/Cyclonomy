-- Los puntos de temporada de un ciclista empiezan en 0 con el juego: la temporada base solo sirve para calcular valores.
create or replace view public.rider_season_points with (security_invoker = true) as
select rs.rider_id,
       extract(year from s.date)::smallint as season,
       sum(rs.points)::integer as points,
       rs.scheme
from public.rider_score rs
join public.stage s on s.id = rs.stage_id
join public.race rc on rc.id = s.race_id
where s.date <= (public.app_now() at time zone 'Europe/Madrid')::date
  and rc.season > (select v.base_season from public.value_params v)
group by rs.rider_id, extract(year from s.date), rs.scheme;
