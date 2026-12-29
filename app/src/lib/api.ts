import { supabase } from './supabase';
import type { Profile } from './gpx';
import type { CalendarRow, PendingLoad, Category, EntryData, League, LeagueMember, LeagueMove, LeagueSettings, MarketRow, Me, MyLeague, OfferRow, RaceDetail, RaceEntries, RankingRow, RiderDetail, RosterRow, ScoringGroup, ScoringScheme, StageScores, StandingRow, TodayRow } from './types';

// Todas las escrituras pasan por funciones de Postgres que validan las reglas del juego.
// Si una regla no se cumple, la función lanza un error con un mensaje para el jugador.
async function rpc<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

async function select<T>(query: PromiseLike<{ data: unknown; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return data as T;
}

export const api = {
  // ligas
  myLeagues: () => rpc<MyLeague[]>('my_leagues'),
  createLeague: (name: string, teamName: string, settings: LeagueSettings, country: string) =>
    rpc<string>('create_league', { p_name: name, p_team_name: teamName, p_settings: settings, p_country: country }),
  joinLeague: (code: string, teamName: string, country: string) =>
    rpc<string>('join_league', { p_code: code, p_team_name: teamName, p_country: country }),
  // la liga de un código de invitación, solo si ya soy miembro (las demás no se pueden leer): null si no lo soy
  myLeagueByCode: (code: string) =>
    select<{ id: string; name: string } | null>(supabase.from('league').select('id, name').eq('invite_code', code).maybeSingle()),
  league: (leagueId: string) => select<League>(supabase.from('league').select('*').eq('id', leagueId).single()),
  updateLeague: (leagueId: string, settings: LeagueSettings) =>
    rpc<void>('update_league_settings', { p_league: leagueId, p_settings: settings }),
  regenerateCode: (leagueId: string) => rpc<string>('regenerate_invite_code', { p_league: leagueId }),
  // gestión de la liga (sus administradores)
  adminMembers: (leagueId: string) => rpc<LeagueMember[]>('admin_members', { p_league: leagueId }),
  adminSetAdmin: (leagueId: string, memberId: string, admin: boolean) =>
    rpc<void>('admin_set_admin', { p_league: leagueId, p_member: memberId, p_admin: admin }),
  adminGiveMoney: (leagueId: string, memberIds: string[], amount: number) =>
    rpc<number>('admin_give_money', { p_league: leagueId, p_members: memberIds, p_amount: amount }),
  adminGivePoints: (leagueId: string, memberId: string, points: number) =>
    rpc<void>('admin_give_points', { p_league: leagueId, p_member: memberId, p_points: points }),
  adminUndoMove: (leagueId: string, moveId: number) => rpc<void>('admin_undo_move', { p_league: leagueId, p_move: moveId }),
  adminKickMember: (leagueId: string, memberId: string) =>
    rpc<void>('admin_kick_member', { p_league: leagueId, p_member: memberId }),
  adminDeleteLeague: (leagueId: string) => rpc<void>('admin_delete_league', { p_league: leagueId }),
  renameTeam: (leagueId: string, name: string) => rpc<void>('rename_team', { p_league: leagueId, p_team_name: name }),
  updateProfile: (displayName: string | null, avatarUrl: string | null) =>
    rpc<void>('update_profile', { p_display_name: displayName, p_avatar_url: avatarUrl }),
  deleteAccount: () => rpc<void>('delete_my_account'),

  // lecturas
  gameNow: () => rpc<string>('get_game_now'),
  me: (leagueId: string) => rpc<Me>('get_me', { p_league: leagueId }),
  standings: (leagueId: string) => rpc<StandingRow[]>('get_standings', { p_league: leagueId }),
  roster: (leagueId: string, memberId?: string) =>
    rpc<RosterRow[]>('get_roster', memberId ? { p_league: leagueId, p_member: memberId } : { p_league: leagueId }),
  market: (leagueId: string) => rpc<MarketRow[]>('get_market', { p_league: leagueId }),
  moves: (leagueId: string, memberId?: string | null, limit = 50) =>
    rpc<LeagueMove[]>('get_league_moves', { p_league: leagueId, p_member: memberId ?? null, p_limit: limit }),
  offers: (leagueId: string) => rpc<OfferRow[]>('get_offers', { p_league: leagueId }),
  calendar: (leagueId: string) => rpc<CalendarRow[]>('get_calendar', { p_league: leagueId }),
  today: (leagueId: string) => rpc<TodayRow[]>('get_today', { p_league: leagueId }),
  // part: 'stage' solo lo de la etapa; 'final' solo las clasificaciones finales de la vuelta; sin part, todo
  stageScores: (leagueId: string, stageId: number, part?: 'stage' | 'final') =>
    rpc<StageScores>('get_stage_scores', { p_league: leagueId, p_stage: stageId, p_part: part ?? null }),
  raceEntries: (leagueId: string, stageId: number) =>
    rpc<RaceEntries>('get_race_entries', { p_league: leagueId, p_stage: stageId }),
  stageProfile: (stageId: number) => rpc<Profile | null>('stage_profile', { p_stage: stageId }),
  raceProfileStages: (raceId: number) => rpc<number[]>('race_profile_stages', { p_race: raceId }),
  adminSaveStageProfile: (stageId: number, p: Profile) =>
    rpc<void>('admin_save_stage_profile', { p_stage: stageId, p_step_m: p.step_m, p_elev: p.elev, p_total_km: p.total_km,
                                            p_gain_m: p.gain_m }),
  adminDeleteStageProfile: (stageId: number) => rpc<void>('admin_delete_stage_profile', { p_stage: stageId }),
  raceDetail: (leagueId: string, raceId: number) =>
    rpc<RaceDetail>('get_race_detail', { p_league: leagueId, p_race: raceId }),
  ranking: (leagueId: string, limit?: number) =>
    rpc<RankingRow[]>('get_ranking', limit ? { p_league: leagueId, p_limit: limit } : { p_league: leagueId }),
  rider: (leagueId: string, riderId: number) => rpc<RiderDetail>('get_rider', { p_league: leagueId, p_rider: riderId }),
  entry: (leagueId: string, raceId: number) => rpc<EntryData>('get_entry', { p_league: leagueId, p_race: raceId }),
  categories: () => select<Category[]>(supabase.from('race_category').select('*').order('depth_level')),
  scoringSystems: () => rpc<Record<ScoringScheme, ScoringGroup[]>>('get_scoring_systems'),

  // mercado y plantilla
  placeBid: (listingId: number, amount: number) => rpc<void>('place_bid', { p_listing: listingId, p_amount: amount }),
  cancelBid: (listingId: number) => rpc<void>('cancel_bid', { p_listing: listingId }),
  setClause: (ownershipId: number, amount: number) =>
    rpc<number>('set_clause', { p_ownership: ownershipId, p_amount: amount }),
  payClause: (ownershipId: number) => rpc<void>('pay_clause', { p_ownership: ownershipId }),
  lockRider: (ownershipId: number) => rpc<string>('lock_rider', { p_ownership: ownershipId }),
  setForSale: (ownershipId: number, forSale: boolean) =>
    rpc<void>('set_for_sale', { p_ownership: ownershipId, p_for_sale: forSale }),
  acceptGameOffer: (offerId: number) => rpc<void>('accept_game_offer', { p_offer: offerId }),
  makeOffer: (ownershipId: number, amount: number) => rpc<number>('make_offer', { p_ownership: ownershipId, p_amount: amount }),
  respondOffer: (offerId: number, accept: boolean) => rpc<void>('respond_offer', { p_offer: offerId, p_accept: accept }),
  cancelOffer: (offerId: number) => rpc<void>('cancel_offer', { p_offer: offerId }),
  saveEntry: (leagueId: string, raceId: number, riderIds: number[]) =>
    rpc<void>('save_entry', { p_league: leagueId, p_race: raceId, p_riders: riderIds }),

  // administración de la app (carga manual de datos)
  isAppAdmin: () => rpc<boolean>('is_app_admin'),
  adminLoadStartlist: (raceId: number, slugs: string[]) =>
    rpc<number>('admin_load_startlist', { p_race: raceId, p_slugs: slugs }),
  adminLoadResults: (stageId: number, kind: string, slugs: string[]) =>
    rpc<number>('admin_load_results', { p_stage: stageId, p_kind: kind, p_slugs: slugs }),
  // carga asistida: lo pendiente y guardar lo leído de las páginas de PCS
  adminPendingLoads: () => rpc<PendingLoad[]>('admin_pending_loads'),
  adminSaveStageInfo: (stageId: number, startTime: string | null, distanceKm: number | null, verticalM: number | null,
                       finishTime: string | null = null) =>
    rpc<void>('admin_save_stage_info', { p_stage: stageId, p_start_time: startTime, p_distance: distanceKm, p_vertical: verticalM,
                                         p_finish_time: finishTime }),
  adminSaveStartlist: (raceId: number, rows: unknown[]) =>
    rpc<{ riders: number; ours: number; lineup: boolean }>('admin_save_startlist', { p_race: raceId, p_rows: rows }),
  adminSaveResults: (stageId: number, kind: string, rows: unknown[]) =>
    rpc<{ riders: number; ours: number; scored: boolean }>('admin_save_results', { p_stage: stageId, p_kind: kind, p_rows: rows }),
};
