import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { HeroCard, StatTile, StatTiles } from '@/components/Hero';
import { InfoButton } from '@/components/Info';
import { Flag } from '@/components/Flag';
import { ActionSheet, AmountSheet } from '@/components/Modal';
import { RiderRow, riderTags } from '@/components/RiderRow';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, ListSection } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { ValueChart } from '@/components/ValueChart';
import { UserAvatar } from '@/components/UserAvatar';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { money, moneyShort, ordinal, points } from '@/lib/format';
import { LEGAL } from '@/lib/links';
import type { RosterRow } from '@/lib/types';
import { cardShadow, colors, space, themed } from '@/theme';

/** Plantilla de otro jugador: desde aquí se hacen ofertas y se pagan cláusulas */
export default function Jugador() {
  const { memberId } = useLocalSearchParams<{ memberId: string }>();
  const { leagueId, me, refresh } = useLeague();
  const id = leagueId ?? '';
  const roster = useLoader(() => api.roster(id, memberId), [id, memberId], !!leagueId);
  const standings = useLoader(() => api.standings(id), [id], !!leagueId);
  const [picked, setPicked] = useState<RosterRow | null>(null);
  const [offering, setOffering] = useState<RosterRow | null>(null);
  const [chart, setChart] = useState(false);          // gráfica del valor, al tocar su baldosa
  useEffect(() => { setChart(false); }, [picked?.ownership_id]);
  const player = standings.data?.find((s) => s.member_id === memberId);
  const rows = roster.data ?? [];
  const done = () => { roster.reload(); refresh(); };

  return (
    <Screen onRefresh={roster.reload} refreshing={roster.loading}>
      <HeroCard style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
            <Txt variant="display" style={{ flexShrink: 1 }}>{player?.team_name ?? ''}</Txt>
            <Flag code={player?.country} height={16} />
          </View>
          <Txt variant="small">
            {player ? `${ordinal(player.pos)} · ${points(player.points_total)} · ${t('standings.squadValue', { amount: moneyShort(player.team_value) })}` : ''}
          </Txt>
        </View>
        {/* la foto de perfil del jugador; si no tiene, un ciclista genérico */}
        {player ? <UserAvatar url={player.avatar_url} name={player.team_name} size={64} label={t('player.crest', { team: player.team_name })} /> : null}
      </HeroCard>
      <ListSection style={{ marginTop: space.l }} items={rows}
                   empty={<Empty text={roster.loading ? t('common.loading') : t('player.noRiders')} />}
                   render={(r, last) => (
          <RiderRow key={r.ownership_id} name={r.rider_name} team={r.pro_team}
                    photo={r.photo_url} nationality={r.nationality}
                    tags={riderTags({ status: r.status, locked: r.locked, locked_next: r.locked_next })}
                    value={r.market_value}
                    pointsBox={points(r.season_points)}
                    trend={r.trend ?? 0}
                    detail={t('squad.clause', { amount: moneyShort(r.clause) })} onPress={() => setPicked(r)} last={last} />
        )} />
      <ErrorText error={roster.error} />
      {/* nombres y fotos los pone cada jugador: cualquiera puede avisar de los que incumplen las normas */}
      {player && me && me.member_id !== memberId ? (
        <Pressable accessibilityRole="link" hitSlop={8} style={styles.report}
                   onPress={() => Linking.openURL(`mailto:${LEGAL.email}?subject=${encodeURIComponent(t('player.report'))}&body=${encodeURIComponent(`${player.team_name} (${memberId})\n\n`)}`)}>
          <Txt variant="small" style={{ textDecorationLine: 'underline' }}>{t('player.report')}</Txt>
        </Pressable>
      ) : null}

      <ActionSheet
        visible={!!picked}
        onClose={() => setPicked(null)}
        title={picked?.rider_name ?? ''}
        onTitlePress={picked ? () => router.push(`/rider/${picked.rider_id}`) : undefined}
        // sin frases: las cifras en baldosas, las acciones con icono y la explicación en «Cómo funciona»
        subtitle={picked ? (picked.transferable ? (picked.locked ? t('player.lockedClause') : undefined)
          : t('player.pendingTransfer')) : undefined}
        // la gráfica del valor, en el hueco libre sobre la hoja
        above={picked && chart ? (
          <View style={styles.chart}><ValueHistory leagueId={id} riderId={picked.rider_id} /></View>
        ) : undefined}
        header={picked ? (
          <StatTiles style={{ marginBottom: space.m }}>
            <StatTile label={t('rider.marketValue')} value={moneyShort(picked.market_value)} icon="trending-up-outline"
                      onPress={() => setChart((c) => !c)} open={chart} />
            <StatTile label={t('rider.clause')} value={moneyShort(picked.clause)}
                      icon={picked.locked ? 'lock-closed-outline' : 'flash-outline'} />
            <StatTile wide label={t('rider.seasonPoints')} value={points(picked.season_points)} icon="podium-outline" />
          </StatTiles>
        ) : null}
        actions={picked?.transferable ? [
          // blindado: no se puede pagar su cláusula hasta que acabe la semana
          ...(picked.locked ? [] : [{ icon: 'flash-outline' as const, kind: 'primary' as const, label: t('player.payClause', { amount: moneyShort(picked.clause) }),
            onPress: () => api.payClause(picked.ownership_id),
            done: t('toast.clausePaid', { name: picked.rider_name }) }]),
          { icon: 'pricetag-outline' as const, label: t('player.makeOffer'),
            onPress: () => { const p = picked; setTimeout(() => setOffering(p), 350); } },
        ] : []}
        footer={picked?.transferable ? (
          <InfoButton title={picked.rider_name} items={[t('player.payClauseHint'), t('player.makeOfferHint'), t('rules.r7')]} />
        ) : undefined}
        onDone={done}
      />
      <AmountSheet
        visible={!!offering}
        onClose={() => setOffering(null)}
        title={offering ? t('player.offerFor', { name: offering.rider_name }) : ''}
        onTitlePress={offering ? () => router.push(`/rider/${offering.rider_id}`) : undefined}
        chips={offering ? [{ icon: 'trending-up-outline' as const, text: money(offering.market_value) },
                           { icon: 'time-outline' as const, text: '48 h' }] : undefined}
        initial={offering?.market_value}
        confirmLabel={t('player.sendOffer')}
        onConfirm={(amount) => api.makeOffer(offering!.ownership_id, amount)}
        done={(amount) => t('toast.offerSent', { name: offering!.rider_name, amount: money(amount) })}
        onDone={done}
      />
    </Screen>
  );
}

/** Evolución del valor de un ciclista (se pide al abrirla) */
function ValueHistory({ leagueId, riderId }: { leagueId: string; riderId: number }) {
  const detail = useLoader(() => api.rider(leagueId, riderId), [leagueId, riderId]);
  if (detail.error) return <ErrorText error={detail.error} />;
  if (!detail.data) return <Txt variant="small" style={{ padding: space.l }}>{t('common.loading')}</Txt>;
  return <ValueChart points={detail.data.values} />;
}

const styles = themed(() => StyleSheet.create({
  report: { alignSelf: 'center', marginTop: space.xl },
  chart: { minHeight: 150, backgroundColor: colors.paper, borderRadius: 20, overflow: 'hidden', ...cardShadow },
}));
