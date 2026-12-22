import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode, useEffect, useRef, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { cardShadow, colors, fonts, space, themed, type } from '../theme';
import { Txt } from './Txt';

/** Desplegable de la web de escritorio: el menú sale debajo del botón y se queda abierto hasta pulsar fuera (o Escape).
 *  El bloque que lo contiene necesita más zIndex que los que tenga debajo, para que el menú los tape. */
export function Dropdown({ text, label, active, children }: {
  text: string; label: string; children: ReactNode;
  active?: boolean;               // resaltado: hay algo elegido
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<View>(null);

  useEffect(() => {
    if (!open || Platform.OS !== 'web') return;
    const onDown = (e: PointerEvent) => {
      if (!(box.current as unknown as HTMLElement | null)?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <View ref={box} style={styles.box}>
      <Pressable onPress={() => setOpen(!open)} accessibilityRole="button" accessibilityLabel={`${label}: ${text}`}
                 accessibilityState={{ expanded: open }} style={[styles.button, active && styles.buttonOn]}>
        <Txt numberOfLines={1} style={[styles.text, active && { color: colors.paper }]}>{text}</Txt>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={active ? colors.paper : colors.inkSoft} />
      </Pressable>
      {open ? (
        <View style={styles.menu}>
          <ScrollView style={{ maxHeight: 300 }} contentContainerStyle={{ padding: space.xs }}>{children}</ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Opción del menú: texto y, a la derecha, el icono de su estado */
export function DropdownItem({ text, icon, on, onPress }: {
  text: string; icon?: keyof typeof Ionicons.glyphMap; on: boolean; onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityState={{ selected: on }}
               style={({ pressed, hovered }: { pressed: boolean; hovered?: boolean }) =>
                 [styles.item, (on || hovered) && { backgroundColor: colors.road }, pressed && { opacity: 0.7 }]}>
      <Txt numberOfLines={1} style={[styles.text, on && { fontFamily: fonts.bodyBold }]}>{text}</Txt>
      {icon ? <Ionicons name={icon} size={18} color={on ? colors.ink : colors.inkSoft} /> : null}
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  box: { flex: 1, minWidth: 0, zIndex: 30 },
  button: {
    flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.l, height: 38, borderRadius: 999,
    borderWidth: 1, borderColor: colors.line, backgroundColor: colors.paper,
  },
  buttonOn: { backgroundColor: colors.ink, borderColor: colors.ink },
  text: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.ink, letterSpacing: 0.2 },
  menu: {
    position: 'absolute', top: 44, left: 0, right: 0, backgroundColor: colors.paper, borderRadius: 16, borderWidth: 1,
    borderColor: colors.line, ...cardShadow,
  },
  item: {
    flexDirection: 'row', alignItems: 'center', gap: space.s, paddingHorizontal: space.m, paddingVertical: 10, borderRadius: 12,
  },
}));
