import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { CategoryBadge } from '@/components/Meta';
import { PcsBrowser } from '@/components/PcsBrowser';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, Section } from '@/components/Section';
import { showToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { dayMonth } from '@/lib/format';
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

  const load = useCallback(() => {
    api.adminPendingLoads().then((x) => { setItems(x); setError(null); }).catch((e) => setError((e as Error).message));
  }, []);
  useEffect(load, [load]);

  /** Lee una página (entera desde el navegador de la app, o lo copiado con Ctrl+A) para la carga abierta */
  const read = useCallback((it: PendingLoad, html: string, copied: boolean) => {
    setProblem(null);
    const info = parseStageInfo(html);
    if (info.date && info.date !== it.date && it.type !== 'startlist') {
      setReading(null);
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
      if (!ok && copied) setProblem(t('loads.nothing'));
      return;
    }
    const r = parseResults(html);
    // copiado: solo viene la pestaña visible, que es la que se ha elegido al pegar
    const byKind = copied && Object.keys(r.byKind).length <= 1 && r.only.length ? { [pasteKind]: r.only } : r.byKind;
    const wanted = kindsFor(it);
    const found = Object.fromEntries(Object.entries(byKind).filter(([k]) => wanted.includes(k as Kind)));
    setReading(Object.keys(found).length ? { kind: 'results', byKind: found, info } : null);
    if (!Object.keys(found).length && (copied || pageType(html) === 'results')) setProblem(t('loads.nothing'));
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

  function start(it: PendingLoad) {
    setReading(null);
    setProblem(null);
    setOpen(it);
    const done = it.loaded ?? [];
    setPasteKind(kindsFor(it).find((k) => !done.includes(k)) ?? 'stage');
    if (WEB) window.open(pcsUrl(it), '_blank', 'noopener');
  }

  async function save() {
    if (!open || !reading) return;
    setBusy(true);
    setProblem(null);
    try {
      if (reading.kind === 'startlist') {
        const r = await api.adminSaveStartlist(open.race_id, reading.rows);
        showToast(t('loads.savedStartlist', { n: r.riders, ours: r.ours }));
      } else if (reading.kind === 'info') {
        await api.adminSaveStageInfo(open.stage_id!, reading.info.startTime, reading.info.distanceKm, reading.info.verticalM);
        showToast(t('loads.savedInfo'));
      } else {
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
      setReading(null);
      if (!WEB) setOpen(null);
      load();
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  // por día, y dentro de cada día listas de salida, horarios y clasificaciones
  const groups = useMemo(() => {
    const out: [string, PendingLoad[]][] = [];
    for (const it of items ?? []) {
      const last = out[out.length - 1];
      if (last && last[0] === it.date) last[1].push(it);
      else out.push([it.date, [it]]);
    }
    return out;
  }, [items]);

  const preview = reading ? <ReadingView reading={reading} /> : null;
  const actions = (
    <>
      {problem ? <Txt style={{ color: colors.red }}>{problem}</Txt> : null}
      {preview}
      {reading ? <Button label={t('loads.save')} onPress={save} busy={busy} /> : null}
    </>
  );

  return (
    <Screen onRefresh={load} padded size="medium">
      <Txt variant="hero" style={{ marginTop: space.l }}>{t('loads.title')}</Txt>
      <Txt variant="small" style={{ marginBottom: space.l }}>{WEB ? t('loads.introWeb') : t('loads.introApp')}</Txt>
      <ErrorText error={error} />
      {items && !items.length ? <Empty text={t('loads.empty')} /> : null}

      {groups.map(([date, list]) => (
        <Section key={date} title={dayMonth(date)} style={{ marginHorizontal: -space.l }}>
          {list.map((it) => {
            const active = open === it || (open?.type === it.type && open?.race_id === it.race_id && open?.stage_id === it.stage_id);
            return (
              <View key={`${it.type}-${it.race_id}-${it.stage_id ?? ''}`} style={[styles.item, active && WEB && styles.itemOn]}>
                <View style={styles.head}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Txt style={styles.name} numberOfLines={1}>{itemTitle(it)}</Txt>
                    <View style={styles.meta}>
                      <CategoryBadge code={it.category} stageRace={it.stage_race} name={it.race} />
                      <Txt variant="small">{t(`loads.type.${it.type}` as 'loads.type.info')}</Txt>
                      {it.type === 'startlist' && it.riders ? <Txt variant="small">· {t('loads.ridersLoaded', { n: it.riders })}</Txt> : null}
                    </View>
                  </View>
                  <Button small leftIcon="open-outline" label={t('loads.open')} onPress={() => start(it)} />
                </View>
                {it.type === 'results' ? (
                  <View style={styles.kinds}>
                    {kindsFor(it).map((k) => {
                      const done = (it.loaded ?? []).includes(k);
                      const target = WEB && active && pasteKind === k;
                      return (
                        <Pressable key={k} onPress={() => { setOpen(it); setPasteKind(k); setReading(null); setProblem(null); }}
                                   disabled={!WEB} accessibilityRole="button" accessibilityState={{ selected: target }}
                                   style={[styles.kind, done && styles.kindDone, target && styles.kindOn]}>
                          <Ionicons name={done ? 'checkmark-circle' : 'ellipse-outline'} size={14}
                                    color={done ? colors.green : colors.inkSoft} />
                          <Txt style={styles.kindText}>{KIND_LABEL[k]()}</Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                ) : null}
                {/* en el ordenador, lo pegado y guardar, bajo la carga abierta */}
                {WEB && active ? (
                  <View style={styles.paste}>
                    <Txt variant="small">
                      {it.type === 'results' ? t('loads.pasteKind', { kind: KIND_LABEL[pasteKind]() }) : t('loads.paste')}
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
        <PcsBrowser url={open ? pcsUrl(open) : null} title={open ? itemTitle(open) : ''} onClose={() => setOpen(null)}
                    onPage={(html) => open && read(open, html, false)}
                    footer={reading || problem ? actions : <Txt variant="small">{t('loads.waiting')}</Txt>} />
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
  paste: { gap: space.s, padding: space.m, borderRadius: 12, backgroundColor: colors.paper, borderWidth: 1.5,
           borderStyle: 'dashed', borderColor: colors.jersey },
}));
