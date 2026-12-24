-- El reparto semanal pasa de 200 a 1000 € por punto en todas las ligas (desde el próximo pago: lo ya cobrado no cambia).

create or replace function public.league_payout_trg() returns trigger
language plpgsql as $$
begin
  new.payout_mode := 'per_point';
  new.payout_per_point := 1000;
  new.payout_by_position := '{}';
  return new;
end $$;

alter table public.league alter column payout_per_point set default 1000;
update public.league set payout_per_point = 1000;
