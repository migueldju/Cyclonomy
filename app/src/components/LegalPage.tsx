import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { t, useI18n } from '../i18n';
import { legalDoc, type LegalDoc } from '../lib/legal';
import { LEGAL } from '../lib/links';
import { colors, space, themed } from '../theme';
import { Txt } from './Txt';

/** Condiciones de uso y política de privacidad: se ven con sesión y sin ella */
export function LegalPage({ doc }: { doc: LegalDoc }) {
  const { lang } = useI18n();
  const insets = useSafeAreaInsets();
  const back = () => (router.canGoBack() ? router.back() : router.replace('/'));
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.inner, { paddingTop: insets.top + space.l }]}>
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel={t('common.back')} hitSlop={8} style={styles.back}>
        <Ionicons name="chevron-back" size={24} color={colors.ink} />
      </Pressable>
      <Txt variant="hero">{t(doc === 'terms' ? 'legal.terms' : 'legal.privacy')}</Txt>
      <Txt variant="small">{LEGAL.updated.split('-').reverse().join('/')}</Txt>
      {legalDoc(doc, lang).map((s) => (
        <View key={s.title} style={styles.section}>
          <Txt variant="lead">{s.title}</Txt>
          {s.text.map((p) => <Txt key={p}>{p}</Txt>)}
        </View>
      ))}
    </ScrollView>
  );
}

const styles = themed(() => StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.paper },
  inner: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: space.xl, paddingBottom: space.xxl * 2 },
  back: { alignSelf: 'flex-start', marginBottom: space.l },
  section: { marginTop: space.xl, gap: space.s },
}));
