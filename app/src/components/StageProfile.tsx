import { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import Svg, { Line, Path, Text as SvgText } from 'react-native-svg';
import { useLoader } from '../hooks/useLoader';
import { t } from '../i18n';
import { api } from '../lib/api';
import { parseGpx, type Profile } from '../lib/gpx';
import { colors, fonts, space, themed } from '../theme';
import { Button } from './Button';
import { showToast } from './Toast';
import { Txt } from './Txt';

const WEB = Platform.OS === 'web';

/**
 * Perfil de una etapa, si lo tiene. A los administradores, en la web, también los botones para cargar el GPX de la
 * etapa (o cambiarlo) y quitarlo; sin perfil y sin ser administrador no se pinta nada.
 */
export function StageProfile({ stageId, isAdmin, onChange }: { stageId: number; isAdmin: boolean; onChange?: () => void }) {
  const profile = useLoader(() => api.stageProfile(stageId), [stageId]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p = profile.data;
  if (!p && !isAdmin) return null;

  function pick() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.gpx,application/gpx+xml,application/xml,text/xml';
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      setBusy(true);
      setError(null);
      try {
        const parsed = parseGpx(await file.text());
        await api.adminSaveStageProfile(stageId, parsed);
        showToast(t('stage.profileSaved'));
        profile.reload();
        onChange?.();
      } catch (e) {
        const msg = (e as Error).message;
        setError(msg.startsWith('gpx.') ? t('stage.gpxError') : msg);
      } finally {
        setBusy(false);
      }
    };
    input.click();
  }

  async function remove() {
    setBusy(true);
    try {
      await api.adminDeleteStageProfile(stageId);
      profile.reload();
      onChange?.();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      {p ? <ProfileChart profile={p} /> : null}
      {isAdmin ? (
        <View style={styles.admin}>
          {error ? <Txt variant="small" style={{ color: colors.red, flexBasis: '100%' }}>{error}</Txt> : null}
          {WEB ? (
            <Button small kind="secondary" leftIcon="cloud-upload-outline" busy={busy}
                    label={p ? t('stage.replaceGpx') : t('stage.uploadGpx')} onPress={pick} />
          ) : !p ? <Txt variant="small">{t('stage.gpxOnWeb')}</Txt> : null}
          {p ? <Button small kind="quiet" leftIcon="trash-outline" label={t('stage.removeProfile')} onPress={remove} /> : null}
        </View>
      ) : null}
    </View>
  );
}

// misma proporción que los perfiles de referencia: en 1400 px de ancho, 0,235 px por metro y 70 px de base
const PX_PER_M_1400 = 0.235;
const BASE_1400 = 70;

/** El perfil a escala fija (las etapas se comparan entre sí), con los ejes de altitud y de kilómetros */
export function ProfileChart({ profile }: { profile: Profile }) {
  const [w, setW] = useState(0);
  const { elev, step_m, total_km } = profile;
  const L = 40, R = 8, T = 12, B = 22;
  const pw = Math.max(1, w - L - R);
  // en pantallas estrechas, la escala de una de 640 px, para que el perfil se lea
  const ref = Math.max(pw, 640);
  const k = (PX_PER_M_1400 * ref) / 1400;          // píxeles por metro
  const base = (BASE_1400 * ref) / 1400;
  const lo = Math.min(...elev);
  const hi = Math.max(...elev);
  const h = Math.round(Math.max(ref * 0.3, T + (hi - lo) * k + base + B + 12));
  const floor = h - B;                              // línea de los kilómetros
  const bot = lo - base / k;                        // altitud que cae sobre esa línea
  const y = (m: number) => floor - (m - bot) * k;
  const x = (km: number) => L + (km / total_km) * pw;
  const kmAt = (i: number) => Math.min(total_km, (i * step_m) / 1000);

  const top = bot + (floor - T) / k;
  const yStep = [200, 500, 1000].find((s) => s * k >= 18) ?? 1000;   // marcas de altitud separadas al menos 18 px
  const yTicks: number[] = [];
  for (let m = Math.max(0, Math.ceil(bot / yStep) * yStep); m <= top; m += yStep) yTicks.push(m);
  const xStep = [5, 10, 20, 25, 50].find((s) => (s / total_km) * pw >= 44) ?? 50;
  const xTicks: number[] = [];
  // sin los que chocarían con la distancia total, a la derecha
  for (let km = 0; x(km) <= w - R - 62; km += xStep) xTicks.push(km);

  let d = `M${x(0).toFixed(1)},${floor}`;
  elev.forEach((m, i) => { d += `L${x(kmAt(i)).toFixed(1)},${y(m).toFixed(1)}`; });
  d += `L${x(total_km).toFixed(1)},${floor}Z`;

  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)}>
      {w > 0 ? (
        <Svg width={w} height={h}>
          {yTicks.map((m) => (
            <Line key={`g${m}`} x1={L} x2={w - R} y1={y(m)} y2={y(m)} stroke={colors.line} strokeWidth={1} />
          ))}
          <Path d={d} fill={colors.ink} />
          <Line x1={L} x2={w - R} y1={floor} y2={floor} stroke={colors.ink} strokeWidth={1.2} />
          <Line x1={L} x2={L} y1={T} y2={floor} stroke={colors.ink} strokeWidth={1.2} />
          {yTicks.map((m) => (
            <SvgText key={`y${m}`} x={L - 5} y={y(m) + 3.5} fontSize={10} fontFamily={fonts.body} fill={colors.inkSoft} textAnchor="end">{m}</SvgText>
          ))}
          {xTicks.map((km) => (
            <SvgText key={`x${km}`} x={x(km)} y={floor + 14} fontSize={10} fontFamily={fonts.body} fill={colors.inkSoft} textAnchor="middle">{km}</SvgText>
          ))}
          <SvgText x={w - R} y={floor + 14} fontSize={10} fontFamily={fonts.bodyBold} fill={colors.ink} textAnchor="end">
            {`${total_km.toFixed(1)} km`}
          </SvgText>
        </Svg>
      ) : <View style={{ height: 120 }} />}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { backgroundColor: colors.paper, borderRadius: 14, padding: space.m, gap: space.s },
  admin: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: space.s },
}));
