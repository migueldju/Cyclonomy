import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { getLang, t } from '../i18n';
import { manualFor, ManualSection } from '../lib/manual';
import { cardShadow, colors, fonts, space, themed, type } from '../theme';
import { Txt } from './Txt';

/** Manual del juego: secciones desplegables y, dentro, cada pregunta desplegable con su explicación */
export function Manual() {
  const sections = manualFor(getLang());
  // abiertos: «s» para una sección y «s.i» para una pregunta
  const [open, setOpen] = useState<Set<string>>(new Set());
  const all = sections.flatMap((s, i) => [String(i), ...s.items.map((_, j) => `${i}.${j}`)]);
  const allOpen = all.every((k) => open.has(k));
  const toggle = (k: string) => setOpen((cur) => {
    const next = new Set(cur);
    if (next.has(k)) next.delete(k); else next.add(k);
    return next;
  });

  return (
    <View style={{ gap: space.m }}>
      <Pressable onPress={() => setOpen(allOpen ? new Set() : new Set(all))} accessibilityRole="button"
                 style={({ pressed }) => [styles.all, pressed && { opacity: 0.7 }]}>
        <Ionicons name={allOpen ? 'contract-outline' : 'expand-outline'} size={16} color={colors.ink} />
        <Txt style={styles.allText}>{allOpen ? t('manual.collapseAll') : t('manual.expandAll')}</Txt>
      </Pressable>
      {sections.map((s, i) => (
        <Section key={s.title} s={s} index={i} open={open} toggle={toggle} />
      ))}
    </View>
  );
}

function Section({ s, index, open, toggle }: {
  s: ManualSection; index: number; open: Set<string>; toggle: (k: string) => void;
}) {
  const isOpen = open.has(String(index));
  return (
    <View style={styles.card}>
      <Pressable onPress={() => toggle(String(index))} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}
                 style={({ pressed }) => [styles.head, pressed && { opacity: 0.8 }]}>
        <View style={styles.icon}><Ionicons name={s.icon} size={20} color={colors.jerseyInk} /></View>
        <View style={{ flex: 1 }}>
          <Txt style={styles.title}>{s.title}</Txt>
          <Txt variant="small">{t('manual.topics', { n: s.items.length })}</Txt>
        </View>
        <Ionicons name={isOpen ? 'chevron-up' : 'chevron-down'} size={20} color={colors.inkSoft} />
      </Pressable>
      {isOpen ? (
        <View style={styles.items}>
          {s.items.map((it, j) => {
            const k = `${index}.${j}`;
            const itOpen = open.has(k);
            return (
              <View key={it.q} style={[styles.item, j > 0 && styles.itemLine]}>
                <Pressable onPress={() => toggle(k)} accessibilityRole="button" accessibilityState={{ expanded: itOpen }}
                           style={({ pressed }) => [styles.q, pressed && { opacity: 0.7 }]}>
                  <Ionicons name={itOpen ? 'remove-circle-outline' : 'add-circle-outline'} size={18}
                            color={itOpen ? colors.ink : colors.inkSoft} />
                  <Txt style={styles.qText}>{it.q}</Txt>
                </Pressable>
                {itOpen ? (
                  <View style={styles.answer}>
                    {it.a.map((p) => <Txt key={p} style={styles.p}>{p}</Txt>)}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  all: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-end', backgroundColor: colors.paper,
         borderRadius: 999, paddingHorizontal: space.m, paddingVertical: 6, ...cardShadow },
  allText: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.ink },
  card: { backgroundColor: colors.paper, borderRadius: 20, overflow: 'hidden', ...cardShadow },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m, padding: space.l },
  icon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.jersey, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.6, color: colors.ink },
  items: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line, paddingHorizontal: space.l },
  item: { paddingVertical: space.s },
  itemLine: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
  q: { flexDirection: 'row', alignItems: 'center', gap: space.s, paddingVertical: 6 },
  qText: { flex: 1, fontFamily: fonts.bodyBold, fontSize: type.body, color: colors.ink },
  answer: { gap: space.s, paddingLeft: 26, paddingBottom: space.s },
  p: { color: colors.inkSoft, lineHeight: 22 },
}));
