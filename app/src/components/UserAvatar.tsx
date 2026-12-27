import { Image, StyleSheet, View, type ImageStyle, type StyleProp } from 'react-native';
import Svg, { Circle, Ellipse, G, Path } from 'react-native-svg';
import { BACKGROUNDS, BEARDS, decodeLook, defaultLook, HAIRS, HAIRSTYLES, JERSEY_COLORS, LENSES, PATTERNS, SKINS, type Look } from '../lib/avatarLook';
import { themed } from '../theme';

/** Foto de perfil de un jugador. Si no ha puesto ninguna, un ciclista genérico: el que ha elegido o uno gris o negro. */
export function UserAvatar({ url, name, size, style, label }: {
  url?: string | null;
  name?: string | null;             // nombre del equipo: decide el maillot si no ha elegido nada, siempre el mismo
  size: number; style?: StyleProp<ImageStyle>; label?: string;
}) {
  const circle = { width: size, height: size, borderRadius: size / 2 };
  const look = decodeLook(url);
  if (url && !look) return <Image source={{ uri: url }} style={[circle, style]} accessibilityLabel={label} />;
  return <CyclistAvatar look={look ?? defaultLook(name ?? '')} size={size} style={style} label={label} />;
}

export function CyclistAvatar({ look, size, style, label }: { look: Look; size: number; style?: StyleProp<ImageStyle>; label?: string }) {
  return (
    <View style={[styles.base, { width: size, height: size, borderRadius: size / 2, backgroundColor: BACKGROUNDS[look.background] }, style as object]}
          accessible={!!label} accessibilityLabel={label}>
      <Svg width="100%" height="100%" viewBox="0 0 100 100"><GenericCyclist look={look} /></Svg>
    </View>
  );
}

/** El mismo color, más oscuro */
function shade(hex: string, k: number) {
  const n = parseInt(hex.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k).toString(16).padStart(2, '0')).join('')}`;
}

// dibujo del maillot en el segundo color. Cada trazo cabe en el cuerpo: no hace falta recortar
// (los ids de los recortes chocarían en la web con muchos avatares en pantalla)
const DESIGN: Partial<Record<(typeof PATTERNS)[number], string>> = {
  band: 'M22.4 86 L77.6 86 L77.8 93 L22.2 93 Z',
  hoops: 'M23.8 75 L76.2 75 L77 79.5 L23 79.5 Z M22.5 84 L77.5 84 L77.8 88.5 L22.2 88.5 Z M22 93 L78 93 L78 97.5 L22 97.5 Z',
  stripes: 'M27.5 70 L32 68 L32 100 L27.5 100 Z M36.5 66.2 L41 64.2 L41 100 L36.5 100 Z M59 64.2 L63.5 66.2 L63.5 100 L59 100 Z M68 68 L72.5 70 L72.5 100 L68 100 Z',
  halves: 'M50 68 L59 64 L73 70 L75 71 C78 80 79 90 78 100 L50 100 Z',
  sash: 'M25 71 L36 66.3 L78 95 L78 100 L66 100 L23 77 Z',
  chevron: 'M23.4 77 L50 89 L76.6 77 L77.4 85 L50 97 L22.6 85 Z',
  sleeves: 'M4 100 C5 84 13 75 25 71 C22 80 21 90 22 100 Z M96 100 C95 84 87 75 75 71 C78 80 79 90 78 100 Z',
};
const DOTS = [[29, 75], [41, 75], [59, 75], [71, 75], [35, 84], [65, 84], [28, 92], [42, 92], [58, 92], [72, 92]];

type Hairstyle = (typeof HAIRSTYLES)[number];
const BOB = 'M32.2 27 C28 36 27.6 46 29.8 54.4 Q35.6 58 41 55.6 L59 55.6 Q64.4 58 70.2 54.4 C72.4 46 72 36 67.8 27 Z';
// melenas de una pieza
const LONG_HAIR: Partial<Record<Hairstyle, string>> = {
  long: 'M32.6 27 C29.4 38 30.6 50 27.6 63 C30.4 69.6 36.6 71.6 41 69.6 L59 69.6 C63.4 71.6 69.6 69.6 72.4 63 C69.4 50 70.6 38 67.4 27 Z',
  bob: BOB,
  fringe: BOB,
  wavy: 'M32.4 27 C26.6 31 31 36.4 27.4 41.4 C23.6 46.6 29.6 50.6 25.8 56 C22.4 61.4 28 65.6 25.4 71.4 C30 76 37 74.6 41 70 L59 70 C63 74.6 70 76 74.6 71.4 C72 65.6 77.6 61.4 74.2 56 C70.4 50.6 76.4 46.6 72.6 41.4 C69 36.4 73.4 31 67.6 27 Z',
  mullet: 'M37 42 C33.4 51 34 59 30.4 67.4 L34.6 67 L36 71.6 L40 69.4 L43 73 L46.4 70 L53.6 70 L57 73 L60 69.4 L64 71.6 L65.4 67 L69.6 67.4 C66 59 66.6 51 63 42 Z',
};
// a un lado de la cabeza; el otro es igual, reflejado
const CURLS = [[32, 29.5, 4.6], [27.8, 33.6, 5.2], [25.8, 40.4, 5.6], [27.4, 47.4, 5.4], [32, 52, 4.8], [31.6, 41, 5.6]];
const DREADS = [[34.6, 70], [31.4, 66], [28.2, 60]];

/** Pelo que asoma a los lados y por detrás. Va delante del maillot y detrás de la cabeza. */
function HairBehind({ style, hair, tie }: { style: Hairstyle; hair: string; tie: string }) {
  if (LONG_HAIR[style]) return <Path d={LONG_HAIR[style]} fill={hair} />;
  if (style === 'ponytail') {
    // coleta echada sobre un hombro
    return (
      <>
        <Path d="M62 46 C69.6 45.4 75 51.6 74.4 60 C74 68 76.4 75 71.6 84.4 C68 79.6 65.8 73 66.4 65 C66.8 58 65.6 54 60 52 Z" fill={hair} />
        <Path d="M66.6 47.4 L71.6 50.6 L68.8 55 L64.4 52.2 Z" fill={tie} />
      </>
    );
  }
  const side = style === 'curly' ? CURLS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={hair} />)
    : style === 'dreads' ? DREADS.map(([x, y]) => <Path key={x} d={`M${x + 1} 30 C${x - 1} 42 ${x + 1.4} 54 ${x - 0.6} ${y}`} fill="none" stroke={hair} strokeWidth={3} strokeLinecap="round" />)
    : style === 'braids' ? (
      <>
        <Path d="M34 28 C30.6 36 30 42 30.4 48 L37 50 L38 28 Z" fill={hair} />
        {[49, 55, 61, 67, 73, 79].map((y, i) => (
          <Ellipse key={y} cx={30.6 + (i % 2 ? 0.9 : -0.9)} cy={y} rx={3.7} ry={3.9} fill={hair} stroke="rgba(0,0,0,0.22)" strokeWidth={0.6} />
        ))}
        <Path d="M28 82 L33.2 82 L33.2 84.6 L28 84.6 Z" fill={tie} />
        <Path d="M28.4 84.6 L32.8 84.6 L33.6 89 L30.6 90.4 L27.6 89 Z" fill={hair} />
      </>
    ) : null;
  return side ? <><G>{side}</G><G transform="translate(100 0) scale(-1 1)">{side}</G></> : null;
}

/** Sin degradados, como los ciclistas del juego. */
function GenericCyclist({ look }: { look: Look }) {
  const main = JERSEY_COLORS[look.color], second = JERSEY_COLORS[look.second], helmet = JERSEY_COLORS[look.helmet];
  const skin = SKINS[look.skin], dark = shade(skin, 0.84), hair = HAIRS[look.hairColor], lens = LENSES[look.glasses];
  const pattern = PATTERNS[look.pattern], beard = BEARDS[look.beard], hairstyle = HAIRSTYLES[look.hair];
  const side = shade(main, 0.84), vent = shade(helmet, 0.7);
  return (
    <>
      {/* maillot: cuerpo, mangas, cremallera y cuello */}
      <Path d="M4 100 C5 84 13 75 27 70 L41 64 Q50 71 59 64 L73 70 C87 75 95 84 96 100 Z" fill={main} />
      <Path d="M4 100 C5 84 13 75 25 71 C22 80 21 90 22 100 Z" fill={side} />
      <Path d="M96 100 C95 84 87 75 75 71 C78 80 79 90 78 100 Z" fill={side} />
      {pattern === 'dots' ? DOTS.map(([x, y]) => <Circle key={`${x}-${y}`} cx={x} cy={y} r={2.9} fill={second} />)
        : DESIGN[pattern] ? <Path d={DESIGN[pattern]} fill={second} /> : null}
      <Path d="M50 70 L50 100" stroke="rgba(0,0,0,0.28)" strokeWidth={1.2} />
      {/* pelo que cae: por detrás de la cabeza y del cuello */}
      <HairBehind style={hairstyle} hair={hair} tie={second} />
      {/* cuello */}
      <Path d="M42 48 L58 48 L60 64.5 Q50 73 40 64.5 Z" fill={skin} />
      <Path d="M42 52 Q50 62 58 52 L58.8 58 Q50 66 41.2 58 Z" fill={dark} opacity={0.75} />
      <Path d="M39.4 63.4 Q50 73 60.6 63.4 L61.8 66.4 Q50 77 38.2 66.4 Z" fill={second} />
      <G>
        {/* orejas y cara */}
        <Ellipse cx={33.2} cy={37.5} rx={2.8} ry={4.6} fill={skin} />
        <Ellipse cx={66.8} cy={37.5} rx={2.8} ry={4.6} fill={skin} />
        <Path d="M33.5 28 L66.5 28 L66.5 38 C66.5 49.5 58.5 57.5 50 57.5 C41.5 57.5 33.5 49.5 33.5 38 Z" fill={skin} />
        <Path d="M33.5 38 C33.5 49.5 41.5 57.5 47 57.3 C40.5 53 36.8 46 36.4 37 Z" fill={dark} opacity={0.5} />
        <Path d="M66.5 38 C66.5 49.5 58.5 57.5 53 57.3 C59.5 53 63.2 46 63.6 37 Z" fill={dark} opacity={0.5} />
        {/* pelo que asoma por debajo del casco */}
        {hairstyle === 'shaved' ? null : <Path d="M30.8 28 L37.6 28 C37.4 33.4 36.8 38.4 35.2 42.4 L33.6 39.6 C33.2 36 30.6 34 30.8 28 Z M69.2 28 L62.4 28 C62.6 33.4 63.2 38.4 64.8 42.4 L66.4 39.6 C66.8 36 69.4 34 69.2 28 Z" fill={hair} />}
        {/* barba */}
        {beard === 'beard' || beard === 'stubble' ? (
          <Path d="M33.6 37 C33.6 50 41.5 58.6 50 58.6 C58.5 58.6 66.4 50 66.4 37 C64.6 43.6 61.6 46.6 57 46.8 C53.4 45.6 46.6 45.6 43 46.8 C38.4 46.6 35.4 43.6 33.6 37 Z"
                fill={hair} opacity={beard === 'beard' ? 0.92 : 0.3} />
        ) : null}
        {/* correas del casco */}
        <Path d="M34.6 31 C34.8 42 40 54 50 58.4 C60 54 65.2 42 65.4 31" fill="none" stroke="#2B3135" strokeWidth={1.3} />
        {/* nariz y boca */}
        <Path d="M47.8 44.2 Q50 45.8 52.2 44.2" fill="none" stroke={dark} strokeWidth={1.4} strokeLinecap="round" />
        <Path d="M45.4 49.4 Q50 52.4 54.6 49.4" fill="none" stroke="#9C5F50" strokeWidth={1.5} strokeLinecap="round" />
        {beard === 'mustache' ? (
          <Path d="M43.6 48.6 C45.6 45.8 48.6 46 50 47 C51.4 46 54.4 45.8 56.4 48.6 C54.2 49.4 51.8 49 50 48.4 C48.2 49 45.8 49.4 43.6 48.6 Z" fill={hair} />
        ) : null}
        {/* ojos y cejas, o gafas */}
        {lens ? null : [42.6, 57.4].map((x) => (
          <G key={x}>
            <Path d={`M${x - 4.4} 32.4 Q${x} 30 ${x + 4.4} 32.4`} fill="none" stroke={hair} strokeWidth={1.7} strokeLinecap="round" />
            <Ellipse cx={x} cy={37} rx={3.7} ry={2.3} fill="#F7F4F0" />
            <Circle cx={x} cy={37} r={2} fill="#3B2A20" />
            <Circle cx={x + 0.6} cy={36.3} r={0.5} fill="#FFFFFF" />
          </G>
        ))}
        {lens ? <Path d="M34 31.4 C42 29.8 58 29.8 66 31.4 C66.6 38.6 63 42.2 57.6 42 C53.6 41.8 52.4 38.4 50 38.4 C47.6 38.4 46.4 41.8 42.4 42 C37 42.2 33.4 38.6 34 31.4 Z"
              fill={lens} stroke="#1B2125" strokeWidth={0.9} /> : null}
        {lens ? <Path d="M37 33.4 C40 32.6 43.4 32.4 46.4 32.4 L41.4 39.6 C38.6 39.2 36.8 37 37 33.4 Z" fill="#FFFFFF" opacity={0.28} /> : null}
        {/* flequillo: por encima de las gafas, para que se vea */}
        {hairstyle === 'fringe' ? (
          <Path d="M33.6 26 L66.4 26 L66 36 L62.6 32.8 L59.4 35.6 L56 32.8 L53 35.4 L50 32.8 L47 35.4 L44 32.8 L40.6 35.6 L37.4 32.8 L34 36 Z" fill={hair} />
        ) : null}
        {/* casco: cáscara, borde y ventilaciones */}
        <Path d="M31 31 C28.6 14.5 37.5 5 50 5 C62.5 5 71.4 14.5 69 31 C63.5 27.6 56.8 26.4 50 26.4 C43.2 26.4 36.5 27.6 31 31 Z" fill={helmet} />
        <Path d="M31 31 C36.5 27.6 43.2 26.4 50 26.4 C56.8 26.4 63.5 27.6 69 31 L69.1 28.6 C63.5 25.2 56.8 24 50 24 C43.2 24 36.5 25.2 30.9 28.6 Z" fill={vent} opacity={0.7} />
        <Path d="M47.8 9 L52.2 9 L53 21 L47 21 Z M41.6 10.6 L44.6 9.6 L43.6 21.4 L39.4 22.2 Z M58.4 10.6 L55.4 9.6 L56.4 21.4 L60.6 22.2 Z M36.4 14.6 L38.6 12.6 L36.2 23 L33.4 24.2 Z M63.6 14.6 L61.4 12.6 L63.8 23 L66.6 24.2 Z"
              fill={vent} />
      </G>
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  base: { overflow: 'hidden' },
}));
