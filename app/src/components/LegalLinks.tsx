import { router } from 'expo-router';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { DISCORD_URL } from '../lib/links';
import { colors, fonts, space, themed } from '../theme';
import { Txt } from './Txt';

/** Pie con las condiciones, la privacidad y, si lo hay, el Discord. `dark`: sobre asfalto */
export function LegalLinks({ dark }: { dark?: boolean }) {
  const links = [
    { label: t('legal.terms'), go: () => router.push('/terms') },
    { label: t('legal.privacy'), go: () => router.push('/privacy') },
    ...(DISCORD_URL ? [{ label: 'Discord', go: () => Linking.openURL(DISCORD_URL) }] : []),
  ];
  return (
    <View style={styles.row}>
      {links.map((l) => (
        <Pressable key={l.label} onPress={l.go} accessibilityRole="link" hitSlop={8}>
          <Txt variant="small" style={[styles.link, dark && { color: '#C9D2D6' }]}>{l.label}</Txt>
        </Pressable>
      ))}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: space.l },
  link: { fontFamily: fonts.bodyMedium, color: colors.inkSoft, textDecorationLine: 'underline' },
}));
