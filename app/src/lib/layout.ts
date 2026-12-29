import { Platform, useWindowDimensions } from 'react-native';

/** Ancho máximo de la columna única (móvil, y web con la ventana estrecha) y de los diálogos */
export const MAX_WIDTH = 720;
/** Desde este ancho la web usa el diseño de escritorio: menú lateral y contenido a varias columnas */
export const WIDE_FROM = 1000;
export const SIDEBAR_WIDTH = 248;

/** Diseño de escritorio: solo en la web y con la ventana ancha */
export function useWide() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= WIDE_FROM;
}

/** Móvil estrecho: en las filas de ciclistas no cabe el nombre completo */
export const useNarrow = () => useWindowDimensions().width < 430;

/** Los móviles más pequeños (320 px) */
export const useTiny = () => useWindowDimensions().width < 350;

/** Hueco libre a la derecha del contenido, para anuncios: caben los formatos de 300 px de ancho, con su margen */
export const AD_SPACE = 320;
const AD_FROM = 1200;           // con la ventana más estrecha no se reserva: el contenido quedaría apretado
const AD_CONTENT_MAX = 1240;

/** Ancho del contenido cuando se deja libre el hueco de los anuncios; null si no se reserva (móvil o ventana estrecha) */
export function useAdContentWidth() {
  const { width } = useWindowDimensions();
  return Platform.OS === 'web' && width >= AD_FROM ? Math.min(width - SIDEBAR_WIDTH - AD_SPACE, AD_CONTENT_MAX) : null;
}

/** Ancho real de la columna única (el de la ventana, hasta MAX_WIDTH) */
export function useContentWidth() {
  return Math.min(useWindowDimensions().width, MAX_WIDTH);
}
