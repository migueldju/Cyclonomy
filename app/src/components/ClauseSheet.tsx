import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { api } from '../lib/api';
import { money, moneyShort, parseAmount } from '../lib/format';
import { clauseChange, clauseMin, withLock } from '../lib/rosterActions';
import type { RosterRow } from '../lib/types';
import { colors, fonts, space, themed, type } from '../theme';
import { AmountField } from './AmountField';
import { Button } from './Button';
import { StatTile, StatTiles } from './Hero';
import { InfoButton } from './Info';
import { showToast } from './Toast';
import { Sheet } from './Modal';
import { ErrorText } from './Section';
import { Txt } from './Txt';

const MAX_DIGITS = 12;          // lo que cabe en el campo; el límite real es el saldo

/**
 * Cambiar la cláusula de uno de mis ciclistas: se escribe la cantidad, desde el 130 % de su base (lo que pagó o, si es
 * mayor, su valor de mercado) y sin máximo. Subir cuesta la mitad de lo que sube; bajar devuelve un cuarto.
 */
export function ClauseSheet({ row, available, visible, onClose, onDone }: {
  row: RosterRow | null; available: number | null | undefined; visible: boolean; onClose: () => void; onDone?: () => void;
}) {
  const current = row?.clause_set ?? 0;                                // sin el 10 % del blindaje: ese no se paga ni se devuelve
  const [target, setTarget] = useState<number | null>(current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { if (visible) { setTarget(current); setError(null); } }, [visible, current]);

  if (!row) return null;
  const min = clauseMin(row);
  const same = target == null || target === current;
  const low = !same && target < min;
  const change = same || low ? 0 : clauseChange(current, target);     // > 0 pago, < 0 me devuelven
  const boosted = row.clause > row.clause_set;                        // blindado: vale un 10 % más hasta que acabe
  const after = available != null ? available - change : null;
  const short = change > 0 && after != null && after < 0;
  const blocked = same || low || short;

  async function confirm() {
    if (!row || blocked || busy || target == null) return;
    setBusy(true);
    setError(null);
    try {
      await api.setClause(row.ownership_id, target);
      showToast(t('toast.clause', { name: row.rider_name, amount: money(target) }));
      onDone?.();
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet visible={visible} onClose={onClose} title={t('clause.title', { name: row.rider_name })}>
      <Txt variant="label" style={{ marginBottom: space.xs }}>{t('clause.level')}</Txt>
      <AmountField box={styles.amountBox} value={target != null ? money(target).replace(/\s*€\s*/, '') : ''} selectTextOnFocus
                   onChangeText={(v) => { setTarget(parseAmount(v.replace(/\D/g, '').slice(0, MAX_DIGITS))); setError(null); }}
                   onSubmitEditing={confirm} style={styles.amount} accessibilityLabel={t('clause.level')}>
        <Txt style={styles.euro}>€</Txt>
      </AmountField>
      <View style={styles.limits}>
        <Txt variant="small">{t('actions.changeClauseDetail', { amount: moneyShort(current) })}</Txt>
        <Txt variant="small" style={low && { color: colors.red }}>{t('sheet.minimum', { amount: money(min) })}</Txt>
      </View>
      {boosted && !low ? <Txt variant="small" style={{ marginTop: space.xs }}>{t('clause.withLock', { amount: money(withLock(target ?? current)) })}</Txt> : null}
      {same || low ? null : (
        <StatTiles style={{ marginTop: space.m }}>
          <StatTile label={change > 0 ? t('clause.pay') : t('clause.receive')} value={money(Math.abs(change))}
                    icon={change > 0 ? 'arrow-up-circle-outline' : 'arrow-down-circle-outline'}
                    color={change > 0 ? undefined : colors.green} />
          {after != null ? (
            <StatTile label={t('squad.balance')} value={money(after)} icon="wallet-outline"
                      color={short ? colors.red : undefined} />
          ) : null}
        </StatTiles>
      )}

      <ErrorText error={error} />
      <Button onPress={confirm} busy={busy} disabled={blocked} style={{ marginTop: space.l }}
              label={same || low ? t('clause.chooseOther') : change > 0
                ? t('clause.raiseTo', { clause: moneyShort(target), amount: money(change) })
                : t('clause.lowerTo', { clause: moneyShort(target), amount: money(-change) })} />
      <View style={styles.foot}>
        <InfoButton title={t('clause.title', { name: row.rider_name })}
                    items={[t('clause.rule', { base: moneyShort(row.clause_base) }), t('clause.hint')]} />
        <Button label={t('common.cancel')} kind="quiet" onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = themed(() => StyleSheet.create({
  amountBox: {
    flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: colors.road, borderRadius: 14,
    paddingHorizontal: space.l, minHeight: 56,
  },
  amount: { flex: 1, minWidth: 0, textAlign: 'right', fontFamily: fonts.number, fontSize: type.title, color: colors.ink, paddingVertical: 0 },
  euro: { fontFamily: fonts.number, fontSize: type.title, color: colors.inkSoft },
  limits: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: space.s, marginTop: space.s },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.m },
}));
