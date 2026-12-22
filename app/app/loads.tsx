import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { CategoryBadge } from '@/components/Meta';
import { PcsBrowser } from '@/components/PcsBrowser';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, Section } from '@/components/Section';
import { showToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { dayMonth, gameNow } from '@/lib/format';
import { Kind, parseResults, parseStageInfo, parseStartlist, pageType, Row, StageInfo, StartRow } from '@/lib/pcsParse';
import type { PendingLoad } from '@/lib/types';
import { colors, fonts, space, themed, type } from '@/theme';

const PCS = 'https://www.procyclingstats.com/';
const WEB = Platform.OS === 'web';

/** Página de PCS de una carga: la de la etapa (o la clásica) para horarios y clasificaciones; la lista de salida */
function pcsUrl(it: PendingLoad): string {
  const base = `${PCS}race/${it.slug}/${it.season}`;
  if (it.type === 'startlist') return `${base}/startlist`;
  if (!it.stage_race) return `${base}/result`;
  return `${base}/${it.number === 0 ? 'prologue' : `stage-${it.number}`}`;
}

/** Clasificaciones que hacen falta: la de la etapa; en vueltas, la general (líder) y la montaña (líder de la montaña);
 *  y en la última etapa también la de puntos */
function kindsFor(it: PendingLoad): Kind[] {
  if (!it.stage_race) return ['stage'];
  return it.last ? ['stage', 'gc', 'points', 'kom'] : ['stage', 'gc', 'kom'];
}

/** Hora de España («HH:MM») de un instante, como las da PCS */
function madridTime(iso: string | null | undefined): string {
  if (!iso) return '';
  try {
    return new Intl.DateTimeFormat('es-ES', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hour12: false })
      .format(new Date(iso));
  } catch {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

const HHMM = /^([01]?\d|2[0-3]):[0-5]\d$/;

/** Llegada estimada: la distancia a 42 km/h más 15 minutos, redondeada a 5 minutos */
function estimateFinish(start: string, km: number | null | undefined): string {
  if (!HHMM.test(start)) return '';
  const [h, m] = start.split(':').map(Number);
  const mins = Math.round((h * 60 + m + ((km || 170) / 42) * 60 + 15) / 5) * 5;
  if (mins >= 24 * 60) return '';
  return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
}

type Times = { start: string; finish: string };

const KIND_LABEL: Record<Kind, () => string> = {
  stage: () => t('loads.kind.stage'), gc: () => t('kind.gc'), points: () => t('kind.points'), kom: () => t('kind.kom'),
};

function itemTitle(it: PendingLoad): string {
  if (it.type === 'startlist' || it.number == null) return it.race;
  if (!it.stage_race) return `${it.race} · ${t('race.oneDay')}`;
  return `${it.race} · ${it.number === 0 ? t('race.prologue') : t('race.stageN', { n: it.number })}`;
}

/** Lo leído de una página, listo para guardar */
type Reading =
  | { kind: 'startlist'; rows: StartRow[] }
  | { kind: 'info'; info: StageInfo }
  | { kind: 'results'; byKind: Partial<Record<Kind, Row[]>>; info: StageInfo };

/**
 * Cargas de hoy: lo que falta por cargar (horarios, listas de salida y clasificaciones) con el enlace a su página de PCS.
 * En el móvil la página se abre en el navegador de la app y se lee al cargar; en el ordenador, se copia con Ctrl+A y
 * Ctrl+C y se pega aquí con Ctrl+V. En los dos casos se enseña lo leído antes de guardar.
 */
export default function Loads() {
  const [items, setItems] = useState<PendingLoad[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<PendingLoad | null>(null);          // la carga abierta (navegador o pegado)
  const [pasteKind, setPasteKind] = useState<Kind>('stage');           // en el ordenador: qué clasificación se pega
  const [reading, setReading] = useState<Reading | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [times, setTimes] = useState<Times>({ start: '', finish: '' });   // horario: salida y llegada (hora de España)
  const [manual, setManual] = useState(false);                          // horario escrito a mano, sin abrir PCS

  const load = useCallback(() => {
    api.adminPendingLoads().then((x) => { setItems(x); setError(null); }).catch((e) => setError((e as Error).message));
  }, []);
  useEffect(load, [load]);

  /** Lee una página (entera desde el navegador de la app, o lo copiado con Ctrl+A) para la carga abierta */
  const read = useCallback((it: PendingLoad, html: string, copied: boolean) => {
    setProblem(null);
    const info = parseStageInfo(html);
    if (info.date && info.date !== it.date && it.type !== 'startlist') {
      if (it.type !== 'results') setReading(null);      // en clasificaciones se mantiene lo ya pegado
      setProblem(t('loads.wrongDate', { date: dayMonth(info.date), expected: dayMonth(it.date) }));
      return;
    }
    if (it.type === 'startlist') {
      const rows = parseStartlist(html);
      setReading(rows.length ? { kind: 'startlist', rows } : null);
      if (!rows.length && (copied || pageType(html) === 'startlist')) setProblem(t('loads.nothing'));
      return;
    }
    if (it.type === 'info') {
      const ok = info.startTime || info.distanceKm;
      setReading(ok ? { kind: 'info', info } : null);
      if (info.startTime) {
        const start = info.startTime;
        setTimes({ start, finish: estimateFinish(start, info.distanceKm ?? it.distance_km) });
      }
      if (!ok && copied) setProblem(t('loads.nothing'));
      return;
    }
    const r = parseResults(html);
    // copiado: solo viene la pestaña visible, que es la que se ha elegido al pegar
    const byKind = copied && Object.keys(r.byKind).length <= 1 && r.only.length ? { [pasteKind]: r.only } : r.byKind;
    const wanted = kindsFor(it);
    const found = Object.fromEntries(Object.entries(byKind).filter(([k]) => wanted.includes(k as Kind)));
    if (!Object.keys(found).length) {
      if (copied || pageType(html) === 'results') setProblem(t('loads.nothing'));
      return;                                           // lo pegado antes se mantiene
    }
    // se suma a lo ya pegado de las otras pestañas (etapa, general, puntos, montaña) y se guarda todo junto
    setReading((prev) => prev?.kind === 'results'
      ? { kind: 'results', byKind: { ...prev.byKind, ...found }, info: info.startTime || info.distanceKm ? info : prev.info }
      : { kind: 'results', byKind: found, info });
  }, [pasteKind]);

  // en el ordenador: Ctrl+V en cualquier sitio de la pantalla pega en la carga abierta
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    if (!WEB) return;
    const onPaste = (e: ClipboardEvent) => {
      const it = openRef.current;
      if (!it) return;
      const html = e.clipboardData?.getData('text/html') || e.clipboardData?.getData('text/plain') || '';
      if (!html) return;
      e.preventDefault();
      read(it, html, true);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [read]);

  function start(it: PendingLoad, byHand = false) {
    setReading(null);
    setProblem(null);
    setOpen(it);
    setManual(byHand);
    setTimes({ start: madridTime(it.start_at), finish: madridTime(it.est_finish_at) });
    const done = it.loaded ?? [];
    setPasteKind(kindsFor(it).find((k) => !done.includes(k)) ?? 'stage');
    if (WEB && !byHand) window.open(pcsUrl(it), '_blank', 'noopener');
  }

  /** Cambia la salida; si la llegada era la estimada (o no había), la vuelve a estimar */
  function setStart(start: string) {
    setTimes((cur) => {
      const km = reading?.kind === 'info' ? reading.info.distanceKm : open?.distance_km;
      const wasEstimate = !cur.finish || cur.finish === estimateFinish(cur.start, km);
      return { start, finish: wasEstimate && HHMM.test(start) ? estimateFinish(start, km) : cur.finish };
    });
  }

  const timesOk = (!times.start || HHMM.test(times.start)) && (!times.finish || HHMM.test(times.finish))
    && !!(times.start || times.finish);

  async function save() {
    if (!open || !(reading || (open.type === 'info' && timesOk))) return;
    if (open.type === 'info' && !timesOk) { setProblem(t('loads.badTime')); return; }
    setBusy(true);
    setProblem(null);
    try {
      if (open.type === 'info') {
        const info = reading?.kind === 'info' ? reading.info : null;
        await api.adminSaveStageInfo(open.stage_id!, times.start || null, info?.distanceKm ?? null, info?.verticalM ?? null,
                                     times.finish || null);
        showToast(t('loads.savedInfo'));
      } else if (!reading) {
        return;
      } else if (reading.kind === 'startlist') {
        const r = await api.adminSaveStartlist(open.race_id, reading.rows);
        showToast(t('loads.savedStartlist', { n: r.riders, ours: r.ours }));
      } else if (reading.kind === 'results') {
        // las clasificaciones antes que la etapa: con la etapa se calculan los puntos de todo
        const order: Kind[] = ['gc', 'points', 'kom', 'stage'];
        for (const k of order) {
          const rows = reading.byKind[k];
          if (rows) await api.adminSaveResults(open.stage_id!, k, rows.map((r) => ({ slug: r.slug, position: r.position })));
        }
        if (reading.info.startTime || reading.info.distanceKm) {
          await api.adminSaveStageInfo(open.stage_id!, null, reading.info.distanceKm, reading.info.verticalM);
        }
        showToast(t('loads.savedResults', { kinds: Object.keys(reading.byKind).map((k) => KIND_LABEL[k as Kind]()).join(', ') }));
      }
      // las clasificaciones pegadas se quedan, por si hay que corregir algo y volver a guardar
      if (open.type !== 'results') setReading(null);
      if (!WEB || manual) setOpen(null);
      load();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // separadas por tipo (horarios, listas de salida y clasificaciones) y, dentro de cada tipo, por fecha
  const groups = useMemo(() => {
    const out: [PendingLoad['type'], PendingLoad[]][] = [];
    for (const type of ['info', 'startlist', 'results'] as const) {
      const list = (items ?? []).filter((it) => it.type === type);
      if (list.length) out.push([type, [...list].sort((x, y) => x.date.localeCompare(y.date))]);
    }
    return out;
  }, [items]);

  const isInfo = open?.type === 'info';
  const preview = reading ? <ReadingView reading={reading} /> : null;
  const actions = (
    <>
      {problem ? <Txt style={{ color: colors.red }}>{problem}</Txt> : null}
      {preview}
      {isInfo ? <TimesEditor times={times} onStart={setStart} onFinish={(finish) => setTimes((c) => ({ ...c, finish }))} /> : null}
      {reading || (isInfo && timesOk) ? <Button label={t('loads.save')} onPress={save} busy={busy} /> : null}
    </>
  );

  return (
    <Screen onRefresh={load} padded size="medium">
      <Txt variant="hero" style={{ marginTop: space.l }}>{t('loads.title')}</Txt>
      <Txt variant="small" style={{ marginBottom: space.l }}>{WEB ? t('loads.introWeb') : t('loads.introApp')}</Txt>
      <ErrorText error={error} />
      {items && !items.length ? <Empty text={t('loads.empty')} /> : null}

      {groups.map(([type, list]) => (
        <Section key={type} title={`${t(`loads.section.${type}` as 'loads.section.info')} · ${list.length}`}
                 style={{ marginHorizontal: -space.l }}>
          {list.map((it) => {
            const active = open === it || (open?.type === it.type && open?.race_id === it.race_id && open?.stage_id === it.stage_id);
            return (
              <View key={`${it.type}-${it.race_id}-${it.stage_id ?? ''}`} style={[styles.item, active && WEB && styles.itemOn]}>
                <View style={styles.head}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt style={styles.name} numberOfLines={1}>{itemTitle(it)}</Txt>
                    <View style={styles.meta}>
                      <CategoryBadge code={it.category} stageRace={it.stage_race} name={it.race} />
                      <Txt variant="small">{dayMonth(it.date)}</Txt>
                      {it.type === 'startlist' && it.riders ? <Txt variant="small">· {t('loads.ridersLoaded', { n: it.riders })}</Txt> : null}
                      {/* clasificaciones antes de la llegada prevista: se pueden cargar igual, por si acaba antes */}
                      {it.type === 'results' && it.est_finish_at && new Date(it.est_finish_at).getTime() > gameNow() ? (
                        <Txt variant="small">· {t('loads.expectedFinish', { time: madridTime(it.est_finish_at) })}</Txt>
                      ) : null}
                    </View>
                  </View>
                  {it.type === 'info' ? (
                    <Button small kind="secondary" leftIcon="create-outline" label={t('loads.byHand')}
                            onPress={() => start(it, true)} />
                  ) : null}
                  <Button small leftIcon="open-outline" label={t('loads.open')} onPress={() => start(it)} />
                </View>
                {it.type === 'results' ? (
                  <View style={styles.kinds}>
                    {kindsFor(it).map((k) => {
                      const done = (it.loaded ?? []).includes(k);
                      const target = WEB && active && pasteKind === k;
                      const pasted = active && reading?.kind === 'results' && !!reading.byKind[k];   // pegada, sin guardar
                      return (
                        <Pressable key={k} onPress={() => {
                                     // cambiar de pestaña no borra lo pegado; cambiar de carga, sí
                                     if (!active) setReading(null);
                                     setOpen(it); setPasteKind(k); setProblem(null);
                                   }}
                                   disabled={!WEB} accessibilityRole="button" accessibilityState={{ selected: target }}
                                   style={[styles.kind, done && styles.kindDone, target && styles.kindOn]}>
                          <Ionicons name={done ? 'checkmark-circle' : pasted ? 'ellipse' : 'ellipse-outline'} size={14}
                                    color={done ? colors.green : pasted ? colors.jersey : colors.inkSoft} />
                          <Txt style={styles.kindText}>{KIND_LABEL[k]()}</Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
                {/* en el ordenador, lo pegado y guardar, bajo la carga abierta */}
                {active && (WEB || manual) ? (
                  <View style={styles.paste}>
                    <Txt variant="small">
                      {manual ? t('loads.typeTimes')
                        : it.type === 'results' ? t('loads.pasteKind', { kind: KIND_LABEL[pasteKind]() }) : t('loads.paste')}
                    </Txt>
                    {actions}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Section>
      ))}

      {!WEB ? (
        <PcsBrowser url={open && !manual ? pcsUrl(open) : null} title={open ? itemTitle(open) : ''} onClose={() => setOpen(null)}
                    onPage={(html) => open && read(open, html, false)}
                    footer={reading || problem || isInfo ? actions : <Txt variant="small">{t('loads.waiting')}</Txt>} />
      ) : null}
    </Screen>
  );
}

/** Lo leído, en pocas líneas: cuántos corredores, el primero, la hora… */
function ReadingView({ reading }: { reading: Reading }) {
  if (reading.kind === 'startlist') {
    const teams = new Set(reading.rows.map((r) => r.team)).size;
    return <Txt>{t('loads.readStartlist', { n: reading.rows.length, teams })}</Txt>;
  }
  if (reading.kind === 'info') return <Txt>{infoLine(reading.info)}</Txt>;
  return (
    <View style={{ gap: 2 }}>
      {(Object.entries(reading.byKind) as [Kind, Row[]][]).map(([k, rows]) => (
        <Txt key={k}>
          <Txt style={{ fontFamily: fonts.bodyBold }}>{KIND_LABEL[k]()}</Txt>
          {`: ${t('loads.readRows', { n: rows.length })} · 1.º ${rows[0]?.name ?? '—'}`}
        </Txt>
      ))}
      {reading.info.distanceKm ? <Txt variant="small">{infoLine(reading.info)}</Txt> : null}
    </View>
  );
}

/** Salida y llegada, en hora de España, editables */
function TimesEditor({ times, onStart, onFinish }: { times: Times; onStart: (v: string) => void; onFinish: (v: string) => void }) {
  return (
    <View style={styles.times}>
      {([['start', t('loads.start'), onStart], ['finish', t('loads.finish'), onFinish]] as const).map(([k, label, set]) => {
        const v = times[k];
        const bad = !!v && !HHMM.test(v);
        return (
          <View key={k} style={{ flex: 1, gap: 4 }}>
            <Txt variant="label">{label}</Txt>
            <TextInput value={v} onChangeText={(x) => set(x.replace(/[^\d:]/g, '').slice(0, 5))} placeholder="HH:MM"
                       placeholderTextColor={colors.inkSoft} keyboardType="numbers-and-punctuation" maxLength={5}
                       accessibilityLabel={label} style={[styles.timeInput, bad && { borderColor: colors.red }]} />
          </View>
        );
      })}
      <Txt variant="small" style={styles.tz}>{t('loads.spainTime')}</Txt>
    </View>
  );
}

function infoLine(i: StageInfo): string {
  return [i.startTime ? t('loads.startTime', { time: i.startTime }) : null,
    i.distanceKm ? `${i.distanceKm} km` : null,
    i.verticalM ? t('loads.vertical', { m: i.verticalM }) : null].filter(Boolean).join(' · ');
}

const styles = themed(() => StyleSheet.create({
  item: { padding: space.l, gap: space.s, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  itemOn: { backgroundColor: colors.highlight },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  name: { fontFamily: fonts.bodyBold, fontSize: type.body, color: colors.ink },
  meta: { flexDirection: 'row', alignItems: 'center', gap: space.s, flexWrap: 'wrap' },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: space.s },
  kind: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4,
          backgroundColor: colors.road, borderWidth: 1.5, borderColor: 'transparent' },
  kindDone: { backgroundColor: colors.greenSoft },
  kindOn: { borderColor: colors.jersey },
  kindText: { fontFamily: fonts.bodyMedium, fontSize: type.small, color: colors.ink },
  times: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: space.m },
  timeInput: { fontFamily: fonts.bodyBold, fontSize: 18, color: colors.ink, backgroundColor: colors.road, borderRadius: 10,
               borderWidth: 1.5, borderColor: 'transparent', paddingHorizontal: space.m, paddingVertical: 8, minWidth: 100 },
  tz: { flexBasis: '100%' },
  paste: { gap: space.s, padding: space.m, borderRadius: 12, backgroundColor: colors.paper, borderWidth: 1.5,
           borderStyle: 'dashed', borderColor: colors.jersey },
}));
