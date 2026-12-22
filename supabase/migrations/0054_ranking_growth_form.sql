-- Página de ciclistas: crecimiento del valor en los últimos 7 días (en %) y puntos de los últimos 15 días, para ordenar.
-- El crecimiento es nulo si hace 7 días el ciclista aún no tenía valor. El orden por defecto no cambia.
drop function if exists public.get_ranking(uuid, integer);
create function public.get_ranking(p_league uuid, p_limit integer default null)
returns table(rider_id bigint, name text, pro_team text, nationality text, age integer, market_value bigint,
              season_points integer, owner_member_id uuid, owner_team text, is_mine boolean, photo_url text,
              growth_7d numeric, points_15d integer)
language plpgsql stable security definer set search_path to 'public'
as $function$
declare
  v_scheme text := public.league_scheme(p_league);
  me public.league_member := public.my_member(p_league);
  v_today date := (public.app_now() at time zone 'Europe/Madrid')::date;
  v_season integer := extract(year from v_today);
begin
  return query
  with form as (
    select rs.rider_id as rid, sum(rs.points)::integer as pts
    from public.rider_score rs join public.stage s on s.id = rs.stage_id
    where rs.scheme = v_scheme and s.date > v_today - 15 and s.date <= v_today
    group by rs.rider_id
  )
  select r.id, r.name, t.name, r.nationality, public.age_at(r.birthdate)::int, cur.value,
         coalesce(sp.points, 0), m.id, m.team_name, coalesce(m.id = me.id, false), r.photo_url,
         round((cur.value - old.value) * 100.0 / nullif(old.value, 0), 2), coalesce(f.pts, 0)
  from public.rider r
  cross join lateral (select public.rider_value(r.id, v_scheme) as value) cur
  left join lateral (select h.value from public.rider_value_history h
                     where h.rider_id = r.id and h.scheme = v_scheme and h.day <= v_today - 7
                     order by h.day desc limit 1) old on true
  left join form f on f.rid = r.id
  left join public.team t on t.id = r.team_id
  left join public.rider_season_points sp on sp.rider_id = r.id and sp.season = v_season and sp.scheme = v_scheme
  left join public.ownership o on o.league_id = p_league and o.rider_id = r.id
  left join public.league_member m on m.id = o.member_id
  where r.active
  order by coalesce(sp.points, 0) desc, cur.value desc, r.name
  limit p_limit;
end $function$;
revoke all on function public.get_ranking(uuid, integer) from public, anon;
grant execute on function public.get_ranking(uuid, integer) to authenticated, service_role;
