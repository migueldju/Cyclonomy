import Ionicons from '@expo/vector-icons/Ionicons';
import { type PointerEvent as ReactPointerEvent, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { colors, space, themed } from '../theme';
import { Button } from './Button';
import { Sheet } from './Modal';
import type { PhotoCropProps } from './PhotoCrop';
import { Txt } from './Txt';

const BOX = 280;            // lado del visor, en píxeles de pantalla
const OUT = 512;            // lado de la foto que se guarda
const MAX_ZOOM = 5;

/** Posición de la foto en el visor: zoom sobre el tamaño que lo llena justo, y desplazamiento de su centro */
interface Pos { zoom: number; x: number; y: number }

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/** Recorte de la foto de perfil en la web: se arrastra para colocarla y se acerca con la barra, la rueda o dos dedos */
export function PhotoCrop({ uri, onCancel, onError, onDone }: PhotoCropProps) {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [pos, setPos] = useState<Pos>({ zoom: 1, x: 0, y: 0 });
  const [busy, setBusy] = useState(false);
  const img = useRef<HTMLImageElement | null>(null);
  const [box, setBox] = useState<HTMLDivElement | null>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => {
    setSize(null);
    setBusy(false);
    setPos({ zoom: 1, x: 0, y: 0 });
    fingers.current.clear();
  }, [uri]);

  // la foto siempre llena el visor: no se puede arrastrar más allá de su borde
  const cover = size ? BOX / Math.min(size.w, size.h) : 1;
  function fit(p: Pos): Pos {
    const zoom = clamp(p.zoom, 1, MAX_ZOOM);
    const mx = size ? Math.max(0, (size.w * cover * zoom - BOX) / 2) : 0;
    const my = size ? Math.max(0, (size.h * cover * zoom - BOX) / 2) : 0;
    return { zoom, x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
  }
  /** Acerca o aleja dejando quieto el punto (cx, cy), medido desde el centro del visor */
  function zoomBy(factor: number, cx = 0, cy = 0) {
    setPos((p) => {
      const zoom = clamp(p.zoom * factor, 1, MAX_ZOOM);
      const k = zoom / p.zoom;
      return fit({ zoom, x: cx - (cx - p.x) * k, y: cy - (cy - p.y) * k });
    });
  }

  // React registra la rueda como pasiva y no dejaría parar el desplazamiento de la página
  const zoomRef = useRef(zoomBy);
  zoomRef.current = zoomBy;
  useEffect(() => {
    if (!box) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = box.getBoundingClientRect();
      zoomRef.current(Math.exp(-clamp(e.deltaY, -100, 100) * 0.002), e.clientX - r.left - BOX / 2, e.clientY - r.top - BOX / 2);
    };
    box.addEventListener('wheel', onWheel, { passive: false });
    return () => box.removeEventListener('wheel', onWheel);
  }, [box]);

  function onDown(e: ReactPointerEvent<HTMLDivElement>) {
    if (busy) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
  function onMove(e: ReactPointerEvent<HTMLDivElement>) {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    // con dos dedos, cada uno mueve la mitad: el punto medio arrastra y la separación hace el zoom
    const share = other ? 2 : 1;
    setPos((p) => fit({ ...p, x: p.x + (now.x - old.x) / share, y: p.y + (now.y - old.y) / share }));
    if (other) {
      const r = e.currentTarget.getBoundingClientRect();
      const before = Math.hypot(old.x - other.x, old.y - other.y);
      const after = Math.hypot(now.x - other.x, now.y - other.y);
      if (before > 0) zoomBy(after / before, (now.x + other.x) / 2 - r.left - BOX / 2, (now.y + other.y) / 2 - r.top - BOX / 2);
    }
  }
  const onUp = (e: ReactPointerEvent<HTMLDivElement>) => { fingers.current.delete(e.pointerId); };

  async function save() {
    if (!img.current || !size) return;
    setBusy(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = OUT;
      const g = canvas.getContext('2d')!;
      g.fillStyle = '#fff';                          // fondo de las fotos con transparencia
      g.fillRect(0, 0, OUT, OUT);
      g.imageSmoothingQuality = 'high';
      const k = OUT / BOX;
      const w = size.w * cover * pos.zoom * k, h = size.h * cover * pos.zoom * k;
      g.drawImage(img.current, OUT / 2 + pos.x * k - w / 2, OUT / 2 + pos.y * k - h / 2, w, h);
      await onDone(canvas.toDataURL('image/jpeg', 0.85).split(',')[1]);
    } finally {
      setBusy(false);
    }
  }

  const w = size ? size.w * cover * pos.zoom : 0, h = size ? size.h * cover * pos.zoom : 0;
  return (
    <Sheet visible={!!uri} onClose={busy ? () => {} : onCancel} title={t('profile.changePhoto')}>
      <Txt variant="small" style={{ marginBottom: space.m }}>{t('profile.cropHint')}</Txt>
      <div ref={setBox} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
           style={{ position: 'relative', width: BOX, height: BOX, margin: '0 auto', overflow: 'hidden', borderRadius: 16,
                    background: colors.road, cursor: 'move', touchAction: 'none', userSelect: 'none' }}>
        {uri ? (
          <img ref={img} src={uri} alt="" draggable={false} onError={onError}
               onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
               style={{ position: 'absolute', maxWidth: 'none', width: w, height: h, visibility: size ? 'visible' : 'hidden',
                        left: BOX / 2 + pos.x - w / 2, top: BOX / 2 + pos.y - h / 2 }} />
        ) : null}
        {/* lo que queda fuera del círculo no se ve en la app */}
        <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid #fff',
                      boxShadow: `0 0 0 ${BOX}px rgba(30,39,44,0.55)`, pointerEvents: 'none' }} />
      </div>
      <View style={styles.zoom}>
        <Pressable onPress={() => zoomBy(1 / 1.25)} accessibilityRole="button" accessibilityLabel={t('profile.zoomOut')} hitSlop={8}>
          <Ionicons name="remove-circle-outline" size={26} color={colors.ink} />
        </Pressable>
        <input type="range" min={0} max={1} step={0.01} aria-label={t('profile.zoom')}
               value={Math.log(pos.zoom) / Math.log(MAX_ZOOM)}
               onChange={(e) => zoomBy(MAX_ZOOM ** Number(e.target.value) / pos.zoom)}
               style={{ flex: 1, minWidth: 0, accentColor: colors.ink, cursor: 'pointer' }} />
        <Pressable onPress={() => zoomBy(1.25)} accessibilityRole="button" accessibilityLabel={t('profile.zoomIn')} hitSlop={8}>
          <Ionicons name="add-circle-outline" size={26} color={colors.ink} />
        </Pressable>
      </View>
      <Button label={t('common.save')} onPress={save} busy={busy} disabled={!size} />
      <Button label={t('common.cancel')} kind="quiet" onPress={onCancel} disabled={busy} style={{ marginTop: space.s }} />
    </Sheet>
  );
}

const styles = themed(() => StyleSheet.create({
  zoom: { flexDirection: 'row', alignItems: 'center', gap: space.m, width: BOX, alignSelf: 'center', marginVertical: space.l },
}));
