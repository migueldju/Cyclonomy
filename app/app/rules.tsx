import { router } from 'expo-router';
import { View } from 'react-native';
import { HeroCard } from '@/components/Hero';
import { Button } from '@/components/Button';
import { CATCH_UP_PER_POINT, depthHint, depthOptions } from '@/components/LeagueSettingsForm';
import { Screen } from '@/components/Screen';
import { ScoringGroups, schemeLabel, schemeOf } from '@/components/ScoringSystems';
import { ErrorText, Row, Section } from '@/components/Section';
import { Txt } from '@/components/Txt';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { money, ordinal } from '@/lib/format';
import { space } from '@/theme';

const rules = () => [1, 2, 3, 4, 5, 6, 7, 10, 8, 9].map((n) => t(`rules.r${n}` as 'rules.r1'));

export default function Normativa() {
  const { leagueId, me } = useLeague();
  const id = leagueId ?? '';
  const league = useLoader(() => api.league(id), [id], !!leagueId);
  const cats = useLoader(() => api.categories());
  const lg = league.data;

  return (
    <Screen onRefresh={league.reload} refreshing={league.loading} size="medium">
      <HeroCard>
        <Txt variant="display">{t('home.rules')}</Txt>
        <Txt variant="small">{lg?.name ?? ''}</Txt>
      </HeroCard>
      <ErrorText error={league.error} />

      {lg ? (
        <Section title={t('rules.params')}
                 action={me?.is_admin ? <Button small kind="secondary" label={t('manage.title')} onPress={() => router.push('/manage')} /> : undefined}>
          <Param label={t('scoring.title')} value={schemeLabel(lg.scoring_system)} />
          <Param label={t('settings.maxRiders')} value={String(lg.max_riders)} />
          <Param label={t('tabs.calendar')} value={depthOptions().find((o) => o.value === lg.calendar_depth)?.label ?? ''}
                 hint={depthHint(lg.calendar_depth)} />
          <Param label={t('tabs.market')} value={t('rules.marketValue', { n: lg.market_size, hour: `${String(lg.market_hour).padStart(2, '0')}:00` })} />
          <Param label={t('settings.clauses')} value={lg.clauses_enabled ? t('rules.on') : t('rules.off')}
                 hint={lg.clauses_enabled ? [
                   lg.clause_max_paid ? `${t('settings.clauseMaxPaid')}: ${lg.clause_max_paid}` : null,
                   lg.clause_max_received ? `${t('settings.clauseMaxReceived')}: ${lg.clause_max_received}` : null,
                   lg.clause_one_per_rival ? t('settings.clauseOnePerRival') : null,
                 ].filter(Boolean).join('\n') : undefined} />
          <Param label={t('settings.payout')} value={t('rules.perPoint', { amount: money(lg.payout_per_point) })}
                 hint={t('rules.paidMondays', { text: t('rules.perPoint', { amount: money(lg.payout_per_point) }) })}
                 last={!lg.payout_by_position?.length && !lg.catch_up_enabled} />
          {lg.payout_by_position?.length ? (
            <Param label={t('settings.prizes')} value={lg.payout_by_position.map((v, i) => `${ordinal(i + 1)} ${money(v)}`.replace(/ /g, '\u00a0')).join(' · ')}
                   hint={t('settings.prizesHint')} last={!lg.catch_up_enabled} />
          ) : null}
          {lg.catch_up_enabled ? (
            <Param label={t('settings.catchUp')} value={t('rules.perPoint', { amount: money(CATCH_UP_PER_POINT) })}
                   hint={t('settings.catchUpHint', { amount: money(CATCH_UP_PER_POINT) })} last />
          ) : null}
        </Section>
      ) : null}

      <Section title={t('rules.title')}>
        {rules().map((r, i, all) => (
          <Row key={i} last={i === all.length - 1}><Txt style={{ flex: 1 }}>{r}</Txt></Row>
        ))}
      </Section>

      <Section title={t('rules.pointsByCategory')}>
        {lg ? <ScoringGroups scheme={schemeOf(lg.scoring_system, lg.wt_split)} cats={cats.data ?? []} depth={lg.calendar_depth} races={false} /> : null}
      </Section>
    </Screen>
  );
}

function Param({ label, value, hint, last }: { label: string; value: string; hint?: string; last?: boolean }) {
  return (
    <Row last={last}>
      <View style={{ flex: 1 }}>
        <Txt variant="small">{label}</Txt>
        <Txt variant="lead">{value}</Txt>
        {hint ? <Txt variant="small">{hint}</Txt> : null}
      </View>
    </Row>
  );
}
