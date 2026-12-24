import Ionicons from '@expo/vector-icons/Ionicons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { HeroCard, StatTile, StatTiles } from '@/components/Hero';
import { InfoButton } from '@/components/Info';
import { RiderRow, riderTags } from '@/components/RiderRow';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, ListSection } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { moneyShort, points } from '@/lib/format';
import { colors, fonts, space } from '@/theme';

/** Puntos que se enseñan de cada ciclista: los de toda la temporada o los que ha dado a tu equipo */
type PointsMode = 'season' | 'team';
const MODE_KEY = 'cyclonomy:squad_points';

export default function Plantilla() {
  const { leagueId, me, refresh } = useLeague();
  const id = leagueId ?? '';
  const roster = useLoader(() => api.roster(id), [id], !!leagueId);
  const [mode, setMode] = useState<PointsMode>('season');
  useEffect(() => {
    AsyncStorage.getItem(MODE_KEY).then((v) => { if (v === 'team') setMode(v); }).catch(() => undefined);
  }, []);
  const changeMode = (m: PointsMode) => {
    setMode(m);
    AsyncStorage.setItem(MODE_KEY, m).catch(() => undefined);
  };
  const done = () => { roster.reload(); refresh(); };

  const rows = roster.data ?? [];
  const totalPoints = rows.filter((r) => r.status !== 'leaving').reduce((a, r) => a + r.league_points, 0);

  return (
    <Screen onRefresh={done} refreshing={roster.loading}>
      <HeroCard>
        <StatTiles>
          <StatTile label={t('squad.value')} value={moneyShort(me?.team_value)} />
          <StatTile label={t('squad.points')} value={points(totalPoints)} />
          <StatTile label={t('admin.riders')} value={me ? `${me.roster_count}/${me.max_riders}` : '—'} />
          <StatTile label={t('squad.balance')} value={moneyShort(me?.balance)} color={(me?.balance ?? 0) < 0 ? colors.red : colors.green} />
        </StatTiles>
        <InfoButton title={t('tabs.squad')} style={{ marginTop: space.m }}
                    items={[t('rules.r5'), t('rules.r10'), t('rules.r6')]} />
      </HeroCard>
      {/* qué puntos se enseñan, al pie del hueco que separa las cifras de la lista */}
      <View style={{ height: 58, marginTop: space.l, marginHorizontal: space.l + 4, justifyContent: 'flex-end' }}>
        <Pressable onPress={() => changeMode(mode === 'team' ? 'season' : 'team')} accessibilityRole="button" hitSlop={10}
                   style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-end' }, pressed && { opacity: 0.6 }]}>
          <Txt style={{ fontFamily: fonts.bodyMedium }}>{t(mode === 'team' ? 'squad.ptsTeam' : 'squad.ptsSeason')}</Txt>
          <Ionicons name="chevron-forward" size={16} color={colors.ink} />
        </Pressable>
      </View>

      <ListSection style={{ marginTop: space.s }} items={rows}
                   empty={<Empty text={roster.loading ? t('common.loading') : t('squad.empty')} />}
                   render={(r, last) => (
          <RiderRow
            key={r.ownership_id}
            name={r.rider_name}
            team={r.pro_team}
            photo={r.photo_url}
            nationality={r.nationality}
            tags={riderTags({ ...r, gameOffer: r.game_offer_amount ? moneyShort(r.game_offer_amount) : null })}
            value={r.market_value}
            pointsBox={points(mode === 'team' ? r.league_points : r.season_points)}
            trend={r.trend ?? 0}
            detail={t('squad.clause', { amount: moneyShort(r.clause) })}
            onPress={() => router.push(`/rider/${r.rider_id}`)}
            last={last}
          />
        )} />
      <ErrorText error={roster.error} />
    </Screen>
  );
}
