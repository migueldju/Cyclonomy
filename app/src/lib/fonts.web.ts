import { BebasNeue_400Regular } from '@expo-google-fonts/bebas-neue/400Regular';

/**
 * Fuentes de la web: recortadas a los caracteres y los iconos que se usan (app/scripts/fuentes_web.py), para que la
 * primera visita descargue mucho menos. Al usar un icono nuevo hay que volver a generarlas.
 */
export const appFonts: Record<string, number> = {
  FiraSans_400Regular: require('../../assets/fonts/web/FiraSans_400Regular.ttf'),
  FiraSans_500Medium: require('../../assets/fonts/web/FiraSans_500Medium.ttf'),
  FiraSans_600SemiBold: require('../../assets/fonts/web/FiraSans_600SemiBold.ttf'),
  FiraSansCondensed_600SemiBold: require('../../assets/fonts/web/FiraSansCondensed_600SemiBold.ttf'),
  FiraSansCondensed_700Bold: require('../../assets/fonts/web/FiraSansCondensed_700Bold.ttf'),
  BebasNeue_400Regular,
  // con este nombre la busca @expo/vector-icons: si ya está cargada, no descarga la suya
  ionicons: require('../../assets/fonts/web/Ionicons.ttf'),
};
