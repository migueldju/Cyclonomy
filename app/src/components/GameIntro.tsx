import { StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { cardShadow, colors, fonts, space, themed, type } from '../theme';
import { Txt } from './Txt';

const STEPS = [
  { title: 'landing.s1T', text: 'landing.s1' },
  { title: 'landing.s2T', text: 'landing.s2' },
  { title: 'landing.s3T', text: 'landing.s3' },
] as const;

/** Los tres pasos del juego, numerados; `columns`: cuántos por fila (1 en el móvil, 3 en pantallas anchas) */
export function HowItWorks({ columns = 1 }: { columns?: number }) {
  return (
    <View style={styles.grid}>
      {STEPS.map((s, i) => (
        <View key={s.title} style={[styles.card, { flexBasis: columns > 1 ? `${100 / columns - 3}%` : '100%' }]}>
          <View style={styles.stepNum}><Txt style={styles.stepNumText}>{i + 1}</Txt></View>
          <Txt variant="lead" style={styles.cardTitle}>{t(s.title)}</Txt>
          <Txt style={styles.cardText}>{t(s.text)}</Txt>
        </View>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.l },
  card: {
    flexGrow: 1, backgroundColor: colors.paper, borderRadius: 20, padding: space.xl, gap: space.s, ...cardShadow,
  },
  stepNum: {
    width: 40, height: 40, borderRadius: 20, backgroundColor: colors.jersey, alignItems: 'center', justifyContent: 'center',
    marginBottom: space.xs,
  },
  stepNumText: { fontFamily: fonts.number, fontSize: 20, color: colors.jerseyInk },
  cardTitle: { fontFamily: fonts.bodyBold },
  cardText: { color: colors.inkSoft, fontSize: type.body, lineHeight: 22 },
}));
