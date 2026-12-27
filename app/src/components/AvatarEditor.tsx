import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { t } from '../i18n';
import type { Key } from '../i18n/types';
import { BACKGROUNDS, HAIRS, JERSEY_COLORS, LENSES, optionsOf, randomLook, SKINS, type Look, type Part } from '../lib/avatarLook';
import { useWide } from '../lib/layout';
import { colors, fonts, space, themed } from '../theme';
import { Button } from './Button';
import { Segmented } from './Inputs';
import { Sheet } from './Modal';
import { Txt } from './Txt';
import { CyclistAvatar, UserAvatar } from './UserAvatar';

type Tab = 'jersey' | 'face' | 'extras';
// colores de cada parte; las que no están se eligen viendo el ciclista en pequeño
const SWATCHES: Partial<Record<Part, (string | null)[]>> = {
  color: JERSEY_COLORS, second: JERSEY_COLORS, helmet: JERSEY_COLORS, skin: SKINS, hairColor: HAIRS, glasses: LENSES, background: BACKGROUNDS,
};
const ROWS: Record<Tab, [Part, Key][]> = {
  jersey: [['color', 'avatar.color'], ['second', 'avatar.second'], ['pattern', 'avatar.pattern']],
  face: [['skin', 'avatar.skin'], ['hair', 'avatar.hair'], ['hairColor', 'avatar.hairColor'], ['beard', 'avatar.beard']],
  extras: [['helmet', 'avatar.helmet'], ['glasses', 'avatar.glasses'], ['background', 'avatar.background']],
};

const TABS_HEIGHT = 54;                            // las pestañas del avatar, con su margen
const ROWS_HEIGHT = 398;                              // alto de la pestaña con más opciones

/** Foto de perfil: subir una foto o personalizar el ciclista genérico */
export function AvatarEditor({ visible, initial, photo, onCancel, onSave, onPickPhoto }: {
  visible: boolean; initial: Look;
  photo: string | null;                            // la foto que tiene ahora, si tiene
  onCancel: () => void; onSave: (look: Look) => Promise<void>; onPickPhoto: () => void;
}) {
  const [look, setLook] = useState(initial);
  const [mode, setMode] = useState<'photo' | 'avatar'>('avatar');
  const [tab, setTab] = useState<Tab>('jersey');
  const [busy, setBusy] = useState(false);
  const { height } = useWindowDimensions();
  const wide = useWide();
  // al abrir se parte siempre de lo guardado, en la pestaña de lo que tiene puesto
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (visible) { setLook(initial); setTab('jersey'); setMode(photo ? 'photo' : 'avatar'); } }, [visible]);

  async function save() {
    setBusy(true);
    try { await onSave(look); } finally { setBusy(false); }
  }

  // si no cabe todo, se desplazan las opciones: la vista previa y los botones quedan siempre a la vista.
  // En la web ancha la ventana ocupa como mucho el 90 % del alto (ver Sheet)
  const room = (wide ? (height - 2 * space.xl) * 0.9 : height) - (photo ? 520 : 480);
  const rowsHeight = Math.max(130, Math.min(ROWS_HEIGHT, room));
  return (
    <Sheet visible={visible} onClose={busy ? () => {} : onCancel} title={t('profile.changePhoto')}>
      <View style={styles.modes} accessibilityRole="tablist">
        {(['photo', 'avatar'] as const).map((m) => (
          <Pressable key={m} onPress={() => setMode(m)} accessibilityRole="tab" accessibilityState={{ selected: mode === m }}
                     aria-selected={mode === m} style={[styles.mode, mode === m && styles.modeOn]}>
            <Ionicons name={m === 'photo' ? 'camera-outline' : 'color-palette-outline'} size={18} color={mode === m ? colors.ink : colors.inkSoft} />
            <Txt style={{ fontFamily: fonts.bodyBold, color: mode === m ? colors.ink : colors.inkSoft }}>
              {t(m === 'photo' ? 'avatar.tabPhoto' : 'avatar.tabAvatar')}
            </Txt>
          </Pressable>
        ))}
      </View>
      {/* las dos pestañas miden lo mismo: los botones no se mueven al cambiar */}
      <View style={{ height: 128 + space.l + TABS_HEIGHT + rowsHeight, marginBottom: space.l }}>
        {mode === 'photo' ? (
          <View style={styles.photo}>
            {photo ? <UserAvatar url={photo} size={180} />
              : <View style={styles.noPhoto}><Ionicons name="camera-outline" size={56} color={colors.inkSoft} /></View>}
          </View>
        ) : (
          <>
            <View style={styles.preview}>
              <CyclistAvatar look={look} size={128} />
              <Button small kind="secondary" leftIcon="shuffle" label={t('avatar.random')} onPress={() => setLook(randomLook())} />
            </View>
            <View style={{ height: TABS_HEIGHT }}>
              <Segmented label={t('avatar.customize')} hideLabel value={tab} onChange={setTab}
                         options={[{ value: 'jersey', label: t('avatar.jersey') }, { value: 'face', label: t('avatar.face') },
                                   { value: 'extras', label: t('avatar.extras') }]} />
            </View>
            <ScrollView style={{ height: rowsHeight }} contentContainerStyle={{ gap: space.m }}>
              {ROWS[tab].map(([part, key]) => (
                <View key={part} accessibilityRole="radiogroup" accessibilityLabel={t(key)}>
                  <Txt variant="small" style={{ marginBottom: space.xs }}>{t(key)}</Txt>
                  <View style={styles.options}>
                    {optionsOf(part).map((i) => {
                      const on = look[part] === i, swatch = SWATCHES[part];
                      return (
                        <Pressable key={i} onPress={() => setLook((l) => ({ ...l, [part]: i }))} accessibilityRole="radio"
                                   accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={`${t(key)} ${i + 1}`}
                                   style={[styles.option, on && styles.on]}>
                          {!swatch ? <CyclistAvatar look={{ ...look, [part]: i }} size={38} />
                            : <View style={[styles.swatch, swatch[i] ? { backgroundColor: swatch[i]! } : null]}>
                                {swatch[i] ? null : <View style={styles.none} />}
                              </View>}
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              ))}
            </ScrollView>
          </>
        )}
      </View>
      {/* en la pestaña de la foto se deja su hueco */}
      {photo ? (
        <Txt variant="small" aria-hidden={mode === 'photo'} style={{ marginBottom: space.m, opacity: mode === 'photo' ? 0 : 1 }}>{t('avatar.replaces')}</Txt>
      ) : null}
      {mode === 'photo' ? <Button label={t('avatar.choosePhoto')} onPress={onPickPhoto} />
        : <Button label={t('common.save')} onPress={save} busy={busy} />}
      <Button label={t('common.cancel')} kind="quiet" onPress={onCancel} disabled={busy} style={{ marginTop: space.s }} />
    </Sheet>
  );
}

const styles = themed(() => StyleSheet.create({
  modes: { flexDirection: 'row', borderBottomWidth: 1, borderColor: colors.line, marginBottom: space.l },
  mode: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.s, paddingVertical: space.m, marginBottom: -1,
    borderBottomWidth: 3, borderColor: 'transparent',
  },
  modeOn: { borderColor: colors.jersey },
  photo: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  noPhoto: {
    width: 180, height: 180, borderRadius: 90, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.line, backgroundColor: colors.road,
    alignItems: 'center', justifyContent: 'center',
  },
  preview: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.l, marginBottom: space.l },
  options: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  option: { padding: 2, borderRadius: 26, borderWidth: 2, borderColor: 'transparent' },
  on: { borderColor: colors.focus },
  swatch: {
    width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(128,140,146,0.45)', overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  none: { width: 34, height: 2, backgroundColor: colors.red, transform: [{ rotate: '-45deg' }] },
}));
