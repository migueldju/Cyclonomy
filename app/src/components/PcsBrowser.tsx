import Ionicons from '@expo/vector-icons/Ionicons';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { t } from '../i18n';
import { colors, fonts, space, themed, type } from '../theme';
import { Txt } from './Txt';

// Al terminar de cargar cada página, la manda entera a la app (también tras la comprobación de Cloudflare, que
// recarga la página). Lo que se lee es lo que el administrador tiene delante; la app no navega por su cuenta.
const SEND_PAGE = `(function () {
  function send() { window.ReactNativeWebView.postMessage(document.documentElement.outerHTML); }
  if (document.readyState === 'complete') send(); else window.addEventListener('load', send);
})(); true;`;

/** Navegador dentro de la app (solo móvil) con una página de PCS; `onPage` recibe su HTML cada vez que carga */
export function PcsBrowser({ url, title, onPage, onClose, footer }: {
  url: string | null; title: string; onPage: (html: string) => void; onClose: () => void;
  footer?: React.ReactNode;           // lo leído y el botón de guardar
}) {
  return (
    <Modal visible={!!url} animationType="slide" onRequestClose={onClose}>
      <View style={styles.bar}>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')}>
          <Ionicons name="close" size={24} color={colors.onDark} />
        </Pressable>
        <Txt style={styles.title} numberOfLines={1}>{title}</Txt>
      </View>
      {url ? (
        <WebView source={{ uri: url }} injectedJavaScript={SEND_PAGE} onMessage={(e) => onPage(e.nativeEvent.data)}
                 style={{ flex: 1 }} />
      ) : null}
      {footer ? <View style={styles.footer}>{footer}</View> : null}
    </Modal>
  );
}

const styles = themed(() => StyleSheet.create({
  bar: {
    flexDirection: 'row', alignItems: 'center', gap: space.m, backgroundColor: colors.asphalt,
    paddingHorizontal: space.l, paddingTop: space.xxl, paddingBottom: space.m,
  },
  title: { flex: 1, fontFamily: fonts.bodyBold, fontSize: type.body, color: colors.onDark },
  footer: { backgroundColor: colors.paper, padding: space.l, paddingBottom: space.xl, gap: space.s,
            borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.line },
}));
