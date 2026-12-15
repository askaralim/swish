import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import playerNames from '../../src/constants/playerNames.json';
import { Star, useDayData, useMatchDay } from '../../src/components/MatchDay';
import { FavoriteButton } from '../../src/components/Favorite';
import { useState, useMemo } from 'react';
import { 
  View, FlatList, TextInput, ActivityIndicator,
  Text, 
  ScrollView, 
  StyleSheet, 
  TouchableOpacity, 
  Image, 
  Dimensions, 
} from 'react-native';
import { ProfileTabs } from '../../src/components/ProfileForm';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { usePathname, useRouter } from 'expo-router';
import { fetchPlayerStats, fetchAppConfig } from '../../src/services/api';
import {
  SEASON_TYPES,
  buildSeasonParam,
  getSeasonSubtitle,
  CURRENT_SEASON_YEAR,
} from '../../src/constants/season';
import { STAT_SECTIONS } from '../../src/config/playerStats';
import { PlayerStatsResponse, Player } from '../../src/types/player';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../src/constants/theme';
import { Skeleton } from '../../src/components/Skeleton';
import { ErrorState } from '../../src/components/ErrorState';
import { ScreenHeader } from '../../src/components/ScreenHeader';

const { width } = Dimensions.get('window');

const metrics = ['gis', 'points', 'rebounds', 'assists'] as const;
function value(p: Star, metric: typeof metrics[number]) {
  return Number(metric === 'gis' ? p.gis : p.stats[metric]);
}

export default function PlayersStatsScreen() {
  const [mode, setMode] = useState<'day' | 'season'>('day');
  const [search, setSearch] = useState(false);
  const insets = useSafeAreaInsets();
  return <View style={styles.container}>
    <ScreenHeader title="数据榜" insetsTop={insets.top} rightElement={
      <TouchableOpacity accessibilityLabel={search ? '关闭搜索' : '搜索球员'} style={styles.searchButton}
        onPress={() => setSearch(!search)}>
        <Ionicons name={search ? 'close' : 'search-outline'} size={22} color={COLORS.textMain} />
      </TouchableOpacity>
    } />
    {!search && <ProfileTabs tabs={{ day: '当日', season: '赛季' }} selected={mode} onChange={setMode} />}
    {search || mode === 'day' ? <DailyBoard key={String(search)} search={search} /> : <SeasonBoard />}
  </View>;
}

function DailyBoard({ search }: { search: boolean }) {
  const router = useRouter();
  const [metric, setMetric] = useState<typeof metrics[number]>('gis');
  const [query, setQuery] = useState('');
  const { today } = useMatchDay();
  const { performers, games, date, schedule, ranking } = useDayData(today, usePathname() === '/players');
  const term = query.trim().toLowerCase();
  const sorted = performers.filter(p => Number.isFinite(value(p, metric))).sort((a,b) => value(b,metric) - value(a,metric));
  const ranks = new Map<number, number>();
  for (const [index, p] of sorted.entries()) {
    const score = value(p, metric);
    if (!ranks.has(score)) ranks.set(score, index + 1);
  }
  const ranked = sorted.map(p => {
    const game = games.find(g => String(g.gameId) === String(p.competitionId));
    const opponent = game?.homeTeam.abbreviation === p.teamAbbreviation ? game.awayTeam : game?.homeTeam;
    const score = value(p, metric);
    return {
      id: String(p.id), game: p.competitionId, name: p.name, headshot: p.headshot, team: p.teamNameZhCN || p.teamAbbreviation, abbr: p.teamAbbreviation,
      sub: opponent ? `对${opponent.nameZhCN || opponent.abbreviation} · ${game?.gameStatus === 2 ? '进行中' : '完场'}` : '',
      score: metric === 'gis' ? score.toFixed(1) : String(score),
      rank: ranks.get(score) ?? 0,
    };
  });
  const extras: typeof ranked = [];
  // Name/ID lookup from the 2026–27 review snapshot. Team and stats always come from the API.
  if (term) {
    const seen = new Set(ranked.map(p => p.id));
    for (const [id, name] of Object.entries(playerNames)) {
      if (!seen.has(id) && name.toLowerCase().includes(term)) {
        extras.push({ id, game: '', name, headshot: undefined, team: '', abbr: '', sub: '球员资料', score: '', rank: 0 });
      }
    }
  }
  const rows = [...ranked, ...extras].filter(p => [p.name, (playerNames as Record<string, string>)[p.id], p.team, p.abbr].join(' ').toLowerCase().includes(term));
  const firstTip = games.find(g => g.gameStatus === 1)?.gameEtFormatted?.time;
  const pending = schedule.isPending || (ranking.isEnabled && ranking.isPending);
  return <>
    {search && <TextInput autoFocus style={styles.search} placeholder="球员英文名或球队" placeholderTextColor={COLORS.muted}
      autoCorrect={false} clearButtonMode="while-editing" value={query} onChangeText={setQuery} />}
    {!!ranked.length && !search && <View style={styles.metrics}>
      {metrics.map((key,i) => <TouchableOpacity key={key} style={styles.metric} onPress={() => setMetric(key)}>
        <Text style={{ color: metric === key ? COLORS.accent : COLORS.muted, fontWeight: '700' }}>{['GIS','得分','篮板','助攻'][i]}</Text>
      </TouchableOpacity>)}
    </View>}
    <FlatList key={date + metric + term} data={rows} keyExtractor={p => p.id} keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag" contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
      ListHeaderComponent={!rows.length && (schedule.isError || ranking.isError) ? <ErrorState message="当日榜更新失败"
        onRetry={() => schedule.isError ? schedule.refetch() : ranking.refetch()} /> :
        undefined}
      ListEmptyComponent={schedule.isError || ranking.isError ? undefined : pending ? <ActivityIndicator style={{ marginTop: 50 }} /> :
        <View style={styles.waiting}>
          <Ionicons name={term || search ? 'search-outline' : 'stats-chart-outline'} size={32} color={COLORS.muted} />
          <Text style={styles.emptyTitle}>{term ? '没有匹配的球员' : search ? '输入球员英文名' : !games.length ? '今天没有比赛' :
            ranking.isEnabled ? '球员数据更新中' : '比赛开始后更新当日榜'}</Text>
          {!search && !ranking.isEnabled && !!games.length && <Text style={styles.waitTime}>
            {firstTip && `首场 ${firstTip}  ·  `}共 {games.length} 场
          </Text>}
        </View>}
      renderItem={({ item: p }) => <View style={styles.dailyRow}>
        <TouchableOpacity style={styles.dailyIdentity} onPress={() => router.push(p.game ? `/game/${p.game}/player/${p.id}` : `/player/${p.id}`)}>
          {!!p.rank && <Text style={styles.dailyRank}>{p.rank}</Text>}
          <PlayerPortrait id={p.id} uri={p.headshot} style={styles.playerAvatar} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dailyName}>{p.name}</Text>
            <Text style={styles.dailyMeta}>{[p.team, p.sub].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text style={styles.dailyScore}>{p.score}</Text>
        </TouchableOpacity>
        <FavoriteButton kind="player" id={p.id} name={p.name} teamAbbreviation={p.abbr || undefined} />
      </View>}
    />
  </>;
}

function SeasonBoard() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [viewPostseasonStats, setViewPostseasonStats] = useState(false);
  const [category, setCategory] = useState('avgPoints');
  const positionFilter = 'all-positions';
  const [lastMeta, setLastMeta] = useState<PlayerStatsResponse['seasonMeta']>();

  const { data: appConfig } = useQuery({
    queryKey: ['appConfig'],
    queryFn: fetchAppConfig,
    staleTime: 30 * 60 * 1000,
  });
  const leagueYear = appConfig?.leagueSeason?.year ?? CURRENT_SEASON_YEAR;
  const leagueDisplay = appConfig?.leagueSeason?.displayName;

  const effectiveSeason = buildSeasonParam(
    viewPostseasonStats ? SEASON_TYPES.POSTSEASON : SEASON_TYPES.REGULAR,
    leagueYear
  );

  const {
    data,
    isPending,
    isFetching,
    isRefetching,
    error,
    refetch,
  } = useQuery<PlayerStatsResponse>({
    queryKey: ['playerStats', effectiveSeason, positionFilter, leagueYear],
    staleTime: 300000,
    queryFn: ({ signal }) =>
      fetchPlayerStats({
        season: effectiveSeason,
        position: positionFilter,
        limit: 100,
        signal,
      }),
  });

  const meta = data?.seasonMeta ?? lastMeta;
  if (meta !== lastMeta) setLastMeta(meta);
  const showPostseasonStatsToggle = meta?.postseasonAvailable === true;
  if (!showPostseasonStatsToggle && viewPostseasonStats) setViewPostseasonStats(false);
  const isColdStartPlayers = isPending && !data && !meta;
  const playersSwitchBusy = isFetching && (isPending || !data);

  const sectionsWithData = useMemo(
    () =>
      STAT_SECTIONS.filter((section) => {
        const categoryData = data?.topPlayersByStat?.[section.statName];
        return Array.isArray(categoryData?.players) && categoryData.players.length > 0;
      }),
    [data]
  );

  const current = sectionsWithData.find(x => x.statName === category) ?? sectionsWithData[0];

  const renderPlayerCard = (player: Player, statName: string) => {
    const stat = player.stats[statName];
    const statValue = stat?.displayValue || '-';
    const rank = player.statRank;

    return (
      <View key={`${player.id}-${statName}`} style={styles.dailyRow}>
        <TouchableOpacity style={styles.dailyIdentity} onPress={() => router.push(`/player/${player.id}`)}>
          <Text style={styles.dailyRank}>{rank}</Text>
          <PlayerPortrait id={player.id} uri={player.headshot} style={styles.playerAvatar} />
          <View style={{ flex: 1 }}>
            <Text style={styles.dailyName}>{player.name}</Text>
            <View style={styles.playerTeamRow}>
              {player.teamLogo && <Image source={{ uri: player.teamLogo }} style={styles.teamLogoSmall} />}
              <Text style={styles.dailyMeta}>{player.teamNameZhCN}</Text>
            </View>
          </View>
          <Text style={styles.dailyScore}>{statValue}</Text>
        </TouchableOpacity>
        <FavoriteButton kind="player" id={String(player.id)} name={player.name} />
      </View>
    );
  };

  const renderStatSection = (section: typeof STAT_SECTIONS[0]) => {
    const categoryData = data?.topPlayersByStat[section.statName];
    if (!categoryData || !categoryData.players || categoryData.players.length === 0) {
      return null;
    }

    const stat = section.statName;
    const caption = stat.startsWith('avg') ? `场均${section.title}`
      : stat.endsWith('Pct') ? section.title.replace('%', '命中率') : `${section.title}次数`;

    return (
      <View style={styles.statSection}>
        <Text style={styles.statCaption}>{caption}</Text>
        <View style={styles.playersGrid}>
          {categoryData.players.map(player => renderPlayerCard(player, stat))}
        </View>
      </View>
    );
  };

  if (isColdStartPlayers) {
    return (
      <View style={styles.container}>
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false}>
          {[1, 2].map((i) => (
            <View key={i} style={styles.skeletonSection}>
              <Skeleton width={width - 32} height={100} borderRadius={16} />
              <View style={{ marginTop: 12 }}>
                {[1, 2, 3].map((j) => (
                  <View key={j} style={styles.skeletonPlayerRow}>
                    <Skeleton width={24} height={24} borderRadius={12} />
                    <Skeleton width={32} height={32} borderRadius={16} style={{ marginLeft: 12 }} />
                    <Skeleton width={120} height={16} style={{ marginLeft: 12 }} />
                    <View style={{ flex: 1 }} />
                    <Skeleton width={40} height={16} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  }

  if (error && !data && !isRefetching) {
    return (
      <ErrorState 
        message={error instanceof Error ? error.message : '无法获取球员榜单'} 
        onRetry={refetch} 
      />
    );
  }

  const seasonLabel = data?.metadata?.seasonType === 'Regular Season' ? '常规赛' : data?.metadata?.seasonType;
  const headerSubtitle = showPostseasonStatsToggle
    ? getSeasonSubtitle(
        viewPostseasonStats ? SEASON_TYPES.POSTSEASON : SEASON_TYPES.REGULAR,
        leagueDisplay
      )
    : data?.metadata
      ? leagueDisplay
        ? `${leagueDisplay} 赛季 • ${seasonLabel}`
        : `${data.metadata.season} • ${seasonLabel}`
      : getSeasonSubtitle(SEASON_TYPES.REGULAR, leagueDisplay);
  const emptyTitle = viewPostseasonStats ? '暂无季后赛榜单' : '暂无常规赛榜单';
  const emptyMessage = viewPostseasonStats
    ? '季后赛数据可用后会显示在这里。'
    : '当前赛季榜单暂时没有可显示的数据。';

  return (
    <View style={styles.container}>
      <Text style={[styles.hint, { marginHorizontal: 16 }]}>{headerSubtitle}</Text>

      <ScrollView
        style={styles.scrollView}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + 20 }}
      >
        {showPostseasonStatsToggle && (
          <View style={[styles.seasonSegmentRow, playersSwitchBusy && styles.seasonSegmentRowBusy]}>
            <TouchableOpacity
              style={[
                styles.seasonSegmentBtn,
                !viewPostseasonStats && styles.seasonSegmentBtnActive,
              ]}
              disabled={playersSwitchBusy}
              onPress={() => setViewPostseasonStats(false)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.seasonSegmentText,
                  !viewPostseasonStats && styles.seasonSegmentTextActive,
                ]}
              >
                常规赛
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.seasonSegmentBtn,
                viewPostseasonStats && styles.seasonSegmentBtnActive,
              ]}
              disabled={playersSwitchBusy}
              onPress={() => setViewPostseasonStats(true)}
              activeOpacity={0.7}
            >
              <Text
                style={[
                  styles.seasonSegmentText,
                  viewPostseasonStats && styles.seasonSegmentTextActive,
                ]}
              >
                季后赛
              </Text>
            </TouchableOpacity>
          </View>
        )}
        <View style={styles.sectionsList}>
          {playersSwitchBusy ? (
            <View style={{ paddingHorizontal: 16, paddingTop: 8 }}>
              {[1, 2].map((i) => (
                <View key={i} style={styles.skeletonSection}>
                  <Skeleton width={width - 32} height={100} borderRadius={16} />
                  <View style={{ marginTop: 12 }}>
                    {[1, 2, 3].map((j) => (
                      <View key={j} style={styles.skeletonPlayerRow}>
                        <Skeleton width={24} height={24} borderRadius={12} />
                        <Skeleton width={32} height={32} borderRadius={16} style={{ marginLeft: 12 }} />
                        <Skeleton width={120} height={16} style={{ marginLeft: 12 }} />
                        <View style={{ flex: 1 }} />
                        <Skeleton width={40} height={16} />
                      </View>
                    ))}
                  </View>
                </View>
              ))}
            </View>
          ) : sectionsWithData.length > 0 ? (
            <>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categories}>
                {sectionsWithData.map(section => {
                  const active = current.statName === section.statName;
                  return (
                    <TouchableOpacity key={section.statName} onPress={() => setCategory(section.statName)}
                      style={[styles.category, active && { backgroundColor: COLORS.accentSoft }]}>
                      <Text style={{ color: active ? COLORS.accent : COLORS.muted, fontWeight: '600' }}>{section.title}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
              {renderStatSection(current)}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="stats-chart-outline" size={28} color={COLORS.textSecondary} />
              <Text style={styles.emptyTitle}>{emptyTitle}</Text>
              <Text style={styles.emptyMessage}>{emptyMessage}</Text>
              <TouchableOpacity style={styles.emptyRetryButton} onPress={() => refetch()}>
                <Text style={styles.emptyRetryText}>重新加载</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  searchButton: { height: 44, width: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  waiting: { alignItems: 'center', paddingTop: 108, gap: 12 },
  waitTime: { fontSize: 14, color: COLORS.muted },
  search: { marginHorizontal: 16, marginTop: 12, backgroundColor: COLORS.card, color: COLORS.textMain, fontSize: 16, paddingHorizontal: 14, minHeight: 44, borderRadius: 12 },
  metrics: { flexDirection: 'row', marginHorizontal: 16 },
  metric: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 46 },
  hint: { color: COLORS.muted, fontSize: 12, paddingVertical: 8 },
  dailyRow: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  dailyIdentity: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 8, paddingVertical: 12 },
  dailyRank: { width: 26, color: COLORS.muted, textAlign: 'center', fontSize: 13 },
  dailyName: { fontSize: 16, fontWeight: '600', color: COLORS.textMain },
  dailyMeta: { fontSize: 12, marginTop: 4, color: COLORS.muted },
  dailyScore: { fontSize: 20, fontWeight: '700', color: COLORS.accent, fontVariant: ['tabular-nums'] },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  errorTitle: {
    color: COLORS.textMain,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 12,
    marginBottom: 16,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  retryButtonText: {
    color: COLORS.textMain,
    fontWeight: '600',
  },
  seasonSegmentRow: {
    flexDirection: 'row',
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 8,
    backgroundColor: COLORS.card,
    borderRadius: 10,
    padding: 4,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  seasonSegmentRowBusy: {
    opacity: 0.55,
  },
  seasonSegmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 8,
  },
  seasonSegmentBtnActive: {
    backgroundColor: COLORS.accent + '22',
  },
  seasonSegmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  seasonSegmentTextActive: {
    color: COLORS.accent,
  },
  scrollView: {
    flex: 1,
  },
  sectionsList: {
    paddingTop: 10,
  },
  emptyState: {
    marginHorizontal: 16,
    marginTop: 96,
    padding: 24,
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.divider,
  },
  emptyTitle: {
    color: COLORS.textMain,
    fontSize: 17,
    fontWeight: '700',
    marginTop: 12,
  },
  emptyMessage: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    textAlign: 'center',
    marginTop: 6,
  },
  emptyRetryButton: {
    marginTop: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: COLORS.cardSecondary,
    borderRadius: 18,
  },
  emptyRetryText: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '700',
  },
  statSection: {
    marginBottom: 20,
  },
  categories: { paddingHorizontal: 16, gap: 8, paddingVertical: 10 },
  category: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: COLORS.card },
  statCaption: { color: COLORS.muted, marginHorizontal: 16, marginTop: 6, fontSize: 13 },
  playersGrid: { paddingHorizontal: 16 },
  playerAvatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.cardElevated },
  playerTeamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    gap: 4,
  },
  teamLogoSmall: {
    width: 14,
    height: 14,
  },
  gpText: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 2,
  },
  skeletonSection: {
    paddingHorizontal: 16,
    marginBottom: 32,
  },
  skeletonPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
  },
});
