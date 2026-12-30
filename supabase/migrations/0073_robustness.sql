-- Máximo de jugadores por liga: con unos 870 ciclistas, a partir de 41 equipos no quedan para repartir plantillas; con 20
-- sigue habiendo mercado. Las ligas que ya tengan más no pierden a nadie.
create or replace function public.add_member(p_league uuid, p_user uuid, p_team_name text, p_country text default null)
returns uuid language plpgsql as $$
declare v_member uuid;
begin
  perform 1 from public.league where id = p_league for update;      -- dos altas a la vez no se saltan el máximo
  if (select count(*) from public.league_member where league_id = p_league) >= 20 then
    raise exception 'Esta liga está completa (máximo 20 jugadores)';
  end if;
  insert into public.league_member (league_id, user_id, team_name, country)
  values (p_league, p_user, p_team_name, nullif(lower(trim(p_country)), '')) returning id into v_member;
  perform public.post_ledger(v_member, 8000000, 'initial', null, 'Presupuesto inicial');
  perform public.assign_initial_team(v_member);
  return v_member;
end $$;

-- Errores de las tareas programadas: uno por tarea y liga, con cuántas veces se ha repetido
create table if not exists public.job_error (
  job text not null,
  league_id uuid references public.league (id) on delete cascade,
  message text not null,
  times integer not null default 1,
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  unique nulls not distinct (job, league_id)
);
alter table public.job_error enable row level security;
revoke all on public.job_error from public, anon, authenticated;

create or replace function public.log_job_error(p_job text, p_league uuid, p_message text) returns void
language sql as $$
  insert into public.job_error (job, league_id, message) values (p_job, p_league, p_message)
  on conflict (job, league_id) do update
    set message = excluded.message, times = job_error.times + 1, last_at = now()
$$;
revoke execute on function public.log_job_error(text, uuid, text) from public, anon, authenticated;

-- Cada liga y cada tarea por su cuenta: si una falla, se apunta y las demás siguen
-- Por lotes: todas las ligas a la vez podrían pasar del tiempo máximo de la tarea; las que falten van al minuto siguiente
create or replace function public.run_due_jobs() returns void language plpgsql as $$
declare
  l record;
  v_now timestamptz := public.app_now();
  v_week date := public.week_start(public.app_now());
  today date := (public.app_now() at time zone 'Europe/Madrid')::date;
begin
  -- Cambio de semana (una vez por liga y semana)
  for l in
    select lg.id from public.league lg
    where not exists (select 1 from public.week_run w where w.league_id = lg.id and w.week_start = v_week)
    limit 500
  loop
    begin
      perform public.rollover_league(l.id, v_week);
    exception when others then perform public.log_job_error('rollover', l.id, sqlerrm);
    end;
  end loop;

  -- Mercados que tocan
  for l in select id from public.league where next_market_at <= v_now order by next_market_at limit 300 loop
    begin
      perform public.resolve_market(l.id);
    exception when others then perform public.log_job_error('market', l.id, sqlerrm);
    end;
  end loop;

  -- Ventas de los jugadores: oferta del juego 12 h antes del cierre y cierre a las 48 h
  begin
    perform public.make_sale_game_offers();
  exception when others then perform public.log_job_error('sale_offers', null, sqlerrm);
  end;
  begin
    perform public.close_sale_listings();
  exception when others then perform public.log_job_error('sale_close', null, sqlerrm);
  end;

  -- Ofertas entre jugadores caducadas
  update public.transfer_offer set status = 'expired' where status = 'open' and expires_at <= v_now;

  -- Valores de mercado, una vez al día desde las 05:00
  if extract(hour from v_now at time zone 'Europe/Madrid') >= 5
     and not exists (select 1 from public.job_state where key = 'rider_values' and last_day = today) then
    begin
      perform public.update_rider_values();
    exception when others then perform public.log_job_error('rider_values', null, sqlerrm);
    end;
  end if;
end $$;

-- Permisos de escritura que no hacen falta (la seguridad por filas ya los impedía)
revoke insert, update, delete, truncate on public.app_clock, public.rider_base_points, public.rider_title, public.rider_value,
  public.scheme_factor, public.scoring_points, public.stage_profile, public.uci_rule from anon, authenticated;

-- El registro de pg_cron crece sin límite (dos tareas por minuto): se guardan 7 días
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('limpiar-registro-cron', '15 4 * * *',
      $c$delete from cron.job_run_details where end_time < now() - interval '7 days'$c$);
  end if;
end $$;

-- Fotos de perfil: solo imágenes y de 3 MB como mucho. Cada uno puede ver sus ficheros (hace falta para borrarlos)
do $$ begin
  if to_regclass('storage.buckets') is not null then
    update storage.buckets set file_size_limit = 3 * 1024 * 1024,
           allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'image/gif']
     where id = 'avatars';
    drop policy if exists "avatars: ver las mías" on storage.objects;
    create policy "avatars: ver las mías" on storage.objects for select to authenticated
      using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
  end if;
end $$;

-- Foto de perfil: solo un ciclista generado, una foto subida por ese mismo jugador o la de su cuenta de Google. Con una
-- dirección cualquiera, quien viera la foto dejaría su IP en un servidor ajeno
create or replace function public.profile_avatar_trg() returns trigger language plpgsql as $$
begin
  if new.avatar_url is null
     or new.avatar_url ~ '^cyclist:[0-9-]{1,60}$'
     or new.avatar_url ~ '^https://lh[0-9]\.googleusercontent\.com/[^[:space:]]+$'
     or new.avatar_url ~ ('^https://yjevkuhcrrumtwaonrqv\.supabase\.co/storage/v1/object/public/avatars/' || new.user_id
                          || '/[A-Za-z0-9._-]{1,100}$') then
    return new;
  end if;
  if tg_op = 'INSERT' then new.avatar_url := null; return new; end if;     -- el alta no falla por una foto
  raise exception 'Esa foto no es válida';
end $$;
drop trigger if exists profile_avatar on public.profile;
create trigger profile_avatar before insert or update of avatar_url on public.profile
  for each row execute function public.profile_avatar_trg();

-- Códigos de invitación con un generador seguro: random() se puede llegar a predecir
create or replace function public.gen_invite_code() returns text language plpgsql as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  bytes bytea;
  code text;
begin
  loop
    bytes := uuid_send(gen_random_uuid());
    code := '';
    for i in 0..5 loop code := code || substr(alphabet, 1 + get_byte(bytes, i) % 32, 1); end loop;
    exit when not exists (select 1 from public.league where invite_code = code);
  end loop;
  return code;
end $$;

-- Funciones internas: solo las llaman otras funciones y las tareas programadas
do $$ declare f regprocedure; begin
  for f in
    select oid::regprocedure from pg_proc where pronamespace = 'public'::regnamespace and not prosecdef and proname in
      ('add_member', 'assign_initial_team', 'auto_lineup', 'close_sale_listings', 'compute_base_points', 'gen_invite_code',
       'make_sale_game_offers', 'open_sale_listing', 'post_ledger', 'refresh_clauses', 'relink_results', 'resolve_market',
       'rollover_league', 'run_due_jobs', 'score_stage', 'seed_initial_values', 'seed_values_by_scheme', 'settle_member',
       'update_rider_values')
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f);
  end loop;
end $$;
