// Formatos según el idioma de la app, sin depender de Intl (no siempre completo en Android)
import { t } from '../i18n';

function thousands(n: number): string {
  const s = Math.round(Math.abs(n)).toString();
  return (n < 0 ? '−' : '') + s.replace(/\B(?=(\d{3})+(?!\d))/g, t('fmt.thousands'));
}

/** 1.250.000 € */
export function money(v: number | null | undefined): string {
  return v == null ? '—' : t('fmt.money', { n: thousands(v) });
}

/** Antes abreviaba los millones (1,25 M €); ahora siempre el importe completo */
export const moneyShort = money;

export function points(v: number | null | undefined): string {
  return v == null ? '—' : t('fmt.points', { n: thousands(v) });
}

/** +5,2 % · −3 % · 0 % */
export function percent(v: number | null | undefined): string {
  if (v == null) return '—';
  const n = Math.abs(v).toFixed(1).replace(/\.0$/, '');
  return `${n === '0' ? '' : v > 0 ? '+' : '−'}${n.replace('.', t('fmt.decimal'))} %`;
}

/** 180 km · 1.758 m+ (lo que se sepa); vacío si no hay nada */
export function course(km: number | null | undefined, vertical: number | null | undefined): string {
  return [km ? `${thousands(km)} km` : '', vertical ? `${thousands(vertical)} m+` : ''].filter(Boolean).join(' · ');
}


/** 'YYYY-MM-DD' → Date a mediodía local (sin saltos de zona horaria) */
export function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

export function dayMonth(day: string): string {
  const d = parseDay(day);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function dateRange(start: string, end: string): string {
  return start === end ? dayMonth(start) : `${dayMonth(start)} – ${dayMonth(end)}`;
}

// Diferencia entre la hora del juego (puede estar simulada, p. ej. en una temporada pasada) y el reloj del dispositivo
let clockOffset = 0;
export function setGameClock(gameNowIso: string) {
  clockOffset = new Date(gameNowIso).getTime() - Date.now();
}
/** Ahora, en la hora del juego (ms) */
export const gameNow = () => Date.now() + clockOffset;

export function todayISO(): string {
  const d = new Date(gameNow());
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Hora local del dispositivo: 12:15 */
export function time(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

/** 06/03, 12:15 */
export function dateTime(ts: string | null): string {
  if (!ts) return '—';
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}, ${time(ts)}`;
}

/** en 3 h 20 min · en 2 días · ya */
export function countdown(ts: string | null, now = gameNow()): string {
  if (!ts) return '—';
  const diff = new Date(ts).getTime() - now;
  if (diff <= 0) return t('fmt.now');
  const min = Math.floor(diff / 60000);
  if (min < 60) return t('fmt.inMinutes', { m: min });
  const h = Math.floor(min / 60);
  if (h < 48) return t('fmt.inHours', { h, m: min % 60 });
  return t('fmt.inDays', { d: Math.floor(h / 24) });
}

export function ordinal(n: number | null | undefined): string {
  return n == null ? '—' : t('fmt.ordinal', { n });
}

export function parseAmount(text: string): number | null {
  const digits = text.replace(/[^\d]/g, '');
  return digits ? Number(digits) : null;
}
