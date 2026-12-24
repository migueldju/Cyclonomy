import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import Svg, { Ellipse, G, Path } from 'react-native-svg';
import { themed } from '../theme';

/** Foto de perfil de un jugador. Si no ha puesto ninguna, un ciclista genérico con maillot gris o negro. */
export function UserAvatar({ url, name, size, style, label }: {
  url?: string | null;
  name?: string | null;             // nombre del equipo: decide el color del maillot, siempre el mismo
  size: number; style?: StyleProp<ImageStyle>; label?: string;
}) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  if (url) return <Image source={{ uri: url }} style={[circle, style]} accessibilityLabel={label} />;
  return (
    <View style={[styles.base, circle, style as object]} accessible={!!label} accessibilityLabel={label}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100"><GenericCyclist kit={KITS[pick(name ?? '')]} /></Svg>
    </View>
  );
}

type Kit = { main: string; side: string; trim: string; helmet: string; vent: string };
const KITS: Kit[] = [
  { main: '#8D979C', side: '#79848A', trim: '#E9EDEE', helmet: '#F4F6F6', vent: '#A9B2B6' },      // gris, casco blanco
  { main: '#23292D', side: '#151A1D', trim: '#8D979C', helmet: '#2F373C', vent: '#0F1315' },      // negro, casco negro
];

function pick(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return (h >>> 7) % KITS.length;
}

const SKIN = '#DDAE88';
const SHADE = '#C48F68';

/** Con casco y gafas, para que no se parezca a nadie. Sin degradados, como los ciclistas del juego. */
function GenericCyclist({ kit }: { kit: Kit }) {
  return (
    <>
      {/* maillot: cuerpo, mangas, cremallera y cuello */}
      <Path d="M4 100 C5 84 13 75 27 70 L41 64 Q50 71 59 64 L73 70 C87 75 95 84 96 100 Z" fill={kit.main} />
      <Path d="M4 100 C5 84 13 75 25 71 C22 80 21 90 22 100 Z" fill={kit.side} />
      <Path d="M96 100 C95 84 87 75 75 71 C78 80 79 90 78 100 Z" fill={kit.side} />
      <Path d="M22.4 88 L77.6 88 L77.8 93 L22.2 93 Z" fill={kit.trim} opacity={0.85} />
      <Path d="M50 70 L50 100" stroke={kit.side} strokeWidth={1.4} />
      {/* cuello */}
      <Path d="M42 48 L58 48 L60 64.5 Q50 73 40 64.5 Z" fill={SKIN} />
      <Path d="M42 52 Q50 62 58 52 L58.8 58 Q50 66 41.2 58 Z" fill={SHADE} opacity={0.75} />
      <Path d="M39.4 63.4 Q50 73 60.6 63.4 L61.8 66.4 Q50 77 38.2 66.4 Z" fill={kit.trim} />
      <G>
        {/* orejas y cara */}
        <Ellipse cx={33.2} cy={37.5} rx={2.8} ry={4.6} fill={SKIN} />
        <Ellipse cx={66.8} cy={37.5} rx={2.8} ry={4.6} fill={SKIN} />
        <Path d="M33.5 28 L66.5 28 L66.5 38 C66.5 49.5 58.5 57.5 50 57.5 C41.5 57.5 33.5 49.5 33.5 38 Z" fill={SKIN} />
        <Path d="M33.5 38 C33.5 49.5 41.5 57.5 47 57.3 C40.5 53 36.8 46 36.4 37 Z" fill={SHADE} opacity={0.5} />
        <Path d="M66.5 38 C66.5 49.5 58.5 57.5 53 57.3 C59.5 53 63.2 46 63.6 37 Z" fill={SHADE} opacity={0.5} />
        {/* correas del casco */}
        <Path d="M34.6 31 C34.8 42 40 54 50 58.4 C60 54 65.2 42 65.4 31" fill="none" stroke="#2B3135" strokeWidth={1.3} />
        {/* nariz y boca */}
        <Path d="M47.8 44.2 Q50 45.8 52.2 44.2" fill="none" stroke={SHADE} strokeWidth={1.4} strokeLinecap="round" />
        <Path d="M45.4 49.4 Q50 52.4 54.6 49.4" fill="none" stroke="#9C5F50" strokeWidth={1.5} strokeLinecap="round" />
        {/* gafas */}
        <Path d="M34 31.4 C42 29.8 58 29.8 66 31.4 C66.6 38.6 63 42.2 57.6 42 C53.6 41.8 52.4 38.4 50 38.4 C47.6 38.4 46.4 41.8 42.4 42 C37 42.2 33.4 38.6 34 31.4 Z"
              fill="#1B2125" />
        <Path d="M37 33.4 C40 32.6 43.4 32.4 46.4 32.4 L41.4 39.6 C38.6 39.2 36.8 37 37 33.4 Z" fill="#FFFFFF" opacity={0.22} />
        {/* casco: cáscara, borde y ventilaciones */}
        <Path d="M31 31 C28.6 14.5 37.5 5 50 5 C62.5 5 71.4 14.5 69 31 C63.5 27.6 56.8 26.4 50 26.4 C43.2 26.4 36.5 27.6 31 31 Z" fill={kit.helmet} />
        <Path d="M31 31 C36.5 27.6 43.2 26.4 50 26.4 C56.8 26.4 63.5 27.6 69 31 L69.1 28.6 C63.5 25.2 56.8 24 50 24 C43.2 24 36.5 25.2 30.9 28.6 Z" fill={kit.vent} opacity={0.7} />
        <Path d="M47.8 9 L52.2 9 L53 21 L47 21 Z M41.6 10.6 L44.6 9.6 L43.6 21.4 L39.4 22.2 Z M58.4 10.6 L55.4 9.6 L56.4 21.4 L60.6 22.2 Z M36.4 14.6 L38.6 12.6 L36.2 23 L33.4 24.2 Z M63.6 14.6 L61.4 12.6 L63.8 23 L66.6 24.2 Z"
              fill={kit.vent} />
      </G>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  base: { overflow: 'hidden', backgroundColor: '#DCE3DF' },
}));
