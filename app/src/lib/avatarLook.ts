// Ciclista genérico de la foto de perfil: qué lleva puesto. Se guarda en el mismo campo que la foto (avatar_url), como
// 'cyclist:' y el número de cada opción. Las listas solo pueden crecer por el final: si cambia el orden, cambian los
// avatares ya guardados.

export const JERSEY_COLORS = [
  '#8D979C', '#23292D', '#F1F4F4', '#F4C63F', '#E9852B', '#D23A3A', '#8E1F3A', '#E86FA6', '#7A4BB0', '#24408F', '#2F8FDB',
  '#35B7B0', '#2E9A57', '#1F5A3C',
];
export const SKINS = ['#F3D6C1', '#EAC4A3', '#DDAE88', '#C68E63', '#9A6440', '#6B4229'];
export const HAIRS = ['#2A211C', '#5A3A24', '#8A5A34', '#CFA25C', '#A8492A', '#A9AFB3',
  // rubio platino, blanco, cobrizo y teñidos
  '#EBD9A0', '#F2F2EF', '#D9742F', '#7A1F33', '#D23A3A', '#E86FA6', '#7A4BB0', '#2F6FDB', '#35B7B0', '#2E9A57',
];
/** null = sin gafas */
export const LENSES = [null, '#1B2125', '#2F6FDB', '#E2582B', '#E0A81E', '#2E9A57', '#C2418A'];
export const BACKGROUNDS = ['#DCE3DF', '#3A464D', '#F7E3A1', '#F6C9B0', '#F3C6D6', '#D3C8EE', '#BFDDF3', '#BFE5D0'];
export const PATTERNS = ['plain', 'band', 'hoops', 'stripes', 'halves', 'sash', 'chevron', 'dots', 'sleeves'] as const;
export const HAIRSTYLES = ['short', 'long', 'shaved', 'bob', 'fringe', 'wavy', 'curly', 'ponytail', 'braids', 'dreads', 'mullet'] as const;
export const BEARDS = ['none', 'stubble', 'beard', 'mustache'] as const;

// opciones de cada parte, en el orden en que se guardan
const SIZES = {
  color: JERSEY_COLORS.length, second: JERSEY_COLORS.length, pattern: PATTERNS.length, skin: SKINS.length, hair: HAIRSTYLES.length,
  hairColor: HAIRS.length, beard: BEARDS.length, helmet: JERSEY_COLORS.length, glasses: LENSES.length, background: BACKGROUNDS.length,
};
export type Part = keyof typeof SIZES;
/** Número de la opción elegida en cada parte */
export type Look = Record<Part, number>;
const PARTS = Object.keys(SIZES) as Part[];
const PREFIX = 'cyclist:';

export const optionsOf = (part: Part) => Array.from({ length: SIZES[part] }, (_, i) => i);

export const encodeLook = (look: Look) => PREFIX + PARTS.map((p) => look[p]).join('-');

/** El ciclista guardado, o null si es una foto (o no hay nada) */
export function decodeLook(url: string | null | undefined): Look | null {
  if (!url?.startsWith(PREFIX)) return null;
  const n = url.slice(PREFIX.length).split('-').map(Number);
  const ok = (v: number, p: Part) => Number.isInteger(v) && v >= 0 && v < SIZES[p];
  return Object.fromEntries(PARTS.map((p, i) => [p, ok(n[i], p) ? n[i] : BASE[p]])) as Look;
}

const BASE: Look = { color: 0, second: 2, pattern: 1, skin: 2, hair: 0, hairColor: 1, beard: 0, helmet: 2, glasses: 1, background: 0 };

/** Para quien no ha elegido nada: maillot gris o negro según el nombre del equipo, siempre el mismo */
export function defaultLook(name: string): Look {
  let h = 2166136261;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 16777619) >>> 0;
  return (h >>> 7) % 2 ? { ...BASE, color: 1, second: 0, helmet: 1 } : BASE;
}

export function randomLook(): Look {
  const look = Object.fromEntries(PARTS.map((p) => [p, Math.floor(Math.random() * SIZES[p])])) as Look;
  // con los dos colores iguales no se vería el diseño
  if (look.second === look.color) look.second = (look.color + 1) % SIZES.second;
  return look;
}
