import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { HeroCard } from '@/components/Hero';
import { Input } from '@/components/Inputs';
import { DEFAULT_SETTINGS, LeagueSettingsForm } from '@/components/LeagueSettingsForm';
import { ActionSheet, AmountSheet, Sheet, type SheetAction } from '@/components/Modal';
import { MoveRow, moveText } from '@/components/MoveRow';
import { Screen } from '@/components/Screen';
import { Empty, ErrorText, Row, Section } from '@/components/Section';
import { showToast } from '@/components/Toast';
import { Txt } from '@/components/Txt';
import { useLeague } from '@/context/LeagueContext';
import { useLoader } from '@/hooks/useLoader';
import { t } from '@/i18n';
import { api } from '@/lib/api';
import { money, points } from '@/lib/format';
import { shareInvite } from '@/lib/invite';
import { resetTo } from '@/lib/nav';
import type { League, LeagueMember, LeagueMove } from '@/lib/types';
import { colors, space } from '@/theme';

/** Lo que se está dando o quitando, y a quién */
type Giving = { who: LeagueMember | 'all'; what: 'money' | 'points'; take?: boolean };

/** Gestión de la liga (solo administradores): jugadores, dinero, parámetros, invitación, traspasos y borrado */
export default function Gestion() {
  const { leagueId, me, refresh, selectLeague } = useLeague();
  const id = leagueId ?? '';
  const on = !!leagueId && !!me?.is_admin;
  const league = useLoader(() => api.league(id), [id], on);
  const members = useLoader(() => api.adminMembers(id), [id], on);
  const moves = useLoader(() => api.moves(id, null, 200), [id], on);
  const [member, setMember] = useState<LeagueMember | null>(null);       // menú de un jugador
  const [giving, setGiving] = useState<Giving | null>(null);
  const [kicking, setKicking] = useState<LeagueMember | null>(null);
  const [undoing, setUndoing] = useState<LeagueMove | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [allMoves, setAllMoves] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const lg = league.data;

  const reload = refresh;                  // vuelve a cargar todas las pantallas, también esta

  if (me && !me.is_admin) return <Screen size="medium"><Empty text={t('manage.onlyAdmins')} /></Screen>;

  const list = moves.data ?? [];
  const shown = allMoves ? list : list.slice(0, 8);

  return (
    <Screen onRefresh={reload} refreshing={league.loading || members.loading} size="medium">
      <HeroCard>
        <Txt variant="display">{t('manage.title')}</Txt>
        <Txt variant="small">{lg?.name ?? ''}</Txt>
      </HeroCard>
      <ErrorText error={league.error ?? members.error ?? moves.error} />

      <Section title={t('manage.players')}
               action={<Button small kind="secondary" label={t('manage.giveAll')} onPress={() => setGiving({ who: 'all', what: 'money' })} />}>
        {(members.data ?? []).map((m, i, all) => (
          <Row key={m.member_id} last={i === all.length - 1} onPress={() => setMember(m)}>
            <View style={{ flex: 1 }}>
              <Txt variant="lead" numberOfLines={1}>{m.team_name}</Txt>
              <Txt variant="small" numberOfLines={1}>
                {[m.display_name, m.is_owner ? t('manage.creator') : m.is_admin ? t('manage.admin') : null].filter(Boolean).join(' · ')}
              </Txt>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.inkSoft} />
          </Row>
        ))}
      </Section>

      {lg ? (
        <Section title={t('rules.params')}>
          <View style={{ padding: space.l }}>
            <LeagueSettingsForm
              key={lg.id}
              initial={{ ...DEFAULT_SETTINGS, ...pick(lg) }}
              initialName={lg.name}
              submitLabel={t('rules.save')}
              onSubmit={async (name, s) => {
                // el sistema de puntuación no se cambia: solo se envía lo que se puede editar
                await api.updateLeague(id, { ...pick(s), name });
                showToast(t('toast.leagueSaved'));
                reload();
              }}>
              <Txt variant="small" style={{ marginBottom: space.l }}>{t('manage.paramsHint')}</Txt>
            </LeagueSettingsForm>
          </View>
        </Section>
      ) : null}

      {lg ? (
        <Section title={t('rules.invitation')}>
          <View style={{ padding: space.l, gap: space.m }}>
            <Txt>{t('rules.code')} <Txt variant="number">{lg.invite_code}</Txt></Txt>
            <Button kind="secondary" label={t('home.shareInvite')} onPress={() => shareInvite(lg.name, lg.invite_code)} />
            <Button kind="quiet" label={t('rules.newCode')}
                    onPress={async () => {
                      setCodeError(null);
                      try { await api.regenerateCode(id); showToast(t('toast.newCode')); league.reload(); } catch (e) { setCodeError((e as Error).message); }
                    }} />
            <ErrorText error={codeError} />
          </View>
        </Section>
      ) : null}

      <Section title={t('moves.title')}>
        {shown.map((m, i) => (
          <MoveRow key={m.id} m={m} last={i === shown.length - 1 && list.length <= shown.length}
                   action={m.can_undo ? <Button small kind="danger" label={t('manage.undo')} onPress={() => setUndoing(m)} /> : undefined} />
        ))}
        {list.length > shown.length ? (
          <Button kind="quiet" label={t('manage.showAll')} onPress={() => setAllMoves(true)} />
        ) : null}
        {!list.length ? <Empty text={moves.loading ? t('common.loading') : t('moves.empty')} /> : null}
      </Section>

      {me?.is_owner ? (
        <Section title={t('manage.delete')}>
          <View style={{ padding: space.l, gap: space.m }}>
            <Txt>{t('manage.deleteHint')}</Txt>
            <Button kind="danger" label={t('manage.delete')} onPress={() => setDeleting(true)} />
          </View>
        </Section>
      ) : null}

      <ActionSheet visible={!!member} onClose={() => setMember(null)} title={member?.team_name ?? ''}
                   actions={member ? memberActions(member) : []} />

      <AmountSheet visible={!!giving} onClose={() => setGiving(null)} quick={false}
                   unit={giving?.what === 'points' ? t('fmt.points', { n: '' }).trim() : undefined}
                   initial={giving?.what === 'points' ? 100 : 1000000}
                   title={giveLabel(giving)} confirmLabel={giveLabel(giving)}
                   subtitle={!giving ? undefined : giving.who === 'all' ? t('manage.giveAllHint')
                     : giving.what === 'points' ? `${giving.who.team_name} · ${t('manage.pointsHint')}` : giving.who.team_name}
                   onConfirm={async (n) => {
                     if (!giving) return;
                     const amount = giving.take ? -n : n;
                     if (giving.who === 'all') await api.adminGiveMoney(id, (members.data ?? []).map((m) => m.member_id), amount);
                     else if (giving.what === 'money') await api.adminGiveMoney(id, [giving.who.member_id], amount);
                     else await api.adminGivePoints(id, giving.who.member_id, amount);
                   }}
                   done={(n) => {
                     const amount = giving?.what === 'points' ? points(n) : money(n);
                     if (!giving || giving.who === 'all') return t('manage.moneySentAll', { amount });
                     return t(giving.take ? 'manage.taken' : 'manage.moneySent', { amount, team: giving.who.team_name });
                   }}
                   onDone={reload} />

      <ActionSheet visible={!!kicking} onClose={() => setKicking(null)} title={kicking?.team_name ?? ''} subtitle={t('manage.kickHint')}
                   onDone={reload}
                   actions={kicking ? [{ label: t('manage.kick'), kind: 'danger', done: t('manage.kicked', { team: kicking.team_name }),
                                         onPress: () => api.adminKickMember(id, kicking.member_id) }] : []} />

      <ActionSheet visible={!!undoing} onClose={() => setUndoing(null)} title={t('manage.undoTitle')}
                   subtitle={undoing ? `${moveText(undoing)} · ${money(undoing.amount)}` : undefined} onDone={reload}
                   actions={undoing ? [{ label: t('manage.undoTitle'), kind: 'danger', hint: t('manage.undoHint'),
                                         done: t('manage.moveUndone'), onPress: () => api.adminUndoMove(id, undoing.id) }] : []} />

      <DeleteSheet visible={deleting} onClose={() => setDeleting(false)}
                   onDelete={async () => {
                     await api.adminDeleteLeague(id);
                     showToast(t('manage.leagueDeleted'));
                     await selectLeague(null);
                     resetTo('/leagues');
                   }} />
    </Screen>
  );

  function memberActions(m: LeagueMember): SheetAction[] {
    // se abre otra hoja al cerrarse esta: en el iPhone no pueden estar las dos a la vez
    const next = (open: () => void) => () => { setTimeout(open, 350); };
    const give = (icon: SheetAction['icon'], g: Omit<Giving, 'who'>): SheetAction => {
      const giving_ = { ...g, who: m };
      return { label: giveLabel(giving_), icon, onPress: next(() => setGiving(giving_)) };
    };
    const list: SheetAction[] = [
      give('cash-outline', { what: 'money' }),
      give('remove-circle-outline', { what: 'money', take: true }),
      give('add-circle-outline', { what: 'points' }),
      give('remove-circle-outline', { what: 'points', take: true }),
    ];
    if (!m.is_admin) {
      list.push({ label: t('manage.makeAdmin'), icon: 'shield-checkmark-outline', detail: t('manage.makeAdminHint'),
                  done: t('manage.adminAdded', { team: m.team_name }),
                  onPress: async () => { await api.adminSetAdmin(id, m.member_id, true); reload(); } });
    } else if (!m.is_owner && me?.is_owner) {
      list.push({ label: t('manage.removeAdmin'), icon: 'shield-outline', done: t('manage.adminRemoved', { team: m.team_name }),
                  onPress: async () => { await api.adminSetAdmin(id, m.member_id, false); reload(); } });
    }
    // un administrador no puede expulsar a otro: solo el creador
    if (!m.is_me && !m.is_owner && (!m.is_admin || me?.is_owner)) {
      list.push({ label: t('manage.kick'), icon: 'person-remove-outline', kind: 'danger', onPress: next(() => setKicking(m)) });
    }
    return list;
  }
}

function giveLabel(g: Giving | null): string {
  if (!g || g.who === 'all') return t('manage.giveAll');
  if (g.what === 'money') return t(g.take ? 'manage.takeMoney' : 'manage.giveMoney');
  return t(g.take ? 'manage.takePoints' : 'manage.givePoints');
}

/** Borrar la liga pide escribir la palabra de confirmación, como al eliminar la cuenta */
function DeleteSheet({ visible, onClose, onDelete }: { visible: boolean; onClose: () => void; onDelete: () => Promise<void> }) {
  const [word, setWord] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { setWord(''); setError(null); onClose(); };

  async function run() {
    setBusy(true);
    setError(null);
    try { await onDelete(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <Sheet visible={visible} onClose={close} title={t('manage.delete')}>
      <Txt style={{ marginBottom: space.m }}>{t('manage.deleteHint')}</Txt>
      <Input label={t('account.deleteConfirm', { word: t('account.deleteWord') })} value={word} onChangeText={setWord}
             autoCapitalize="characters" autoCorrect={false} />
      <ErrorText error={error} />
      <Button kind="danger" label={t('manage.delete')} onPress={run} busy={busy}
              disabled={word.trim().toUpperCase() !== t('account.deleteWord').toUpperCase()} />
      <Button label={t('common.cancel')} kind="quiet" onPress={close} style={{ marginTop: space.s }} />
    </Sheet>
  );
}

function pick({ max_riders, calendar_depth, market_size, market_hour, clauses_enabled, clause_max_paid, clause_max_received,
  clause_one_per_rival, payout_by_position, catch_up_enabled }: Pick<League,
  'max_riders' | 'calendar_depth' | 'market_size' | 'market_hour' | 'clauses_enabled' | 'clause_max_paid' | 'clause_max_received' |
  'clause_one_per_rival' | 'payout_by_position' | 'catch_up_enabled'>) {
  return {
    max_riders, calendar_depth, market_size, market_hour, clauses_enabled,
    clause_max_paid: clause_max_paid ?? null, clause_max_received: clause_max_received ?? null,
    clause_one_per_rival: clause_one_per_rival ?? false,
    payout_by_position: payout_by_position ?? [], catch_up_enabled: catch_up_enabled ?? false,
  };
}
