import { useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { DetailScreenHeader } from '@/src/components/DetailScreenHeader';
import { ErrorState } from '@/src/components/ErrorState';
import { FavoriteButton } from '@/src/components/Favorite';
import { gameTime, type Game } from '@/src/components/MatchDay';
import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { ProfileForm, ProfileTabs } from '@/src/components/ProfileForm';
import { COLORS } from '@/src/constants/theme';
import {
  fetchGames, fetchPlayersByTeam, fetchStandings, fetchTeamLeaders, fetchTeamOverview,
  fetchTeamSchedule, formatDateForAPI, getChineseDate,
} from '@/src/services/api';
import { goBackOrReplace } from '@/src/utils/navigation';
import { getTeamImage } from '@/src/utils/teamImages';

const tabs = { overview: '概览', schedule: '赛程', players: '阵容' };
const groups = [
  { name: '场均', stats: [['avgPoints', '得分'], ['avgRebounds', '篮板'], ['avgAssists', '助攻']] },
  { name: '防守', stats: [['avgSteals', '抢断'], ['avgBlocks', '盖帽'], ['avgFouls', '犯规']] },
  { name: '出场', stats: [['gamesPlayed', '场次'], ['gamesStarted', '首发'], ['avgMinutes', '分钟']] },
  { name: '组织', stats: [['avgAssists', '助攻'], ['avgTurnovers', '失误'], ['assistTurnoverRatio', '助失比']] },
] as const;
type Column = typeof groups[number]['stats'][number][0];
type Player = { id: string; name: string; headshot?: string; jersey?: string; position?: string } & Partial<Record<Column, string>>;
type Team = { id: string; abbreviation: string; nameZhCN?: string; name: string; cityZhCN?: string; record?: string };
type Overview = { team: Team; players: Player[]; teamStats: Record<string, { value: string; rank?: number }> };
type Standing = Team & { wins: number; losses: number; playoffSeed: number };
type League = { seasonDisplayName: string; conferences: Record<string, { teams: Standing[] }> };
type Side = { homeAway: 'home' | 'away'; team: Team; score: number | null };
type Fixture = { id: string; date: string; competitions: {
  status: { type: { completed: boolean; description: string } }; competitors: Side[];
}[] };
type Leaders = Record<string, Record<string, Player & { mainStat: string }>>;
const measures = [
  ['avgPoints', '得分', 'offense', 'points'], ['avgRebounds', '篮板', 'defense', 'rebounds'],
  ['avgAssists', '助攻', 'offense', 'assists'], ['avgSteals', '抢断', 'defense', 'steals'],
  ['avgBlocks', '盖帽', 'defense', 'blocks'], ['fieldGoalPct', '投篮', 'offense', 'fieldGoalPct'],
  ['threePointPct', '三分'], ['freeThrowPct', '罚球'], ['avgTurnovers', '失误'],
];
const dateFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' });
const timeFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function fixtures(events: Fixture[], id: string, teams: Standing[], today: Game[]) {
  return events.flatMap(event => {
    const game = event.competitions[0];
    const self = game?.competitors.find(c => String(c.team.id) === id);
    const other = game?.competitors.find(c => String(c.team.id) !== id);
    if (!self || !other) return [];
    const opponent = teams.find(t => String(t.id) === String(other.team.id));
    const home = self.homeAway === 'home';
    const latest = today.find(g => String(g.gameId) === String(event.id));
    const live = !game.status.type.completed && latest?.gameStatus === 2;
    const final = game.status.type.completed || latest?.gameStatus === 3;
    const current = latest && (latest.gameStatus === 3 || live) ? latest : null;
    const ours = current ? (home ? current.homeTeam : current.awayTeam).score : self.score;
    const theirs = current ? (home ? current.awayTeam : current.homeTeam).score : other.score;
    const known = ours != null && theirs != null && (live || final);
    const date = new Date(event.date);
    const delayed = latest?.gameStatus === 6 || /postponed|delayed/i.test(game.status.type.description);
    return [{
      id: event.id, start: date.getTime(), date: dateFormat.format(date), time: timeFormat.format(date),
      opponent: other.team.abbreviation, name: opponent?.nameZhCN || other.team.abbreviation,
      venue: home ? '主' : '客', final, live, delayed,
      period: live ? gameTime(latest) : null,
      margin: known && final ? ours - theirs : null,
      score: known ? `${ours}–${theirs}` : null,
    }];
  }).sort((a, b) => a.start - b.start);
}
type Match = ReturnType<typeof fixtures>[number];

function Roster({ players }: { players: Player[] }) {
  const router = useRouter();
  const [group, setGroup] = useState(0);
  const [sort, setSort] = useState<Column>('avgPoints');
  const columns = groups[group].stats;
  const sorted = [...players].sort((a, b) =>
    (Number.parseFloat(b[sort] ?? '') || 0) - (Number.parseFloat(a[sort] ?? '') || 0));
  return <>
    <View style={s.options}>
      {groups.map((item, i) => <TouchableOpacity key={item.name} style={s.option} accessibilityRole="button"
        accessibilityState={{ selected: group === i }} onPress={() => { setGroup(i); setSort(item.stats[0][0]); }}>
        <Text style={[s.choice, group === i && s.selected]}>{item.name}</Text>
      </TouchableOpacity>)}
    </View>
    <View style={s.row}>
      <Text style={[s.caption, s.grow]}>{players.length} 人</Text>
      {columns.map(([key, label]) => <TouchableOpacity key={key} style={[s.column, s.target]}
        accessibilityRole="button" accessibilityLabel={`按${label}排序`} onPress={() => setSort(key)}>
        <Text style={[s.caption, sort === key && s.selected]}>{label}{sort === key ? '↓' : ''}</Text>
      </TouchableOpacity>)}
    </View>
    {sorted.map(p => <TouchableOpacity key={p.id} style={[s.row, s.rule, s.player]} accessibilityRole="button"
      onPress={() => router.push(`/player/${p.id}`)}>
      <PlayerPortrait id={p.id} uri={p.headshot} style={s.face} />
      <View style={s.grow}>
        <Text style={s.name} numberOfLines={2}>{p.name}</Text>
        <Text style={s.caption}>{[p.jersey && '#' + p.jersey, p.position].filter(Boolean).join('  ·  ')}</Text>
      </View>
      {columns.map(([key]) => <Text key={key} numberOfLines={1} adjustsFontSizeToFit
        style={[s.column, s.stat, key === sort && s.strong]}>{p[key] || '—'}</Text>)}
    </TouchableOpacity>)}
  </>;
}

export default function TeamDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const abbr = id?.toUpperCase() ?? '';
  const visible = usePathname() === `/team/${id}`;
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<keyof typeof tabs>('overview');
  const [past, setPast] = useState<boolean>();
  const [refreshing, setRefreshing] = useState(false);
  const overview = useQuery<Overview>({
    queryKey: ['teamOverview', abbr], queryFn: () => fetchTeamOverview(abbr), staleTime: 60000,
  });
  const league = useQuery<League>({ queryKey: ['standings'], queryFn: fetchStandings, staleTime: 60000 });
  const leaders = useQuery<Leaders>({
    queryKey: ['teamLeaders', abbr], queryFn: () => fetchTeamLeaders(abbr), staleTime: 300000,
  });
  const roster = useQuery<{ roster: Player[] }>({
    queryKey: ['playersByTeam', abbr], queryFn: () => fetchPlayersByTeam(abbr), enabled: tab === 'players', staleTime: 300000,
  });
  const schedule = useQuery<{ data: { events: Fixture[] } }>({
    queryKey: ['teamSchedule', abbr, 'season'], queryFn: () => fetchTeamSchedule(abbr, { limit: 100 }), staleTime: 60000,
  });
  const today = getChineseDate();
  const board = useQuery<{ games: Game[] }>({
    queryKey: ['games', formatDateForAPI(today), 'all'], queryFn: () => fetchGames(today), staleTime: 15000,
    enabled: visible,
    refetchInterval: q => q.state.data?.games.some(g => g.gameStatus === 2 &&
      [g.homeTeam.abbreviation, g.awayTeam.abbreviation].includes(abbr)) ? 30000 : 120000,
  });
  const refresh = async () => {
    setRefreshing(true);
    try {
      const queries = [overview, league, schedule, board, tab === 'players' ? roster : leaders];
      await Promise.all(queries.map(q => q.refetch()));
    } finally { setRefreshing(false); }
  };

  const team = overview.data?.team;
  const hasRanks = measures.some(([key]) => overview.data?.teamStats[key]?.rank);
  const conferences = Object.entries(league.data?.conferences ?? {});
  const teams = conferences.flatMap(([, c]) => c.teams);
  const standing = teams.find(t => team && String(t.id) === String(team.id));
  const conference = conferences.find(([, c]) => standing && c.teams.includes(standing))?.[0];
  const record = standing ? `${standing.wins} 胜 ${standing.losses} 负` : team?.record;
  const rank = standing?.playoffSeed && conference ? `${conference === 'West' ? '西部' : '东部'}第 ${standing.playoffSeed}` : null;
  const games = team ? fixtures(schedule.data?.data.events ?? [], String(team.id), teams, board.data?.games ?? []) : [];
  const finals = games.filter(g => g.final).reverse();
  const upcoming = games.filter(g => !g.final);
  const showPast = past ?? !upcoming.length;
  const recent = finals.slice(0, 5).filter(g => g.margin !== null);
  const wins = recent.filter(g => g.margin! > 0).length;
  const next = upcoming.find(g => g.live) ?? upcoming.find(g => !g.delayed);
  const recentPoints = recent.map(g => ({
    id: g.id, date: g.date, opponent: g.opponent, value: g.margin!,
    label: `${g.date} ${g.venue}场对${g.name} ${g.score}，比赛详情`,
  }));
  const players = overview.data?.players ?? [];
  const active = roster.data?.roster.map(p => ({ ...players.find(a => String(a.id) === String(p.id)), ...p })) ?? players;
  const open = (gameId: string) => router.push(`/game/${gameId}`);
  const list = showPast ? finals : upcoming;

  const match = (g: Match, title?: string) => (
    <TouchableOpacity key={g.id} accessibilityRole="button" style={[s.row, s.match, s.rule]} onPress={() => open(g.id)}>
      <View style={s.date}>
        <Text style={s.caption}>{title ?? g.date}</Text>
        {title && <Text style={s.caption}>{g.date}</Text>}
      </View>
      <Image style={s.logo} source={getTeamImage(g.opponent)} resizeMode="contain" />
      <View style={s.grow}>
        <Text style={s.name} numberOfLines={1}>{g.name}</Text>
        <Text style={s.caption}>{g.venue}场{g.live ? '  ·  ' + g.period : ''}</Text>
      </View>
      {g.margin != null && <Text style={[s.result, { color: g.margin > 0 ? COLORS.win : COLORS.loss }]}>{g.margin > 0 ? '胜' : '负'}</Text>}
      <Text style={[s.score, g.live && { color: COLORS.live }]}>{g.score ?? (g.delayed ? '延期' : g.final ? '完赛' : g.time)}</Text>
      <Ionicons name="chevron-forward" size={15} color={COLORS.textSecondary} />
    </TouchableOpacity>
  );

  const scheduleState = schedule.isPending ? <ActivityIndicator style={s.loading} color={COLORS.accent} /> :
    !schedule.data && schedule.isError ? <ErrorState message="赛程加载失败" onRetry={() => schedule.refetch()} /> : null;

  return <View style={s.screen}>
    <DetailScreenHeader paddingTop={insets.top} backgroundColor={COLORS.bg} navBarHeight={72}
      onBack={() => goBackOrReplace(router, '/teams')}
      leading={team && <View style={s.row}>
        <Image style={s.emblem} resizeMode="contain" source={getTeamImage(abbr)} />
        <View style={s.grow}>
          <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{(team.cityZhCN || '') + (team.nameZhCN || team.name)}</Text>
          <Text style={s.meta}>{[record, rank].filter(Boolean).join('  ·  ')}</Text>
        </View>
      </View>}
      right={team && <FavoriteButton kind="team" id={team.abbreviation} name={team.nameZhCN || team.name} />}>
      <ProfileTabs tabs={tabs} selected={tab} onChange={setTab} />
    </DetailScreenHeader>
    {overview.isPending ? <ActivityIndicator style={s.loading} color={COLORS.accent} /> :
      !overview.data ? <ErrorState message="球队资料加载失败" onRetry={() => overview.refetch()} /> :
      <ScrollView key={tab} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 28 }]}
        refreshControl={<RefreshControl tintColor={COLORS.accent} refreshing={refreshing} onRefresh={refresh} />}>
        {tab === 'overview' && <>
          {scheduleState}
          {!!(next || finals.length) && <View style={s.panel}>
            {next && match(next, next.live ? '直播中' : '下一场')}
            {finals[0] && match(finals[0], '上一场')}
          </View>}
          {recent.length > 1 && <View style={[s.panel, s.form]}>
            <View style={s.heading}>
              <Text style={s.section}>近 {recent.length} 场净胜分</Text>
              <Text style={s.meta}>{wins} 胜 {recent.length - wins} 负</Text>
            </View>
            <ProfileForm games={recentPoints} margins open={open} />
          </View>}
          <View style={s.heading}>
            <Text style={s.section}>赛季场均</Text>
            <Text style={s.caption}>{league.data?.seasonDisplayName}</Text>
          </View>
          <View style={[s.row, s.legend]}>
            <Text style={[s.caption, s.metric]}>项目</Text>
            <Text style={[s.caption, s.amount]}>全队</Text>
            {hasRanks && <Text style={[s.caption, s.rank]}>联盟</Text>}
            <Text style={[s.caption, s.grow]}>队内最高</Text>
          </View>
          {measures.map(([key, name, side, category]) => {
            const stat = overview.data.teamStats[key] ?? (key === 'threePointPct' && overview.data.teamStats.threePointFieldGoalPct);
            if (!stat || !stat.value || stat.value === '-') return null;
            const leader = leaders.data?.[side]?.[category];
            const formatted = (value: string) => key.endsWith('Pct') && !String(value).includes('%') ? value + '%' : value;
            return <TouchableOpacity key={key} style={[s.row, s.rule, s.measure]} disabled={!leader}
              onPress={() => leader && router.push(`/player/${leader.id}`)}>
              <Text style={[s.meta, s.metric]}>{name}</Text>
              <Text style={[s.stat, s.amount, s.strong]}>{formatted(stat.value)}</Text>
              {hasRanks && <Text style={[s.caption, s.rank, stat.rank && stat.rank <= 5 ? s.selected : null]}>
                {stat.rank ? '#' + stat.rank : '—'}
              </Text>}
              {leader ? <>
                <PlayerPortrait id={leader.id} uri={leader.headshot} style={s.mini} />
                <Text style={[s.caption, s.grow]} numberOfLines={2}>{leader.name}</Text>
                <Text style={s.meta}>{formatted(leader.mainStat)}</Text>
              </> : <Text style={s.caption}>—</Text>}
            </TouchableOpacity>;
          })}
        </>}
        {tab === 'schedule' && (scheduleState ?? <>
          <View style={s.options}>
            {[false, true].map(done => <TouchableOpacity key={String(done)} style={s.option} accessibilityRole="button"
              accessibilityState={{ selected: showPast === done }} onPress={() => setPast(done)}>
              <Text style={[s.choice, done === showPast && s.selected]}>{done ? '已结束' : '接下来'}  {done ? finals.length : upcoming.length}</Text>
            </TouchableOpacity>)}
          </View>
          {list.map(g => match(g))}
          {!list.length && <Text style={s.meta}>{showPast ? '暂无完赛记录' : '暂无后续赛程'}</Text>}
        </>)}
        {tab === 'players' && (roster.isPending ? <ActivityIndicator style={s.loading} color={COLORS.accent} /> :
          active.length ? <Roster players={active} /> : <ErrorState message="阵容加载失败" onRetry={() => roster.refetch()} />)}
      </ScrollView>}
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  grow: { flex: 1, minWidth: 0 },
  loading: { marginTop: 42 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rule: { borderBottomColor: COLORS.borderSubtle, borderBottomWidth: StyleSheet.hairlineWidth },
  emblem: { width: 50, height: 50, marginRight: 12 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.textMain },
  meta: { fontSize: 13, fontWeight: '500', color: COLORS.muted, lineHeight: 20, fontVariant: ['tabular-nums'] },
  caption: { fontSize: 12, fontWeight: '500', color: COLORS.muted, lineHeight: 17, fontVariant: ['tabular-nums'] },
  panel: { backgroundColor: COLORS.card, borderRadius: 16, paddingHorizontal: 14, marginBottom: 18, overflow: 'hidden' },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40 },
  section: { fontSize: 17, fontWeight: '800', color: COLORS.textMain },
  match: { minHeight: 66 },
  date: { width: 64 },
  logo: { width: 32, height: 32, marginRight: 8 },
  name: { fontSize: 15, fontWeight: '700', color: COLORS.textMain },
  score: { fontSize: 18, fontWeight: '800', color: COLORS.textMain, marginRight: 6, fontVariant: ['tabular-nums'] },
  result: { fontSize: 13, fontWeight: '700', marginHorizontal: 6 },
  metric: { width: 40 },
  amount: { width: 58, marginRight: 16, textAlign: 'right' },
  rank: { width: 44, textAlign: 'center', marginRight: 6 },
  measure: { minHeight: 48 },
  legend: { minHeight: 32 },
  stat: { fontSize: 14, color: COLORS.textMain, textAlign: 'right', fontVariant: ['tabular-nums'] },
  strong: { fontWeight: '800' },
  mini: { width: 24, height: 24, marginRight: 6, borderRadius: 12, backgroundColor: COLORS.card },
  face: { width: 34, height: 34, marginRight: 8, borderRadius: 17, backgroundColor: COLORS.card },
  options: { flexDirection: 'row', alignItems: 'center', gap: 20 },
  option: { minHeight: 44, justifyContent: 'center' },
  choice: { fontSize: 15, fontWeight: '700', color: COLORS.muted },
  selected: { color: COLORS.accent, fontWeight: '700' },
  form: { paddingBottom: 14, paddingTop: 4 },
  target: { justifyContent: 'center', minHeight: 44 },
  player: { minHeight: 62, paddingVertical: 8 },
  column: { width: '16%', alignItems: 'flex-end', textAlign: 'right' },
});
