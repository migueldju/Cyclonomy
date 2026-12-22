import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { t } from '../i18n';
import { api } from '../lib/api';
import { countdown, dateTime, money, moneyShort, parseAmount } from '../lib/format';
import type { MarketRow } from '../lib/types';
import { colors, fonts, space, themed, type } from '../theme';
import { Button } from './Button';
import { ErrorText } from './Section';
import { showToast } from './Toast';
import { Txt } from './Txt';

/**
 * Web de escritorio: lo que se abre debajo de un ciclista del mercado. Pujar, cambiar o retirar mi puja y, si es una
 * venta mía, venderlo al juego o quitarlo de la venta. Cada panel guarda su cantidad: puede haber varios abiertos.
 */
export function ListingPanel({ r, last, onDone, onClose }: {
  r: MarketRow; last: boolean; onClose: () => void;
  onDone: () => void;             // algo ha cambiado: recargar el mercado y el dinero
}) {
  const [text, setText] = useState(String(r.my_bid ?? r.base_value));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const amount = parseAmount(text);
  const low = amount == null || amount < r.base_value;

  async function run(key: string, action: () => Promise<unknown>, toast: string) {
    if (busy) return;
    setBusy(key);
    setError(null);
    try {
      await action();
      showToast(toast);
      onDone();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  }
  const bid = () => {
    if (!low) run('bid', () => api.placeBid(r.listing_id, amount!), t('toast.bid', { name: r.rider_name, amount: money(amount) }));
  };

  return (
    <View style={[styles.panel, !last && styles.line]}>
      <View style={styles.info}>
        <View style={styles.chip}>
          <Ionicons name="time-outline" size={14} color={colors.inkSoft} />
          <Txt variant="small">{countdown(r.closes_at)}</Txt>
        </View>
        {r.is_mine ? null : <Txt variant="small" style={amount != null && low && { color: colors.red }}>
          {t('sheet.minimum', { amount: money(r.base_value) })}
        </Txt>}
        <View style={{ flex: 1 }} />
        {/* ficha del ciclista */}
        <Pressable onPress={() => router.push(`/rider/${r.rider_id}`)} accessibilityRole="link" accessibilityLabel={r.rider_name}
                   hitSlop={6} style={({ pressed }) => pressed && { opacity: 0.6 }}>
          <Ionicons name="eye-outline" size={20} color={colors.ink} />
        </Pressable>
      </View>

      {r.is_mine ? (
        <>
          <Txt variant="small">
            {r.game_offer_amount
              ? t('actions.sellToGameDetail', { amount: moneyShort(r.game_offer_amount), when: dateTime(r.game_offer_expires) })
              : t('market.gameWillOffer')}
            {'\n'}{t('actions.unsell')}: {t('actions.unsellDetail')}
          </Txt>
          <View style={styles.actions}>
            {r.game_offer_id && r.game_offer_amount ? (
              <Button label={t('actions.sellToGameShort')} style={styles.grow} busy={busy === 'game'} disabled={!!busy && busy !== 'game'}
                      onPress={() => run('game', () => api.acceptGameOffer(r.game_offer_id!),
                                         t('toast.soldToGame', { name: r.rider_name, amount: money(r.game_offer_amount) }))} />
            ) : null}
            <Button label={t('actions.unsell')} kind="danger" style={styles.grow} busy={busy === 'unsell'} disabled={!!busy && busy !== 'unsell'}
                    onPress={() => run('unsell', () => api.setForSale(r.seller_ownership_id!, false), t('toast.unsold', { name: r.rider_name }))} />
          </View>
        </>
      ) : (
        <View style={styles.actions}>
          <View style={styles.amountBox}>
            <TextInput value={amount != null ? money(amount).replace(/\s*€\s*/, '') : ''} onChangeText={setText} onSubmitEditing={bid}
                       keyboardType="number-pad" style={styles.amount} accessibilityLabel={t('sheet.amountLabel')}
                       placeholder="0" placeholderTextColor={colors.inkSoft} />
            <Txt style={styles.euro}>€</Txt>
          </View>
          <Button label={r.my_bid ? t('market.changeBid') : t('market.bid')} onPress={bid} style={styles.grow}
                  busy={busy === 'bid'} disabled={low || (!!busy && busy !== 'bid')} />
          {r.my_bid ? (
            <Button label={t('market.cancelBid')} kind="danger" style={styles.grow} busy={busy === 'cancel'} disabled={!!busy && busy !== 'cancel'}
                    onPress={() => run('cancel', () => api.cancelBid(r.listing_id), t('toast.bidCancelled', { name: r.rider_name }))} />
          ) : null}
        </View>
      )}
      {error ? <ErrorText error={error} /> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  panel: { paddingHorizontal: space.l, paddingBottom: space.l, gap: space.m },
  line: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  info: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.road, borderRadius: 999,
    paddingHorizontal: 10, paddingVertical: 5,
  },
  // si no caben en una línea (con la puja hecha hay dos botones), los botones bajan
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'stretch', gap: space.s },
  grow: { flexGrow: 1 },
  amountBox: {
    flexGrow: 2, flexBasis: 200, flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: colors.road,
    borderRadius: 14, paddingHorizontal: space.l, minHeight: 48,
  },
  amount: { flex: 1, minWidth: 0, textAlign: 'right', fontFamily: fonts.number, fontSize: type.title, color: colors.ink, paddingVertical: 0 },
  euro: { fontFamily: fonts.number, fontSize: type.title, color: colors.inkSoft },
}));
