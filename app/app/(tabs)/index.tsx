import { useState } from 'react';
import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { HeroCard } from '@/components/Hero';
import { Button } from '@/components/Button';
import { useWide } from '@/lib/layout';
import { PositionJersey } from '@/components/PositionJersey';
import { MoveRow } from '@/components/MoveRow';
import { Flag } from '@/components/Flag';
import { CategoryBadge, ColorBar, MetaItem, MetaLine } from '@/components/Meta';
import { RiderName } from '@/components/RiderName';
import { RiderAvatar } from '@/components/RiderAvatar';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, Row, Section } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { stageLabel } from '@/lib/stages';
import { course, dateRange, dayMonth, moneyShort, points, time, todayISO } from '@/lib/format';
import { shareInvite } from '@/lib/invite';
import type { CalendarRow, TodayRow } from '@/lib/types';
import { categoryColor, categoryRank, colors, space, themed } from '@/theme';

export default function Inicio() {
  const { leagueId, me } = useLeague();
  const wide = useWide();
  const id = leagueId ?? '';
  const today = useLoader(() => api.today(id), [id], !!leagueId);
  const calendar = useLoader(() => api.calendar(id), [id], !!leagueId);
  const top = useLoader(() => api.ranking(id, 3), [id], !!leagueId && !wide);   // solo se ve en el móvil
  // noticias: 5 en el ordenador; en el móvil 3, así al abrir se ve hasta el final de los mejores ciclistas
  const news = useLoader(() => api.moves(id, null, wide ? 5 : 3), [id, wide], !!leagueId);
  const reload = () => { today.reload(); calendar.reload(); top.reload(); news.reload(); };

  // en el ordenador, las que se corren hoy no se repiten en las próximas
  const todayIds = new Set(wide ? (today.data ?? []).map((s) => s.race_id) : []);
  const upcoming = (calendar.data ?? [])
    .filter((r) => r.status === 'upcoming' && r.start_date >= todayISO() && !todayIds.has(r.race_id))
    .slice(0, 5);

  // las de hoy: primero las carreras que empiezan hoy (clásicas y primeras etapas); después, por categoría (la más
  // importante arriba) y, dentro de la misma, por hora de salida
  const startsToday = (s: TodayRow) => {
    const race = calendar.data?.find((r) => r.race_id === s.race_id);
    // con prólogo la primera etapa es la 0: manda la fecha de inicio de la carrera
    return (race ? race.start_date === todayISO() : !s.is_stage_race || s.number <= 1) ? 0 : 1;
  };
  const todayRows = [...(today.data ?? [])].sort((a, b) =>
    startsToday(a) - startsToday(b) || categoryRank(a.category) - categoryRank(b.category)
    || (a.start_at ?? '').localeCompare(b.start_at ?? ''));

  const summary = (
    <>
      {/* Mi puesto */}
      <HeroCard style={styles.hero}>
        <PositionJersey position={me?.position} size={56} />
        <View style={{ flex: 1 }}>
          <Txt variant="small">{t('home.of', { n: me?.members ?? '—', league: me?.league_name ?? '' })}</Txt>
          <Txt variant="display">{points(me?.points_total)}</Txt>
          <Txt variant="small">{t('home.thisWeek', { points: points(me?.points_week) })}</Txt>
        </View>
        <Button small kind="dark" icon="book-outline" label={t('home.rules')} onPress={() => router.push('/rules')} />
      </HeroCard>

      {me?.sanctioned_this_week ? (
        <Txt style={styles.warning}>
          {t('home.sanctioned')}
        </Txt>
      ) : null}

      {me && me.members < 2 ? (
        <Section title={t('home.invite')}>
          <View style={{ padding: space.l, gap: space.m }}>
            <Txt>{t('home.shareCodeA')} <Txt variant="number">{me.invite_code}</Txt> {t('home.shareCodeB')}</Txt>
            <Button kind="dark" label={t('home.shareInvite')}
                    onPress={() => shareInvite(me.league_name, me.invite_code)} />
          </View>
        </Section>
      ) : null}
    </>
  );

  const todayRaces = (
    <>
      <Section title={`${t('home.today')} · ${dayMonth(todayISO())}`}>
        {todayRows.length ? todayRows.map((s, i) => (
          <StageRow key={s.stage_id} s={s} last={i === todayRows.length - 1}
                    entriesOpen={!!calendar.data?.find((r) => r.race_id === s.race_id)?.entries_open} />
        )) : <Empty text={today.loading ? t('common.loading') : t('home.noToday')} />}
      </Section>
      <ErrorText error={today.error} />
    </>
  );

  const nextRaces = (
    <>
      <Section title={t('home.upcoming')}
               action={<Button small kind="dark" icon="calendar-outline" label={t('tabs.calendar')} onPress={() => router.navigate('/calendar')} />}>
        {upcoming.length ? upcoming.map((r, i) => (
          <RaceRow key={r.race_id} r={r} last={i === upcoming.length - 1} leagueId={id} />
        )) : <Empty text={calendar.loading ? t('common.loading') : t('home.noUpcoming')} />}
      </Section>
      <ErrorText error={calendar.error} />
    </>
  );

  const latestNews = (
    <>
      {/* noticias: los últimos movimientos de la liga */}
      <Section title={t('news.title')}
               action={wide ? <Button small kind="dark" icon="time-outline" label={t('moves.history')} onPress={() => router.push('/moves')} /> : undefined}>
        {news.data?.length ? news.data.map((m, i) => (
          <MoveRow key={m.id} m={m} last={i === news.data!.length - 1} myId={me?.member_id} />
        )) : <Empty text={news.loading ? t('common.loading') : t('moves.empty')} />}
      </Section>
    </>
  );

  const topRiders = (
    <>
      <Section title={t('home.topRiders')}
               action={<Button small kind="dark" icon="bar-chart-outline" label={t('ranking.title')} onPress={() => router.push('/ranking')} />}>
        {top.data?.length ? top.data.map((r, i) => (
          <Row key={r.rider_id} onPress={() => router.push(`/rider/${r.rider_id}`)} last={i === top.data!.length - 1}>
            <Txt variant="number" style={{ width: 20, color: colors.inkSoft }}>{i + 1}</Txt>
            <RiderAvatar url={r.photo_url} name={r.name} team={r.pro_team} />
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <RiderName name={r.name} />
                <Flag code={r.nationality} />
              </View>
              <Txt variant="small" numberOfLines={1}>
                {r.pro_team ?? t('rider.noTeam')} · {r.is_mine ? t('rider.yours') : r.owner_team ?? t('rider.free')}
              </Txt>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Txt variant="number">{points(r.season_points)}</Txt>
              <Txt variant="small">{moneyShort(r.market_value)}</Txt>
            </View>
          </Row>
        )) : <Empty text={top.loading ? t('common.loading') : t('home.noRiders')} />}
      </Section>
      <ErrorText error={top.error} />
    </>
  );

  // en el ordenador, las noticias van primero y no salen los mejores ciclistas: el ranking está en el menú lateral
  return (
    <Screen onRefresh={reload} refreshing={today.loading} adSpace>
      {summary}
      {wide ? latestNews : null}
      {todayRaces}
      {nextRaces}
      {wide ? null : <>{latestNews}{topRiders}</>}
    </Screen>
  );
}

function StageRow({ s, last, entriesOpen }: { s: TodayRow; last: boolean; entriesOpen: boolean }) {
  // estado de la etapa: calculando puntos o la hora de salida (ya puntuada, nada: los puntos se ven en «puntuaciones»)
  const state = s.status === 'scored' ? null
    : s.status === 'finished' ? <MetaItem icon="hourglass-outline" text={t('home.scoring')} />
    : <MetaItem icon="time-outline" text={s.start_at ? time(s.start_at) : t('home.noSchedule')} />;
  return (
    <Row last={last}>
      <ColorBar category={s.category} name={s.race_name} style={styles.swatch} />
      {/* bandera en una columna fija, a la altura del nombre: todas alineadas */}
      <View style={styles.flagCol}><Flag code={s.country} /></View>
      {/* el nombre lleva a la página de la etapa */}
      <Pressable style={{ flex: 1 }} onPress={() => router.push(`/stage/${s.stage_id}`)} accessibilityRole="link">
        <Txt variant="lead" numberOfLines={1}>{s.race_name}</Txt>
        <MetaLine>
          <CategoryBadge code={s.category} stageRace={s.is_stage_race} name={s.race_name} />
          <MetaItem icon="flag-outline" text={stageLabel(s.is_stage_race, s.number, s.last_stage)} />
          <MetaItem icon="trending-up-outline" text={course(s.distance_km, s.vertical_m)} />
          {state}
        </MetaLine>
      </Pressable>
      {/* antes de la salida: inscribirse; en carrera: en curso; con los puntos ya calculados: puntuaciones */}
      {s.status === 'scored' ? (
        <Button small icon="list-outline" label={t('stage.scores')} onPress={() => router.push(`/stage/${s.stage_id}`)} />
      ) : entriesOpen ? (
        // inscribirse solo mientras la inscripción de la carrera siga abierta (en una vuelta, hasta la 1.ª etapa)
        <Button small icon="create-outline" label={t('race.enter')} onPress={() => router.push(`/race/${s.race_id}`)} />
      ) : (
        <Button small kind="dark" label={t('home.live')} onPress={() => router.push(`/stage/${s.stage_id}`)} />
      )}
    </Row>
  );
}

function RaceRow({ r, last, leagueId }: { r: CalendarRow; last: boolean; leagueId: string }) {
  // el nombre lleva a la página de la carrera (la de su primera etapa, que enseña todas)
  const [opening, setOpening] = useState(false);
  const openRace = () => {
    if (opening) return;
    setOpening(true);
    api.raceDetail(leagueId, r.race_id)
      .then((d) => { if (d.stages[0]) router.push(`/stage/${d.stages[0].stage_id}`); })
      .catch(() => router.push(`/race/${r.race_id}`))
      .finally(() => setOpening(false));
  };
  return (
    <Row last={last}>
      <ColorBar category={r.category} name={r.name} style={styles.swatch} />
      {/* bandera en una columna fija, a la altura del nombre: todas alineadas */}
      <View style={styles.flagCol}><Flag code={r.country} /></View>
      <Pressable style={{ flex: 1 }} onPress={openRace} accessibilityRole="link">
        <Txt variant="lead" numberOfLines={1}>{r.name}</Txt>
        <MetaLine>
          <CategoryBadge code={r.category} stageRace={r.is_stage_race} name={r.name} />
          <MetaItem icon="calendar-outline" text={dateRange(r.start_date, r.end_date)} />
          {r.my_entry_count
            ? <MetaItem icon="checkmark-circle" text={t('race.entered', { n: r.my_entry_count, max: r.max_entries })} color={colors.green} />
            : <MetaItem icon="ellipse-outline" text={t('race.notEntered')} />}
        </MetaLine>
      </Pressable>
      <Button small icon="create-outline" label={t('race.enter')} onPress={() => router.push(`/race/${r.race_id}`)} />
    </Row>
  );
}

const styles = themed(() => StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.m },
  warning: { color: colors.red, paddingHorizontal: space.l + 4, paddingTop: space.m },
  swatch: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  flagCol: { width: 18, alignSelf: 'flex-start', marginTop: 6 },     // 6 = (alto de línea 24 − bandera 12) / 2
}));
