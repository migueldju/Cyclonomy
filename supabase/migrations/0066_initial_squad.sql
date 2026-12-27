-- Plantilla inicial: 20 ciclistas al azar que suman unos 5.000.000 € (antes, 16 y 4.000.000 €).
-- Solo para los equipos que se creen desde ahora.

CREATE OR REPLACE FUNCTION public.assign_initial_team(p_member uuid, p_count integer DEFAULT 20, p_target bigint DEFAULT 5000000, p_tol bigint DEFAULT 100000, p_cap bigint DEFAULT 1500000)
 RETURNS void
 LANGUAGE plpgsql
AS $function$
declare
  v_league uuid;
  v_scheme text;
  picked bigint[];
  s bigint; x bigint; xv bigint; y bigint; yv bigint; desired bigint;
begin
  select league_id into v_league from public.league_member where id = p_member;
  v_scheme := public.league_scheme(v_league);
  -- sin pasar del máximo de la liga (las antiguas podían tener menos de 20)
  select least(p_count, l.max_riders) into p_count from public.league l where l.id = v_league;
  select array_agg(f.id) into picked
  from (select f.id from public.free_riders(v_league) f where f.market_value <= p_cap order by random() limit p_count) f;
  if picked is null then return; end if;

  for i in 1..400 loop
    select sum(public.rider_value(id, v_scheme)) into s from public.rider where id = any (picked);
    exit when abs(s - p_target) <= p_tol;
    x := picked[1 + floor(random() * array_length(picked, 1))::int];
    xv := public.rider_value(x, v_scheme);
    desired := xv + (p_target - s);
    select c.id, c.market_value into y, yv
    from (select f.id, f.market_value from public.free_riders(v_league) f
          where f.market_value <= p_cap and not (f.id = any (picked))
          order by abs(f.market_value - desired) limit 5) c
    order by random() limit 1;
    if y is not null and abs(s - xv + yv - p_target) < abs(s - p_target) then
      picked := array_replace(picked, x, y);
    end if;
  end loop;

  insert into public.ownership (league_id, rider_id, member_id, price_paid, clause, acquired_at, eligible_from)
  select v_league, r.id, p_member, public.rider_value(r.id, v_scheme), round(public.rider_value(r.id, v_scheme) * 1.5),
         public.app_now(), public.app_now()
  from public.rider r where r.id = any (picked);
end $function$;
