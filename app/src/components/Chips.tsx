import { FlatList, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, fonts, space, themed, type } from '../theme';
import { Txt } from './Txt';

/** Fila de filtros que se desliza en horizontal: se elige una opción. */
export function Chips<T extends string>({ label, items, value, onChange }: {
  label: string; items: [T, string][]; value: T; onChange: (v: T) => void;
}) {
  return (
    <View style={{ gap: space.xs }}>
      <Txt variant="label">{label}</Txt>
      <FlatList
        horizontal showsHorizontalScrollIndicator={false}
        data={items}
        keyExtractor={(c) => c[0]}
        contentContainerStyle={{ gap: space.s }}
        renderItem={({ item: [code, name] }) => <Chip text={name} on={value === code} onPress={() => onChange(code)} />}
      />
    </View>
  );
}

export function Chip({ text, on, onPress, style }: { text: string; on: boolean; onPress: () => void; style?: ViewStyle }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
               style={[styles.chip, on && styles.chipOn, style]}>
      <Txt style={[styles.chipText, on && { color: colors.paper }]}>{text}</Txt>
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  chip: {
    paddingHorizontal: space.l, paddingVertical: 8, borderRadius: 999, borderWidth: 1,
    borderColor: colors.line, backgroundColor: colors.paper,
  },
  chipOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  chipText: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.ink, letterSpacing: 0.2 },
}));
