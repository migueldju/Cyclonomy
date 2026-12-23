-- =====================================================================================
-- 0057 · Ofertas entre jugadores inmediatas: al aceptarla, el ciclista pasa en el momento al equipo del comprador y ya
--        se puede inscribir (antes, el lunes siguiente). Como en los clausulazos, sigue puntuando para su antiguo dueño
--        en las carreras con la inscripción ya cerrada y sale de las que aún están abiertas. Si estaba a la venta, se
--        retira del mercado y se anulan las pujas. El lunes queda solo para los clausulazos a ciclistas blindados.
-- =====================================================================================

create or replace function public.respond_offer(p_offer bigint, p_accept boolean) returns void
language plpgsql security definer set search_path = public as $$
declare
  t public.transfer_offer;
  o public.ownership;
  lg public.league;
  m public.league_member;
  v_now timestamptz := public.app_now();
begin
  select * into t from public.transfer_offer where id = p_offer for update;
  if not found or t.status <> 'open' or t.expires_at <= v_now then
    raise exception 'La oferta ya no está disponible';
  end if;
  m := public.my_member(t.league_id);
  if t.to_member_id <> m.id then raise exception 'Esta oferta no es para ti'; end if;

  if not p_accept then
    update public.transfer_offer set status = 'rejected' where id = t.id;
    return;
  end if;

  select * into o from public.ownership where id = t.ownership_id for update;
  if not found or o.member_id <> m.id or o.pending_member_id is not null then
    raise exception 'El ciclista ya no está disponible';
  end if;
  select * into lg from public.league where id = t.league_id;
  if public.roster_count(t.from_member_id) >= lg.max_riders then
    raise exception 'El comprador ya no tiene hueco en su plantilla';
  end if;
  if not public.can_spend(t.from_member_id, t.amount) then
    raise exception 'El comprador ya no tiene saldo suficiente';
  end if;

  perform public.post_ledger(t.from_member_id, -t.amount, 'offer_paid', o.rider_id, 'Oferta aceptada');
  perform public.post_ledger(m.id, t.amount, 'offer_received', o.rider_id, 'Venta a otro jugador');

  update public.transfer_offer set status = case when id = t.id then 'accepted' else 'cancelled' end
   where ownership_id = o.id and status = 'open';
  update public.game_offer set status = 'expired' where ownership_id = o.id and status = 'open';

  -- si estaba a la venta: fuera del mercado y pujas anuladas
  delete from public.bid where listing_id in
    (select id from public.market_listing where seller_ownership_id = o.id and not resolved);
  update public.market_listing set resolved = true where seller_ownership_id = o.id and not resolved;

  -- fuera de las inscripciones de su antiguo dueño que siguen abiertas
  delete from public.race_entry_rider er
   using public.race_entry e, public.race rc
   where er.entry_id = e.id and rc.id = e.race_id and er.rider_id = o.rider_id
     and e.league_id = o.league_id and e.member_id = o.member_id and rc.entries_close_at > v_now;

  -- la cláusula nueva la pone el disparador de ownership (130 % de lo pagado o del valor), que también quita el blindaje
  update public.ownership
     set member_id = t.from_member_id, price_paid = t.amount, acquired_at = v_now, eligible_from = v_now, for_sale = false
   where id = o.id;
end $$;
