import { StyleSheet, TextInput, View } from 'react-native';
import { t } from '../i18n';
import { money, ordinal, parseAmount } from '../lib/format';
import { colors, fonts, radius, space, themed, type } from '../theme';
import { Button } from './Button';
import { InfoButton } from './Info';
import { Toggle } from './Inputs';
import { Txt } from './Txt';

const MAX_PLACES = 20;
const MAX_PRIZE = 10_000_000;
const DEFAULT_PRIZES = [300_000, 200_000, 100_000];

/** Premios por puesto en la clasificación de la semana: [1.º, 2.º, …]; vacío = sin premios */
export function PrizeEditor({ value, onChange }: { value: number[]; onChange: (v: number[]) => void }) {
  const on = value.length > 0;
  return (
    <View>
      <Toggle label={t('settings.prizes')} value={on} onChange={(v) => onChange(v ? DEFAULT_PRIZES : [])} icon="trophy-outline"
              extra={<InfoButton compact title={t('settings.prizes')} items={[t('settings.prizesHint')]} style={{ backgroundColor: colors.paper }} />} />
      {on ? (
        <View style={styles.box}>
          {value.map((v, i) => (
            <View key={i} style={styles.line}>
              <Txt variant="number" style={styles.place}>{ordinal(i + 1)}</Txt>
              <View style={styles.amountBox}>
                <TextInput value={v ? money(v).replace(/\s*€\s*/, '') : ''} placeholder="0" placeholderTextColor={colors.inkSoft}
                           onChangeText={(x) => onChange(value.map((o, j) => (j === i ? Math.min(MAX_PRIZE, parseAmount(x) ?? 0) : o)))}
                           keyboardType="number-pad" style={styles.amount} accessibilityLabel={`${t('settings.prizes')}: ${ordinal(i + 1)}`} />
                <Txt variant="small">€</Txt>
              </View>
            </View>
          ))}
          <View style={styles.actions}>
            {value.length < MAX_PLACES ? (
              <Button small kind="secondary" label={t('settings.prizeAdd')} onPress={() => onChange([...value, 0])} />
            ) : null}
            {value.length > 1 ? (
              <Button small kind="quiet" label={t('settings.prizeRemove')} onPress={() => onChange(value.slice(0, -1))} />
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  box: { backgroundColor: colors.road, borderRadius: 14, padding: space.m, gap: space.s, marginBottom: space.m },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  place: { width: 44 },
  amountBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.s, backgroundColor: colors.paper, borderRadius: radius.m,
    borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.m,
  },
  amount: { flex: 1, minWidth: 0, paddingVertical: 9, fontFamily: fonts.bodyBold, fontSize: type.body, color: colors.ink },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s, marginTop: space.xs },
}));
