import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Chip, Chips } from '@/components/Chips';
import { Dropdown, DropdownItem } from '@/components/Dropdown';
import { Flag } from '@/components/Flag';
import { RangeSlider } from '@/components/RangeSlider';
import { RiderName } from '@/components/RiderName';
import { RiderAvatar } from '@/components/RiderAvatar';
import { SearchField } from '@/components/SearchField';
import { BottomFill } from '@/components/Screen';
import { ErrorText } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { useNarrow, useWide } from '@/lib/layout';
import { moneyShort, percent, points } from '@/lib/format';
import type { RankingRow } from '@/lib/types';
import { cardShadow, colors, fonts, space, themed, type } from '@/theme';

// Propietario: todos, libres, míos, los de los demás jugadores o los de uno concreto (member_id)
type Owner = 'all' | 'free' | 'mine' | 'others' | string;

// Orden de la lista, de mayor a menor (o al revés). A igualdad se mantiene el del servidor: puntos de la temporada,
// valor y nombre
type Sort = 'points' | 'form' | 'price' | 'growth';
const SORTS: Record<Sort, (a: RankingRow, b: RankingRow, dir: 1 | -1) => number> = {
  points: (a, b, dir) => dir * (a.season_points - b.season_points),
  form: (a, b, dir) => dir * (a.points_15d - b.points_15d),
  price: (a, b, dir) => dir * (a.market_value - b.market_value),
  growth: byGrowth,
};
// los que hace 7 días aún no tenían valor, al final en los dos sentidos
function byGrowth(a: RankingRow, b: RankingRow, dir: 1 | -1) {
  if (a.growth_7d == null || b.growth_7d == null) return Number(a.growth_7d == null) - Number(b.growth_7d == null);
  return dir * (a.growth_7d - b.growth_7d);
}

// Escalones de la barra de valor: más finos en la zona barata, donde están la mayoría de los ciclistas.
// El último es "sin límite".
const VALUE_STEPS = [
  0, 30_000, 40_000, 50_000, 60_000, 80_000, 100_000, 120_000, 140_000, 160_000, 180_000, 200_000, 220_000,
  240_000, 260_000, 280_000, 300_000, 350_000, 400_000, 450_000, 500_000, 550_000, 600_000, 650_000, 700_000, 750_000, 875_000,
  1_000_000, 1_250_000, 1_500_000, 1_750_000, 2_000_000, 2_500_000, 3_000_000, 3_500_000, 4_000_000, 5_000_000,
  6_000_000, 7_000_000, 8_000_000, 9_000_000, Infinity,
];
const LAST_STEP = VALUE_STEPS.length - 1;

/** Todos los ciclistas por puntos de la temporada, con filtros de propietario y valor de mercado */
export default function Ranking() {
  const { leagueId } = useLeague();
  const id = leagueId ?? '';
  const { data, error, loading, reload } = useLoader(() => api.ranking(id), [id], !!leagueId);
  const [query, setQuery] = useState('');
  const [low, setLow] = useState(0);
  const [high, setHigh] = useState(LAST_STEP);
  // «otros jugadores» y el orden, solo en la web de escritorio (con la ventana estrecha no se aplican: no se ven)
  const wide = useWide();
  const [chosenOwner, setOwner] = useState<Owner>('all');
  const [picked, setPicked] = useState<string[]>([]);      // con «otros jugadores»: solo los de estos (vacío: todos)
  const [chosenSort, setSort] = useState<Sort>('points');
  const [chosenDesc, setDesc] = useState(true);
  const owner = !wide && chosenOwner === 'others' ? 'all' : chosenOwner;
  const sort = wide ? chosenSort : 'points';
  const desc = !wide || chosenDesc;
  // el puesto es el de la lista completa en el orden elegido, aunque se filtre
  const ranked = useMemo(() => [...(data ?? [])].sort((a, b) => SORTS[sort](a, b, desc ? -1 : 1))
    .map((r, i) => ({ ...r, rank: i + 1 })), [data, sort, desc]);

  const owners = useMemo(() => {
    const seen = new Map<string, string>();
    (data ?? []).forEach((r) => { if (r.owner_member_id && !r.is_mine) seen.set(r.owner_member_id, r.owner_team ?? ''); });
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1]));
  }, [data]);

  const rows = useMemo(() => {
    const q = normalize(query);
    const min = VALUE_STEPS[low];
    const max = VALUE_STEPS[high];
    return ranked.filter((r) =>
      (owner === 'all' || (owner === 'free' ? !r.owner_member_id : owner === 'mine' ? r.is_mine
        : owner === 'others' ? !!r.owner_member_id && !r.is_mine && (!picked.length || picked.includes(r.owner_member_id))
        : r.owner_member_id === owner))
      && r.market_value >= min && r.market_value <= max
      && (!q || normalize(r.name).includes(q) || normalize(r.pro_team ?? '').includes(q)));
  }, [ranked, query, owner, picked, low, high]);

  const ownerChips: [Owner, string][] = [['all', t('ranking.all')], ['free', t('ranking.free')], ['mine', t('ranking.mine')]];
  const sorts: [Sort, string][] = [
    ['points', t('ranking.sortPoints')], ['form', t('ranking.sortForm')], ['price', t('ranking.sortPrice')], ['growth', t('ranking.sortGrowth')],
  ];
  const togglePicked = (memberId: string) => {
    setOwner('others');
    setPicked(picked.includes(memberId) ? picked.filter((m) => m !== memberId) : [...picked, memberId]);
  };
  const pickedNames = owners.filter(([m]) => picked.includes(m)).map(([, name]) => name).join(', ');
  // pulsar el criterio ya elegido le da la vuelta; uno nuevo empieza de mayor a menor
  const pickSort = (next: Sort) => { setDesc(next === sort ? !desc : true); setSort(next); };
  const arrow = desc ? 'arrow-down' : 'arrow-up';

  const ownerFilter = (
    <View style={{ gap: space.xs, zIndex: 2 }}>
      <Txt variant="label">{t('ranking.owner')}</Txt>
      <View style={styles.line}>
        {ownerChips.map(([code, name]) => (
          <Chip key={code} text={name} on={owner === code} style={styles.third} onPress={() => { setOwner(code); setPicked([]); }} />
        ))}
      </View>
      <View style={[styles.line, { marginTop: space.xs }]}>
        <Chip text={t('ranking.others')} on={owner === 'others'} onPress={() => { setOwner('others'); setPicked([]); }} />
        <Dropdown text={pickedNames || t('ranking.choosePlayers')} label={t('ranking.others')} active={picked.length > 0}>
          {owners.map(([memberId, name]) => (
            <DropdownItem key={memberId} text={name} on={picked.includes(memberId)} onPress={() => togglePicked(memberId)}
                          icon={picked.includes(memberId) ? 'checkbox' : 'square-outline'} />
          ))}
        </Dropdown>
      </View>
    </View>
  );

  const sortFilter = (
    <View style={{ gap: space.xs, zIndex: 1 }}>
      <Txt variant="label">{t('ranking.sort')}</Txt>
      <View style={styles.line}>
        <Dropdown text={sorts.find(([code]) => code === sort)![1]} label={t('ranking.sort')}>
          {sorts.map(([code, name]) => (
            <DropdownItem key={code} text={name} on={code === sort} icon={code === sort ? arrow : undefined} onPress={() => pickSort(code)} />
          ))}
        </Dropdown>
        {/* la flecha, también fuera del menú: cambia entre mayor y menor de un toque */}
        <Pressable onPress={() => setDesc(!desc)} accessibilityRole="button" accessibilityLabel={t('ranking.sort')} style={styles.arrow}>
          <Ionicons name={arrow} size={18} color={colors.ink} />
        </Pressable>
      </View>
    </View>
  );

  const filters = (
          <View style={styles.filters}>
            <Txt variant="display">{wide ? t('admin.riders') : t('ranking.title')}</Txt>
            <SearchField value={query} onChangeText={setQuery} placeholder={t('ranking.search')} />
            {wide ? ownerFilter : (
              <Chips label={t('ranking.owner')} items={[...ownerChips, ...owners]} value={owner} onChange={setOwner} />
            )}
            <View style={{ gap: space.xs }}>
              <View style={styles.valueHead}>
                <Txt variant="label">{t('rider.marketValue')}</Txt>
                <Txt variant="label" style={{ color: colors.ink }}>
                  {low === 0 && high === LAST_STEP ? t('ranking.anyValue')
                    : high === LAST_STEP ? t('ranking.from', { amount: moneyShort(VALUE_STEPS[low]) })
                    : low === 0 ? t('ranking.upTo', { amount: moneyShort(VALUE_STEPS[high]) })
                    : `${moneyShort(VALUE_STEPS[low])} – ${moneyShort(VALUE_STEPS[high])}`}
                </Txt>
              </View>
              <RangeSlider steps={VALUE_STEPS.length} low={low} high={high} label={t('rider.marketValue')}
                           onChange={(l, h) => { setLow(l); setHigh(h); }} />
            </View>
            {wide ? sortFilter : null}
          </View>
  );

  return (
    <View style={[{ flex: 1, backgroundColor: colors.road }, wide && styles.wide]}>
      {wide ? <ScrollView style={{ width: 400, flexGrow: 0 }} keyboardShouldPersistTaps="handled">{filters}</ScrollView> : null}
      <FlatList
        style={{ flex: 1 }}
        data={rows}
        keyExtractor={(r) => String(r.rider_id)}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
        initialNumToRender={20}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1 }}
        // los filtros se desplazan con la lista: en pantallas bajas no tapan los ciclistas
        ListHeaderComponent={wide ? <View style={{ height: space.l }} /> : filters}
        ListFooterComponent={<><ErrorText error={error} /><BottomFill /></>}
        ListEmptyComponent={<Txt variant="small" style={{ padding: space.l, paddingHorizontal: space.l + 4 }}>
          {loading ? t('common.loading') : t('ranking.noMatch')}
        </Txt>}
        renderItem={({ item, index }) => <RankRow r={item} sort={sort} first={index === 0} last={index === rows.length - 1} />}
      />
    </View>
  );
}

function RankRow({ r, sort, first, last }: { r: RankingRow & { rank: number }; sort: Sort; first: boolean; last: boolean }) {
  const wide = useWide();
  const narrow = useNarrow();
  const growth = sort === 'growth';
  const owner = r.is_mine ? t('rider.yours') : r.owner_team ?? t('rider.free');
  return (
    <Pressable onPress={() => router.push(`/rider/${r.rider_id}`)} accessibilityRole="button"
               style={({ pressed }) => [styles.row, narrow && { gap: space.s }, first && styles.rowFirst, last && styles.rowLast,
                                        pressed && { backgroundColor: colors.road }]}>
      <Txt variant="number" style={[styles.rank, wide && { width: 36 }, narrow && { width: 24 }]}>{r.rank}</Txt>
      <RiderAvatar url={r.photo_url} name={r.name} team={r.pro_team} />
      <View style={{ flex: 1, gap: 2 }}>
        <View style={styles.nameLine}>
          <RiderName name={r.name} />
          <Flag code={r.nationality} />
        </View>
        <Txt variant="small" numberOfLines={1}>
          {/* en el móvil no cabe todo: primero el dueño, que es lo que cambia */}
          {narrow ? null : `${r.pro_team ?? t('rider.noTeam')} · `}
          <Txt variant="small" style={r.is_mine ? styles.mine : undefined}>{owner}</Txt>
          {narrow ? ` · ${r.pro_team ?? t('rider.noTeam')}` : null}
        </Txt>
      </View>
      {/* al ordenar por crecimiento o por forma, el dato por el que se ordena */}
      {growth || sort === 'form' ? (
        <View style={styles.metric}>
          <Txt variant="number" style={growth && r.growth_7d ? { color: r.growth_7d > 0 ? colors.green : colors.red } : undefined}>
            {growth ? percent(r.growth_7d) : points(r.points_15d)}
          </Txt>
          <Txt variant="small">{t('ranking.lastDays', { n: growth ? 7 : 15 })}</Txt>
        </View>
      ) : null}
      <View style={{ alignItems: 'flex-end', minWidth: narrow ? 0 : 90 }}>
        <Txt variant="number">{points(r.season_points)}</Txt>
        <Txt variant="small">{moneyShort(r.market_value)}</Txt>
      </View>
    </Pressable>
  );
}

function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

const styles = themed(() => StyleSheet.create({
  wide: { flexDirection: 'row', width: '100%', maxWidth: 1400, alignSelf: 'center', paddingHorizontal: space.s },
  filters: {
    margin: space.l, padding: space.l, gap: space.m, backgroundColor: colors.paper, borderRadius: 20, ...cardShadow,
  },
  // las filas forman una sola tarjeta: redondeada la primera por arriba y la última por abajo
  row: {
    flexDirection: 'row', alignItems: 'center', gap: space.m, paddingHorizontal: space.l, paddingVertical: space.m,
    marginHorizontal: space.l, backgroundColor: colors.paper,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line,
  },
  rowFirst: { borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  rowLast: { borderBottomLeftRadius: 16, borderBottomRightRadius: 16, borderBottomWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  third: { flex: 1, alignItems: 'center', paddingHorizontal: space.s },
  arrow: {
    width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line,
  },
  metric: { alignItems: 'flex-end', marginRight: space.s },
  rank: { width: 28, color: colors.inkSoft },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: space.s },
  valueHead: { flexDirection: 'row', justifyContent: 'space-between' },
  mine: { color: colors.green, fontFamily: fonts.bodyBold },
}));
