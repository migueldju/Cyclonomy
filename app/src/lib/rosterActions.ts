import type { SheetAction } from '../components/Modal';
import { t } from '../i18n';
import { api } from './api';
import { dateTime, money, moneyShort } from './format';
import type { RosterRow } from './types';

/** Acciones sobre un ciclista de mi plantilla: vender al juego, cambiar la cláusula, blindarlo, poner o quitar de la venta */
export function actionsFor(r: RosterRow, opts: { onChangeClause?: () => void; onLock?: () => void } = {}): SheetAction[] {
  if (!r.transferable) return [];               // le llega o se va el lunes: no se puede tocar
  const out: SheetAction[] = [];
  if (r.game_offer_id && r.game_offer_amount) {
    out.push({
      icon: 'cash-outline', kind: 'primary', label: t('actions.sellToGameShort'),
      detail: t('actions.sellToGameDetail', { amount: moneyShort(r.game_offer_amount), when: dateTime(r.game_offer_expires) }),
      onPress: () => api.acceptGameOffer(r.game_offer_id!),
      done: t('toast.soldToGame', { name: r.rider_name, amount: money(r.game_offer_amount) }),
    });
  }
  if (opts.onChangeClause) {
    out.push({ icon: 'options-outline', label: t('actions.changeClause'),
               detail: t('actions.changeClauseDetail', { amount: moneyShort(r.clause) }), onPress: opts.onChangeClause });
  }
  // blindarlo la semana que viene (una vez por semana)
  if (!r.locked_next) {
    out.push({ icon: 'lock-closed-outline', label: t('actions.lockShort'),
               detail: t('actions.lockDetail', { amount: moneyShort(r.lock_cost) }),
               // con confirmación (qué semana y qué protege) si la pantalla la ofrece
               onPress: opts.onLock ?? (() => api.lockRider(r.ownership_id)),
               done: opts.onLock ? undefined : t('toast.locked', { name: r.rider_name }) });
  }
  out.push(r.for_sale
    ? { icon: 'close-circle-outline', label: t('actions.unsell'), detail: t('actions.unsellDetail'),
        onPress: () => api.setForSale(r.ownership_id, false), done: t('toast.unsold', { name: r.rider_name }) }
    : { icon: 'pricetag-outline', label: t('actions.sell'), detail: t('actions.sellDetail'),
        onPress: () => api.setForSale(r.ownership_id, true), done: t('toast.forSale', { name: r.rider_name }) });
  return out;
}

/** Lo que vale una cláusula desde que se blinda al ciclista hasta que termina el blindaje: un 10 % más */
export const withLock = (clause: number) => Math.round((clause * 11) / 10);

/** Cláusula mínima: el 130 % de su base (lo pagado o, si es mayor, el valor de mercado). No hay máxima */
export const clauseMin = (r: { clause_base: number }) => Math.ceil((r.clause_base * 13) / 10);

/** Lo que cuesta (positivo) o devuelve (negativo) poner la cláusula en una cantidad: la mitad de la subida, un cuarto de la bajada */
export function clauseChange(clause: number, target: number): number {
  return target >= clause ? Math.ceil((target - clause) / 2) : -Math.floor((clause - target) / 4);
}
