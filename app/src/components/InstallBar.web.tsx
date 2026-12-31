import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { useWide } from '../lib/layout';
import { colors, space, themed } from '../theme';
import { Button } from './Button';
import { Txt } from './Txt';

// Chrome (Android) avisa con este evento cuando la web se puede instalar; hay que guardarlo para abrir su diálogo después
interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const KEY = 'cyclonomy:install-hidden';
const HIDE_DAYS = 14;          // si se cierra, no se vuelve a sugerir en este tiempo
const NEVER = 9e15;            // ya guardada: no se sugiere más

// en el teléfono se guarda hasta cuándo no hay que sugerirlo
const hidden = () => { try { return Date.now() < Number(localStorage.getItem(KEY) ?? 0); } catch { return false; } };
const remember = (until: number) => { try { localStorage.setItem(KEY, String(until)); } catch { /* sin almacenamiento, vuelve a salir */ } };

let pending: InstallEvent | null = null;
let notify: (() => void) | null = null;

function set(e: InstallEvent | null) {
  pending = e;
  notify?.();
}

// se escucha desde que carga el código: el aviso puede llegar antes de que se pinte la app
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); set(e as InstallEvent); });
  window.addEventListener('appinstalled', () => { remember(NEVER); set(null); });
}

/** Abierta ya como app, desde su icono */
const installed = () => window.matchMedia('(display-mode: standalone)').matches
  || !!(navigator as { standalone?: boolean }).standalone;

/** Dónde se puede explicar cómo guardarla a mano (en el iPhone no hay otra forma; en Android, si no llega el aviso) */
function phone(): 'ios' | 'android' | null {
  const ua = navigator.userAgent;
  // los navegadores de dentro de Instagram, TikTok, Facebook… no pueden guardarla
  if (/Instagram|FBAN|FBAV|TikTok|musical_ly|Bytedance|; wv\)/i.test(ua)) return null;
  if (/iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(ua) ? 'android' : null;
}

/** Barra fina arriba, en el navegador del móvil: sugiere guardar la web como app en la pantalla de inicio */
export function InstallBar() {
  const wide = useWide();
  const [event, setEvent] = useState(pending);
  const [closed, setClosed] = useState(() => hidden() || installed());
  const [how, setHow] = useState<'ios' | 'android' | null>(() => (phone() === 'ios' ? 'ios' : null));
  // si abre instalada, el navegador del mismo móvil ya no lo sugiere más
  useEffect(() => { if (installed()) remember(NEVER); }, []);
  // en Android se da un momento a que llegue el aviso del navegador
  useEffect(() => {
    if (phone() !== 'android') return;
    const id = setTimeout(() => setHow('android'), 6000);
    return () => clearTimeout(id);
  }, []);
  useEffect(() => {
    notify = () => { setEvent(pending); if (hidden()) setClosed(true); };
    notify();
    return () => { notify = null; };
  }, []);

  if (closed || wide || (!event && !how)) return null;

  const hide = (until = Date.now() + HIDE_DAYS * 86_400_000) => {
    remember(until);
    setClosed(true);
    set(null);
  };
  const install = async () => {
    if (!event) return;
    await event.prompt();
    // el evento solo sirve una vez, se acepte o no
    hide((await event.userChoice).outcome === 'accepted' ? NEVER : undefined);
  };

  return (
    <View style={styles.bar}>
      <Image source={{ uri: '/icon-192.png' }} style={styles.icon} accessibilityIgnoresInvertColors />
      <Txt variant="small" numberOfLines={3} style={styles.text}>{t(event ? 'install.text' : how === 'ios' ? 'install.ios' : 'install.android')}</Txt>
      {event ? <Button small label={t('install.button')} onPress={install} />
        : <Ionicons name={how === 'ios' ? 'share-outline' : 'ellipsis-vertical'} size={22} color={colors.jersey} />}
      <Button small kind="ghost" icon="close" label={t('common.close')} onPress={() => hide()} style={styles.close} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: space.s, minHeight: 48,
    paddingVertical: 6, paddingLeft: space.m, paddingRight: space.xs, backgroundColor: colors.asphalt,
  },
  icon: { width: 30, height: 30, borderRadius: 8 },
  text: { flex: 1, color: colors.onDark },
  close: { width: 34, borderColor: 'transparent' },
}));
