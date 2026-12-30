import { makeRedirectUri } from 'expo-auth-session';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { t } from '../i18n';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

// Supabase solo devuelve a la app si esta URL está en Authentication → URL Configuration → Redirect URLs.
// En la app instalada es cyclonomy://auth/callback; en Expo Go, exp://<IP del ordenador>:<puerto>/--/auth/callback,
// que cambia con la red: lo práctico es permitir los comodines  cyclonomy://**  y  exp://**
export const redirectTo = makeRedirectUri({ scheme: 'cyclonomy', path: 'auth/callback' });
if (__DEV__) console.log('[auth] URL de vuelta (debe estar permitida en Supabase):', redirectTo);

// Enlace del email de recuperación de contraseña: abre la pantalla para poner una nueva
export const resetRedirectTo = makeRedirectUri({ scheme: 'cyclonomy', path: 'auth/new-password' });

export async function exchangeFromUrl(url: string) {
  // el error puede venir en la consulta (?error=) o tras la almohadilla (#error=)
  const u = new URL(url);
  const hash = new URLSearchParams(u.hash.replace(/^#/, ''));
  const failed = u.searchParams.get('error_description') ?? hash.get('error_description')
    ?? u.searchParams.get('error') ?? hash.get('error');
  if (failed) throw new Error(failed.replace(/\+/g, ' '));
  const code = u.searchParams.get('code');
  // sin código no hay sesión: antes se quedaba en la pantalla de acceso sin decir nada
  if (!code) throw new Error(t('auth.googleNoCode'));
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) throw new Error(error.message);
}

/** Mensaje claro para los fallos del servidor al mandar correos (alta y recuperación de contraseña) */
export function authErrorText(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('rate limit') || m.includes('security purposes')) return t('auth.rateLimited');
  if (m.includes('invalid login credentials')) return t('login.wrong');
  if (m.includes('email not confirmed')) return t('auth.emailNotConfirmed');
  if (m.includes('already registered') || m.includes('already been registered')) return t('auth.alreadyRegistered');
  if (m.includes('token has expired') || m.includes('link is invalid') || m.includes('otp') || m.includes('invalid token')) return t('auth.invalidCode');
  if (m.includes('unable to validate email') || m.includes('invalid format') || m.includes('is invalid')) return t('auth.invalidEmail');
  if (m.includes('different from the old password')) return t('auth.samePassword');
  if (m.includes('password should') || m.includes('weak')) return t('auth.passwordShort');
  if (m.includes('error sending') || m.includes('not authorized') || m.includes('smtp')) return t('auth.emailSendFailed');
  return message;
}

// Web: con el identificador de Google se entra directamente desde cyclonomy.app (Google muestra este dominio, no el de
// Supabase). Hace falta que /auth/callback esté en las URI de redirección de ese cliente en Google Cloud.
const GOOGLE_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID;
const GOOGLE_KEY = 'cyclonomy:google';

// lo que trae Google tras la almohadilla se lee al arrancar y se quita de la dirección, para que no quede en el historial
const googleReturn = Platform.OS === 'web' && typeof window !== 'undefined' && /[#&]state=/.test(window.location.hash)
  ? new URLSearchParams(window.location.hash.slice(1)) : null;
if (googleReturn) window.history.replaceState(null, '', window.location.pathname);

const randomHex = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('');

async function goToGoogle(clientId: string) {
  const state = randomHex(), nonce = randomHex();
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(nonce));
  const hashed = Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
  window.sessionStorage.setItem(GOOGLE_KEY, JSON.stringify({ state, nonce }));
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
    client_id: clientId, redirect_uri: `${window.location.origin}/auth/callback`, response_type: 'id_token',
    scope: 'openid email profile', state, nonce: hashed, prompt: 'select_account',
  })}`);
}

/** Vuelta de Google en la web: comprueba que la petición salió de aquí y abre la sesión. false si no venimos de Google */
export async function finishGoogle(): Promise<boolean> {
  if (!googleReturn) return false;
  const saved = JSON.parse(window.sessionStorage.getItem(GOOGLE_KEY) ?? 'null') as { state: string; nonce: string } | null;
  window.sessionStorage.removeItem(GOOGLE_KEY);
  const token = googleReturn.get('id_token');
  if (!token || !saved || googleReturn.get('state') !== saved.state) throw new Error(t('auth.googleNoCode'));
  const { error } = await supabase.auth.signInWithIdToken({ provider: 'google', token, nonce: saved.nonce });
  if (error) throw new Error(error.message);
  return true;
}

/** Login con Google (OAuth con PKCE): abre el navegador y vuelve a la app con un código */
export async function signInWithGoogle() {
  // En la web se va a Google en la misma pestaña y se vuelve a /auth/callback, que canjea el código
  if (Platform.OS === 'web') {
    if (GOOGLE_CLIENT_ID) { await goToGoogle(GOOGLE_CLIENT_ID); return; }
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message);
    return;
  }
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw new Error(error.message);
  const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (res.type !== 'success') return;                 // cerró el navegador, o Android ya abrió /auth/callback
  // en Android la vuelta puede llegar también por el enlace (auth/callback): si ya hay sesión, nada que canjear
  if ((await supabase.auth.getSession()).data.session) return;
  await exchangeFromUrl(res.url);
}

/** Lo que exige Supabase: 8 caracteres, con mayúsculas, minúsculas y números (sin contar letras con tilde) */
export const passwordOk = (p: string) => p.length >= 8 && /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p);

/** Seguridad de una contraseña, de 0 (débil) a 3 (fuerte): longitud y variedad de caracteres */
export function passwordStrength(password: string): 0 | 1 | 2 | 3 {
  if (!passwordOk(password)) return 0;
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(password)).length;
  if ((kinds >= 3 && password.length >= 12) || (kinds === 4 && password.length >= 10)) return 3;
  return 2;
}
