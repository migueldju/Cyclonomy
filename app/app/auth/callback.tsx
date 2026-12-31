import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { ErrorText } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { t } from '@/i18n';
import { authErrorText, finishGoogle } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { space } from '@/theme';

/**
 * Vuelta del login con Google cuando el sistema abre la app por el enlace (sobre todo en Android), y del enlace para
 * confirmar el correo. Este lleva `token_hash`, que vale en cualquier navegador: el del correo no suele ser el del alta.
 * Canjea el código por la sesión; la redirección la hace el Gate de _layout al detectar la sesión.
 */
export default function AuthCallback() {
  const { code, token_hash: token, error: failed, error_description: why } =
    useLocalSearchParams<{ code?: string; token_hash?: string; error?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(null);
  const [otherBrowser, setOtherBrowser] = useState(false);

  useEffect(() => {
    (async () => {
      const hasSession = async () => !!(await supabase.auth.getSession()).data.session;
      if (token) {
        const { error } = await supabase.auth.verifyOtp({ token_hash: String(token), type: 'email' });
        if (error && !(await hasSession())) setError(authErrorText(error.message));
        return;
      }
      if (await hasSession()) return;
      try { if (await finishGoogle()) return; } catch (e) { setError(authErrorText((e as Error).message)); return; }
      // Google o Supabase han devuelto un error: se enseña, en vez de quedarse en «Entrando…»
      if (failed || why) { setError(String(why ?? failed).replace(/\+/g, ' ')); return; }
      if (code) {
        const { error } = await supabase.auth.exchangeCodeForSession(String(code));
        if (!error || (await hasSession())) return;
        // el acceso empezó en otro navegador: aquí no se puede terminar, pero el correo ya ha quedado confirmado
        if (/code verifier/i.test(error.message)) setOtherBrowser(true);
        else setError(authErrorText(error.message));
        return;
      }
      // sin código: se da un momento por si la sesión llega por otro lado (en el móvil la canjea quien abrió el navegador)
      await new Promise((r) => setTimeout(r, 2000));
      if (!(await hasSession())) setError(t('auth.googleNoCode'));
    })();
  }, [code, token, failed, why]);

  return (
    <Screen padded>
      <Txt style={{ marginTop: space.xxl * 2, marginBottom: otherBrowser ? space.l : 0 }}>
        {otherBrowser ? t('callback.otherBrowser') : !error ? t('callback.entering') : token ? '' : t('callback.failed')}
      </Txt>
      <ErrorText error={error} />
      {error || otherBrowser ? <Button label={t('auth.backToLogin')} onPress={() => router.replace('/login')} /> : null}
    </Screen>
  );
}
