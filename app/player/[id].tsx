import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { usePostHog } from 'posthog-react-native';
import { DetailScreenHeader } from '@/src/components/DetailScreenHeader';
import { ErrorState } from '@/src/components/ErrorState';
import { FavoriteButton } from '@/src/components/Favorite';
import { PlayerPickerModal } from '@/src/components/PlayerPickerModal';
import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { ProfileForm, ProfileTabs } from '@/src/components/ProfileForm';
import { CURRENT_SEASON_DISPLAY } from '@/src/constants/season';
import { COLORS } from '@/src/constants/theme';
import {
  fetchPlayerBio, fetchPlayerCurrentStats, fetchPlayerDetails, fetchPlayerGameLog, fetchPlayerRegularStats,
} from '@/src/services/api';
import { goBackOrReplace } from '@/src/utils/navigation';
import { getTeamImage } from '@/src/utils/teamImages';

const tabs = { overview: '表现', stats: '生涯', bio: '档案' };
const metrics = [['avgPoints', '得分'], ['avgRebounds', '篮板'], ['avgAssists', '助攻']];
const shooting = [
  ['投篮', 'avgFieldGoalsMade-avgFieldGoalsAttempted', 'fieldGoalPct'],
  ['三分', 'avgThreePointFieldGoalsMade-avgThreePointFieldGoalsAttempted', 'threePointFieldGoalPct'],
  ['罚球', 'avgFreeThrowsMade-avgFreeThrowsAttempted', 'freeThrowPct'],
];
const secondary = [
  ['avgSteals', '抢断'], ['avgBlocks', '盖帽'], ['avgTurnovers', '失误'], ['avgFouls', '犯规'],
];
const positions: Record<string, string> = {
  Forward: '前锋', Guard: '后卫', Center: '中锋', 'Guard-Forward': '锋卫', 'Forward-Guard': '锋卫',
  'Forward-Center': '内线', 'Center-Forward': '内线', 'Point Guard': '控卫', 'Shooting Guard': '分卫',
  'Small Forward': '小前锋', 'Power Forward': '大前锋',
};
const awards: Record<string, string> = {
  'Most Valuable Player': '常规赛 MVP', 'NBA Finals MVP': '总决赛 MVP', 'NBA All-Star': '全明星',
  'Rookie of the Year': '年度最佳新秀', 'Defensive Player of the Year': '年度最佳防守球员',
  'Sixth Man of the Year': '年度最佳第六人', 'Most Improved Player': '进步最快球员',
  'All-NBA 1st Team': '最佳阵容一阵', 'All-NBA 2nd Team': '最佳阵容二阵', 'All-NBA 3rd Team': '最佳阵容三阵',
  'All-Defensive 1st Team': '最佳防守阵容一阵', 'All-Defensive 2nd Team': '最佳防守阵容二阵',
  'All-Rookie 1st Team': '最佳新秀阵容一阵', 'All-Rookie 2nd Team': '最佳新秀阵容二阵',
  'NBA Western Conference Finals MVP': '西部决赛 MVP', 'NBA Eastern Conference Finals MVP': '东部决赛 MVP',
  'NBA Cup All-Tournament Team': 'NBA 杯最佳阵容',
};
const dateFormat = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' });
type Details = {
  name: string; photo?: string; jersey?: string; position?: string; age?: number;
  firstName?: string; lastName?: string; height?: string; weight?: string; college?: string;
  draft?: string; experience?: string; dob?: string; team?: { nameZhCN?: string; abbreviation: string };
};
type Stats = Record<string, string>;
type GameLog = {
  eventId: string; gameDate: string; atVs: string; gameResult: string; stats: string[];
  opponent: { nameZhCN: string; abbreviation: string };
};
type Career = { names: string[]; statistics: { season: string; stats: string[] }[]; totals: string[] };
type Bio = { awards: { id: string; name: string; displayCount?: string }[] };

function percentage(value?: string) {
  return value != null && Number.isFinite(parseFloat(value)) ? String(value).replace('%', '') + '%' : '—';
}

function StatLine({ stats }: { stats: Stats }) {
  return <View style={s.panel}>
    <View style={s.row}>
      {secondary.map(([key, label]) => <View key={key} style={s.cell}>
        <Text style={s.metric}>{stats[key] ?? '—'}</Text>
        <Text style={s.caption}>{label}</Text>
      </View>)}
    </View>
    <View style={[s.row, s.divider]}>
      {shooting.map(([label, attempts, pct]) => <View key={pct} style={s.cell}>
        <Text style={s.caption}>{label}</Text>
        <Text style={s.metric}>{percentage(stats[pct])}</Text>
        <Text style={s.meta}>{stats[attempts]?.replace('-', ' / ') ?? '—'}</Text>
      </View>)}
    </View>
  </View>;
}

function Seasons({ career }: { career: Career }) {
  const [expanded, setExpanded] = useState<number | null>(0);
  const rows = [...career.statistics];
  if (career.totals?.length) rows.unshift({ season: '生涯', stats: career.totals });
  if (!rows.length) return <Text style={s.meta}>暂无赛季数据</Text>;
  return <>
    <Text style={s.section}>常规赛场均</Text>
    <View style={[s.row, s.legend]}>
      <Text style={[s.caption, s.grow]}>赛季</Text>
      {['场次', '得分', '篮板', '助攻'].map(label => <Text key={label} style={[s.caption, s.column]}>{label}</Text>)}
      <View style={s.arrow} />
    </View>
    {rows.map((row, i) => {
      const stats: Stats = Object.fromEntries(career.names.map((name, j) => [name, row.stats[j]]));
      const open = expanded === i;
      return <View key={row.season + '-' + i} style={s.rule}>
        <TouchableOpacity style={[s.row, s.season]} accessibilityRole="button" accessibilityState={{ expanded: open }}
          onPress={() => setExpanded(open ? null : i)}>
          <Text style={[s.name, s.grow, open && s.selected]} numberOfLines={1} adjustsFontSizeToFit>{row.season}</Text>
          {['gamesPlayed', 'avgPoints', 'avgRebounds', 'avgAssists'].map(key =>
            <Text key={key} style={[s.stat, s.column]}>{stats[key] ?? '—'}</Text>)}
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} color={COLORS.muted} size={14} style={s.arrow} />
        </TouchableOpacity>
        {open && <>
          <Text style={s.meta}>首发 {stats.gamesStarted} 场　{stats.avgMinutes} 分钟</Text>
          <Text style={s.meta}>前场篮板 {stats.avgOffensiveRebounds}　后场篮板 {stats.avgDefensiveRebounds}</Text>
          <StatLine stats={stats} />
        </>}
      </View>;
    })}
  </>;
}

function profile(details: Details) {
  const inches = details.height?.match(/^(\d+)'\s*(\d+)"/);
  const pounds = details.weight?.match(/^(\d+)\s*lbs/);
  return [
    ['姓名', [details.firstName, details.lastName].filter(Boolean).join(' ')],
    ['年龄', details.age && details.age + ' 岁'],
    ['出生日期', details.dob?.replace(/^(\d+)\/(\d+)\/(\d+)$/, '$3 年 $1 月 $2 日')],
    ['身高', inches ? Math.round((+inches[1] * 12 + +inches[2]) * 2.54) + ' cm' : details.height],
    ['体重', pounds ? Math.round(+pounds[1] * 0.453592) + ' kg' : details.weight],
    ['大学', details.college],
    ['选秀', details.draft?.replace(/^(\d+): Rd (\d+), Pk (\d+)/, '$1 年 第 $2 轮 第 $3 顺位')],
    ['球龄', details.experience?.replace(/^(\d+)(st|nd|rd|th) Season$/, '第 $1 个赛季').replace('Rookie', '新秀')],
  ].filter(([, value]) => !!value);
}

export default function PlayerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const posthog = usePostHog();
  const [tab, setTab] = useState<keyof typeof tabs>('overview');
  const [index, setIndex] = useState(0);
  const [comparing, setComparing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const player = useQuery<Details>({
    queryKey: ['playerDetails', id], queryFn: () => fetchPlayerDetails(id), staleTime: 300000,
  });
  const stats = useQuery<{ season: string; stats: Stats }>({
    queryKey: ['playerCurrentStats', id], queryFn: () => fetchPlayerCurrentStats(id), staleTime: 300000,
  });
  const log = useQuery<{ events: GameLog[] }>({
    queryKey: ['playerGameLog', id], queryFn: () => fetchPlayerGameLog(id), staleTime: 60000,
  });
  const career = useQuery<Career>({
    queryKey: ['playerRegularStats', id], queryFn: () => fetchPlayerRegularStats(id), enabled: tab === 'stats', staleTime: 300000,
  });
  const bio = useQuery<Bio>({
    queryKey: ['playerBio', id], queryFn: () => fetchPlayerBio(id), enabled: tab === 'bio', staleTime: 300000,
  });
  const details = player.data;
  const team = details?.team;
  const abbr = team?.abbreviation;
  useEffect(() => {
    if (details?.name) posthog.capture('player_viewed', { player_id: id, player_name: details.name, team: abbr ?? null });
  }, [details?.name, id, posthog, abbr]);
  const refresh = async () => {
    setRefreshing(true);
    try {
      const queries = tab === 'overview' ? [player, stats, log] : [player, tab === 'stats' ? career : bio];
      await Promise.all(queries.map(q => q.refetch()));
    } finally { setRefreshing(false); }
  };
  const change = (next: keyof typeof tabs) => {
    if (next === tab) return;
    posthog.capture('player_tab_changed', { player_id: id, tab: next, previous_tab: tab });
    setTab(next);
  };

  const current = stats.data?.stats;
  const [key, label] = metrics[index];
  const sameSeason = stats.data?.season === CURRENT_SEASON_DISPLAY.split(' ')[0];
  const season = sameSeason ? parseFloat(current?.[key] ?? '') : NaN;
  const games = log.data?.events ?? [];
  const points = games.flatMap(g => {
    const value = parseFloat(g.stats[index]);
    if (!Number.isFinite(value)) return [];
    const date = dateFormat.format(new Date(g.gameDate));
    return [{ id: g.eventId, opponent: g.opponent.abbreviation, date, value,
      label: `${date} 对${g.opponent.nameZhCN} ${label}${value}，表现卡` }];
  });
  const average = points.length ? points.reduce((sum, p) => sum + p.value, 0) / points.length : 0;
  const delta = Math.round((average - season) * 10) / 10;
  const position = details?.position && (positions[details.position] ?? details.position);
  const jersey = details?.jersey && '#' + String(details.jersey).replace(/^#+/, '');
  const pending = <ActivityIndicator style={s.loading} color={COLORS.accent} />;

  return <View style={s.screen}>
    <DetailScreenHeader paddingTop={insets.top} backgroundColor={COLORS.bg} navBarHeight={72}
      onBack={() => goBackOrReplace(router, '/players')}
      leading={details && <TouchableOpacity style={s.row} disabled={!abbr} onPress={() => router.push(`/team/${abbr}`)}
        accessibilityRole="button" accessibilityLabel={`${details.name}，查看${team?.nameZhCN || abbr}`}>
        <PlayerPortrait id={id} uri={details.photo} style={s.face} />
        <View style={s.grow}>
          <Text style={s.title} numberOfLines={1} adjustsFontSizeToFit>{details.name}</Text>
          <View style={s.row}>
            {!!abbr && <Image source={getTeamImage(abbr)} style={s.teamLogo} resizeMode="contain" />}
            <Text style={s.meta} numberOfLines={1}>{[team?.nameZhCN || abbr, jersey, position].filter(Boolean).join('  ·  ')}</Text>
            {abbr && <Ionicons name="chevron-forward" color={COLORS.muted} size={13} />}
          </View>
        </View>
      </TouchableOpacity>}
      right={details && <FavoriteButton kind="player" id={id} name={details.name} teamAbbreviation={abbr} />}>
      <ProfileTabs tabs={tabs} selected={tab} onChange={change} />
    </DetailScreenHeader>
    {player.isPending ? pending : !details ? <ErrorState message="球员资料加载失败" onRetry={() => player.refetch()} /> :
      <ScrollView key={tab} contentContainerStyle={[s.content, { paddingBottom: insets.bottom + 28 }]}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.accent} />}>
        {tab === 'overview' && <>
          <View style={s.heading}>
            <Text style={s.section}>{stats.data?.season ? stats.data.season + ' 场均' : '赛季场均'}</Text>
            <TouchableOpacity accessibilityRole="button" style={[s.row, s.compare]} onPress={() => setComparing(true)}>
              <Ionicons name="git-compare-outline" size={17} color={COLORS.accent} />
              <Text style={s.selected}>对比</Text>
            </TouchableOpacity>
          </View>
          {stats.isSuccess && !current && <Text style={s.meta}>暂无赛季数据</Text>}
          {stats.isError && !current && <ErrorState message="赛季数据暂缺" onRetry={() => stats.refetch()} />}
          {(current || points.length > 0) && <View style={s.panel}>
            <View style={s.row}>
              {metrics.map(([stat, name], i) => <TouchableOpacity key={stat} style={s.cell} disabled={!games.length}
                accessibilityRole="button" accessibilityState={{ selected: i === index }} onPress={() => setIndex(i)}>
                <Text style={[s.big, i === index && s.selected]}>{current?.[stat] ?? '—'}</Text>
                <Text style={[s.caption, i === index && s.selected]}>{name}</Text>
              </TouchableOpacity>)}
            </View>
            {points.length > 0 && <>
              <View style={[s.row, s.divider]}>
                <Text style={[s.meta, s.grow]}>近 {points.length} 场 · {label}　<Text style={s.name}>{average.toFixed(1)}</Text></Text>
                {Number.isFinite(delta) && <Text style={s.caption}>较赛季  <Text style={[s.strong, delta > 0 && s.selected]}>
                  {delta > 0 ? '+' : ''}{delta.toFixed(1)}
                </Text></Text>}
              </View>
              <ProfileForm games={points} average={Number.isFinite(season) ? season : undefined}
                open={gameId => router.push(`/game/${gameId}/player/${id}`)} />
            </>}
          </View>}
          {(log.isPending || stats.isPending) && pending}
          {log.isError && !games.length && <ErrorState message="比赛记录加载失败" onRetry={() => log.refetch()} />}
          {log.isSuccess && !games.length && <Text style={s.meta}>本季暂无出场记录</Text>}
          {!!games.length && <>
            <View style={s.heading}>
              <Text style={[s.section, s.grow]}>最近比赛</Text>
              {metrics.map(([stat, name]) => <Text key={stat} style={[s.caption, s.column]}>{name}</Text>)}
              <View style={s.arrow} />
            </View>
            {games.map(g => {
              const win = g.gameResult === 'W';
              return <TouchableOpacity key={g.eventId} style={[s.row, s.rule, s.game]} accessibilityRole="button"
                onPress={() => {
                  posthog.capture('game_log_game_tapped', {
                    player_id: id, game_id: g.eventId, opponent: g.opponent.abbreviation, game_result: g.gameResult,
                  });
                  router.push(`/game/${g.eventId}`);
                }}>
                <Image source={getTeamImage(g.opponent.abbreviation)} resizeMode="contain" style={s.logo} />
                <View style={s.grow}>
                  <Text style={s.name} numberOfLines={1}>{g.opponent.nameZhCN || g.opponent.abbreviation}</Text>
                  <Text style={s.caption}>{dateFormat.format(new Date(g.gameDate))}  {g.atVs === 'at' || g.atVs === '@' ? '客' : '主'}</Text>
                </View>
                <Text style={[s.result, { color: win ? COLORS.win : COLORS.loss }]}>{win ? '胜' : '负'}</Text>
                {metrics.map(([stat], i) => <Text key={stat} style={[s.column, s.stat, index === i && s.strong]}>{g.stats[i] ?? '—'}</Text>)}
                <Ionicons name="chevron-forward" size={15} color={COLORS.textSecondary} style={s.arrow} />
              </TouchableOpacity>;
            })}
          </>}
          {current && <>
            <View style={s.heading}>
              <Text style={s.section}>赛季效率</Text>
              <Text style={s.caption}>{current.gamesPlayed} 场  ·  场均 {current.avgMinutes} 分钟</Text>
            </View>
            <StatLine stats={current} />
          </>}
        </>}
        {tab === 'stats' && (career.isPending ? pending : career.data ? <Seasons career={career.data} /> :
          <ErrorState message="生涯数据暂缺" onRetry={() => career.refetch()} />)}
        {tab === 'bio' && <>
          {profile(details).map(([name, value]) => <View key={name} style={[s.row, s.rule, s.info]}>
            <Text style={s.meta}>{name}</Text><Text style={[s.grow, s.stat]}>{value}</Text>
          </View>)}
          {bio.isPending && pending}
          {!!bio.data?.awards?.length && <>
            <Text style={[s.section, s.awards]}>荣誉</Text>
            {bio.data.awards.map(a => <View key={a.id + a.name} style={[s.row, s.rule, s.info]}>
              <Ionicons name="trophy-outline" size={17} color={COLORS.muted} />
              <Text style={[s.name, s.grow]}>{awards[a.name] || a.name}</Text>
              <Text style={s.meta}>{a.displayCount?.replace(/x$/, ' 次')}</Text>
            </View>)}
          </>}
        </>}
      </ScrollView>}
    {comparing && <PlayerPickerModal visible selectedPlayer1Id={id} selectedPlayer2Id={null}
      onClose={() => setComparing(false)} onSelectPlayer={other => {
        setComparing(false);
        router.push(`/playerComparison/${id}/${other}`);
      }} />}
  </View>;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 16, paddingTop: 12 },
  grow: { flex: 1, minWidth: 0 },
  loading: { marginTop: 36 },
  face: { width: 52, height: 52, borderRadius: 26, backgroundColor: COLORS.card, marginRight: 10 },
  teamLogo: { width: 18, height: 18, marginRight: 5 },
  title: { fontSize: 20, fontWeight: '800', color: COLORS.textMain, marginBottom: 3 },
  row: { flexDirection: 'row', alignItems: 'center' },
  rule: { borderBottomColor: COLORS.borderSubtle, borderBottomWidth: StyleSheet.hairlineWidth },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 44 },
  section: { fontSize: 17, fontWeight: '800', color: COLORS.textMain },
  compare: { gap: 5, minHeight: 44, paddingHorizontal: 5 },
  selected: { color: COLORS.accent, fontWeight: '700' },
  panel: { backgroundColor: COLORS.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 16, marginVertical: 10 },
  cell: { flex: 1, alignItems: 'center', gap: 3, justifyContent: 'center', minHeight: 46 },
  big: { fontSize: 29, fontWeight: '800', color: COLORS.textMain, fontVariant: ['tabular-nums'] },
  caption: { fontSize: 12, color: COLORS.muted, fontWeight: '500', lineHeight: 17, fontVariant: ['tabular-nums'] },
  meta: { color: COLORS.muted, fontSize: 13, lineHeight: 20, fontWeight: '500', fontVariant: ['tabular-nums'] },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider, marginTop: 14, paddingTop: 12 },
  metric: { fontSize: 18, fontWeight: '800', color: COLORS.textMain, fontVariant: ['tabular-nums'] },
  logo: { width: 30, height: 30, marginRight: 9 },
  column: { width: '14%', textAlign: 'right' },
  arrow: { width: 19, textAlign: 'right' },
  name: { fontWeight: '700', fontSize: 15, color: COLORS.textMain },
  stat: { fontSize: 15, fontVariant: ['tabular-nums'], textAlign: 'right', color: COLORS.textMain },
  strong: { fontWeight: '800', color: COLORS.textMain },
  info: { minHeight: 50, gap: 12, paddingVertical: 9 },
  awards: { marginTop: 26, marginBottom: 8 },
  season: { minHeight: 48 },
  legend: { minHeight: 40 },
  game: { minHeight: 56 },
  result: { fontSize: 12, fontWeight: '700' },
});
