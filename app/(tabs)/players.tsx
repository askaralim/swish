import { useState, useEffect, useMemo, useRef } from 'react';
import { 
  View, 
  Text, 
  ScrollView, 
  StyleSheet, 
  TouchableOpacity, 
  Image, 
  Dimensions, 
  Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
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
import { AnimatedSection } from '../../src/components/AnimatedSection';
import { Skeleton } from '../../src/components/Skeleton';
import { ErrorState } from '../../src/components/ErrorState';
import { ScreenHeader } from '../../src/components/ScreenHeader';

const { width } = Dimensions.get('window');

export default function PlayersStatsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [viewPostseasonStats, setViewPostseasonStats] = useState(false);
  const [category, setCategory] = useState('avgPoints');
  const positionFilter = 'all-positions';
  const playersStatsMetaSticky = useRef<PlayerStatsResponse['seasonMeta']>(undefined);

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
    queryFn: ({ signal }) =>
      fetchPlayerStats({
        season: effectiveSeason,
        position: positionFilter,
        limit: 100,
        signal,
      }),
  });

  useEffect(() => {
    if (data?.seasonMeta) {
      playersStatsMetaSticky.current = data.seasonMeta;
    }
  }, [data?.seasonMeta]);

  const showPostseasonStatsToggle =
    data?.seasonMeta?.postseasonAvailable === true ||
    playersStatsMetaSticky.current?.postseasonAvailable === true;

  const isColdStartPlayers = isPending && !data && !playersStatsMetaSticky.current;
  const playersSwitchBusy = isFetching && (isPending || !data);

  useEffect(() => {
    if (!showPostseasonStatsToggle && viewPostseasonStats) {
      setViewPostseasonStats(false);
    }
  }, [showPostseasonStatsToggle, viewPostseasonStats]);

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

    const getRankBadgeColor = () => {
      if (rank === 1) return '#FCD34D'; // Gold
      if (rank === 2) return '#D1D5DB'; // Silver
      if (rank === 3) return '#FED7AA'; // Bronze
      return 'transparent';
    };

    return (
      <TouchableOpacity
        key={`${player.id}-${statName}`}
        style={styles.playerCard}
        activeOpacity={0.7}
        onPress={() => router.push(`/player/${player.id}`)}
      >
        <View style={styles.cardRankContainer}>
          <View style={[styles.rankBadge, rank <= 3 && { backgroundColor: getRankBadgeColor() }]}>
            <Text style={[styles.rankText, rank <= 3 && { color: '#000' }]}>{rank}</Text>
          </View>
        </View>

        <View style={styles.cardAvatarContainer}>
          <Image 
            source={{ uri: player.headshot || `https://a.espncdn.com/i/headshots/nba/600/${player.id}.png` }} 
            style={styles.playerAvatar} 
          />
        </View>

        <View style={styles.cardInfo}>
          <Text style={styles.playerName} numberOfLines={1}>{player.name}</Text>
          <View style={styles.playerTeamRow}>
            {player.teamLogo && (
              <Image source={{ uri: player.teamLogo }} style={styles.teamLogoSmall} />
            )}
            <Text style={styles.teamNameSmall} numberOfLines={1}>{player.teamNameZhCN}</Text>
          </View>
        </View>

        <View style={styles.cardStat}>
          <Text style={[styles.statValueText, rank === 1 && { color: '#FCD34D' }]}>{statValue}</Text>
        </View>
      </TouchableOpacity>
    );
  };

  const renderStatSection = (section: typeof STAT_SECTIONS[0], index: number) => {
    const categoryData = data?.topPlayersByStat[section.statName];
    if (!categoryData || !categoryData.players || categoryData.players.length === 0) {
      return null;
    }

    // Show top 9 players
    const top9 = categoryData.players.slice(0, 9);

    return (
      <AnimatedSection key={section.statName} index={index} visible={!!data && !isRefetching}>
        <View style={styles.statSection}>
          <Text style={styles.statCaption}>{section.title} · 场均排名</Text>
          <View style={styles.playersGrid}>
            {top9.map((player) => renderPlayerCard(player, section.statName))}
          </View>
        </View>
      </AnimatedSection>
    );
  };

  if (isColdStartPlayers) {
    return (
      <View style={styles.container}>
        <ScreenHeader
          title="赛季表现"
          subtitle={getSeasonSubtitle(SEASON_TYPES.REGULAR, leagueDisplay)}
          insetsTop={insets.top}
        />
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

  if (error && !isRefetching) {
    return (
      <ErrorState 
        message={error instanceof Error ? error.message : '无法获取球员榜单'} 
        onRetry={refetch} 
      />
    );
  }

  const headerSubtitle = showPostseasonStatsToggle
    ? getSeasonSubtitle(
        viewPostseasonStats ? SEASON_TYPES.POSTSEASON : SEASON_TYPES.REGULAR,
        leagueDisplay
      )
    : data?.metadata
      ? leagueDisplay
        ? `${leagueDisplay} 赛季 • ${data.metadata.seasonType}`
        : `${data.metadata.season} • ${data.metadata.seasonType}`
      : getSeasonSubtitle(SEASON_TYPES.REGULAR, leagueDisplay);
  const emptyTitle = viewPostseasonStats ? '暂无季后赛榜单' : '暂无常规赛榜单';
  const emptyMessage = viewPostseasonStats
    ? '季后赛数据可用后会显示在这里。'
    : '当前赛季榜单暂时没有可显示的数据。';

  return (
    <View style={styles.container}>
      <ScreenHeader title="赛季表现" subtitle={headerSubtitle} insetsTop={insets.top} />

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
              {renderStatSection(current, 0)}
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
  categories: { paddingHorizontal: 14, gap: 8, paddingVertical: 10 },
  category: { borderRadius: 12, paddingHorizontal: 16, paddingVertical: 11, backgroundColor: COLORS.card },
  statCaption: { color: COLORS.muted, marginHorizontal: 16, marginTop: 6, fontSize: 13 },
  playersGrid: {
    paddingHorizontal: 12,
    marginTop: 10,
  },
  playerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 0.5,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  cardRankContainer: {
    width: 24,
    alignItems: 'center',
  },
  rankBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rankText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '800',
  },
  cardAvatarContainer: {
    marginHorizontal: 12,
  },
  playerAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.header,
  },
  cardInfo: {
    flex: 1,
  },
  playerName: {
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '600',
  },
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
  teamNameSmall: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  cardStat: {
    alignItems: 'flex-end',
    width: 70,
  },
  statValueText: {
    color: COLORS.textMain,
    fontSize: 18,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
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
