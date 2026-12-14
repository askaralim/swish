import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { useAnimatedValue } from '../../src/utils/useAnimatedValue';
import { FavoriteButton } from '../../src/components/Favorite';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import React, { useState, useEffect, useMemo } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  ActivityIndicator, 
  Dimensions, 
  Animated,
  Platform 
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { 
  fetchPlayerDetails, 
  fetchPlayerBio, 
  fetchPlayerCurrentStats, 
  fetchPlayerRegularStats, 
  fetchPlayerGameLog 
} from '../../src/services/api';
import { getTeamImage } from '../../src/utils/teamImages';
import { COLORS, MOTION } from '../../src/constants/theme';
import { AnimatedSection } from '../../src/components/AnimatedSection';
import { Skeleton } from '../../src/components/Skeleton';
import { ErrorState } from '../../src/components/ErrorState';
import { DetailScreenHeader } from '../../src/components/DetailScreenHeader';
import { usePostHog } from 'posthog-react-native';
import { goBackOrReplace } from '../../src/utils/navigation';

const { width } = Dimensions.get('window');
const HEADER_EXPANDED_HEIGHT = 108;
const HEADER_COLLAPSED_HEIGHT = 108;

export default function PlayerDetailScreen() {
  const { id: playerId } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const posthog = usePostHog();
  const [activeTab, setActiveTab] = useState<'overview' | 'stats' | 'log'>('overview');
  
  const scrollY = useAnimatedValue(0);
  const headerOpacity = useAnimatedValue(0);
  const tabIndicatorPos = useAnimatedValue(0);
  const tabContentAnim = useAnimatedValue(0);

  const { data: details, isLoading: isLoadingDetails, error: detailsError, refetch } = useQuery({
    queryKey: ['playerDetails', playerId],
    queryFn: () => fetchPlayerDetails(playerId),
    staleTime: 300000,
  });

  const { data: bio } = useQuery({
    queryKey: ['playerBio', playerId],
    queryFn: () => fetchPlayerBio(playerId),
    enabled: !!playerId,
    staleTime: 300000,
  });

  const { data: currentStats, isLoading: isLoadingCurrentStats } = useQuery({
    queryKey: ['playerCurrentStats', playerId],
    queryFn: () => fetchPlayerCurrentStats(playerId),
    enabled: !!playerId,
    staleTime: 300000,
  });

  const { data: regularStats, isError: regularStatsError, refetch: retryRegularStats } = useQuery({
    queryKey: ['playerRegularStats', playerId],
    queryFn: () => fetchPlayerRegularStats(playerId),
    enabled: !!playerId && activeTab === 'stats',
    staleTime: 300000,
  });

  const { data: gameLog, isError: gameLogError, refetch: retryGameLog } = useQuery({
    queryKey: ['playerGameLog', playerId],
    queryFn: () => fetchPlayerGameLog(playerId),
    enabled: !!playerId,
    staleTime: 300000,
  });

  const kpis = useMemo(() => {
    if (!currentStats?.stats) return [];
    const s = currentStats.stats;
    return [
      { label: '得分', value: s.avgPoints || '0.0' },
      { label: '篮板', value: s.avgRebounds || '0.0' },
      { label: '助攻', value: s.avgAssists || '0.0' },
      { label: '命中率', value: s.fieldGoalPct ? `${s.fieldGoalPct}%` : '0.0%' },
      { label: '抢断', value: s.avgSteals || '0.0' },
      { label: '盖帽', value: s.avgBlocks || '0.0' },
      { label: '三分率', value: s.threePointFieldGoalPct ? `${s.threePointFieldGoalPct}%` : '0.0%' },
      { label: '罚球率', value: s.freeThrowPct ? `${s.freeThrowPct}%` : '0.0%' },
    ];
  }, [currentStats]);

  const isDataLoaded = Boolean(!isLoadingDetails && details);
  useEffect(() => {
    if (!isLoadingDetails && details) {
      posthog.capture('player_viewed', {
        player_id: playerId,
        player_name: details.name,
        team: details.team?.abbreviation ?? null,
      });
      Animated.timing(headerOpacity, {
        toValue: 1,
        duration: MOTION.Fast,
        easing: MOTION.AppleEasing,
        useNativeDriver: false,
      }).start();
    }
  }, [isLoadingDetails, details, headerOpacity]);

  const handleTabChange = (tab: 'overview' | 'stats' | 'log') => {
    if (tab === activeTab) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    posthog.capture('player_tab_changed', {
      player_id: playerId,
      tab,
      previous_tab: activeTab,
    });
    const targetPos = tab === 'overview' ? 0 : tab === 'stats' ? 1 : 2;

    Animated.parallel([
      Animated.timing(tabIndicatorPos, {
        toValue: targetPos,
        duration: MOTION.Standard,
        easing: MOTION.AppleEasing,
        useNativeDriver: false,
      }),
      Animated.timing(tabContentAnim, {
        toValue: 1,
        duration: MOTION.Fast,
        easing: MOTION.AppleEasing,
        useNativeDriver: false,
      })
    ]).start(() => {
      setActiveTab(tab);
      tabContentAnim.setValue(0);
    });
  };

  if (isLoadingDetails) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { height: HEADER_EXPANDED_HEIGHT + insets.top, paddingTop: insets.top, backgroundColor: COLORS.header }]}>
          <DetailScreenHeader onBack={() => goBackOrReplace(router, '/players')} paddingTop={0}>
          <View style={styles.expandedContent}>
            <View style={styles.headerTop}>
              <Skeleton width={80} height={80} borderRadius={40} />
              <View style={styles.headerInfo}>
                <Skeleton width={80} height={12} />
                <Skeleton width={150} height={28} style={{ marginTop: 8 }} />
                <Skeleton width={100} height={14} style={{ marginTop: 8 }} />
              </View>
            </View>
          </View>
          </DetailScreenHeader>
        </View>
        <ScrollView style={{ marginTop: HEADER_EXPANDED_HEIGHT + insets.top + 12 }} contentContainerStyle={{ padding: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 24 }}>
            {[1, 2, 3, 4].map(i => (
              <Skeleton key={i} width={(width - 64) / 4} height={60} borderRadius={12} />
            ))}
          </View>
          <Skeleton width="100%" height={150} borderRadius={16} style={{ marginBottom: 24 }} />
          <Skeleton width="100%" height={200} borderRadius={16} />
        </ScrollView>
      </View>
    );
  }

  if (detailsError) {
    return (
      <ErrorState 
        message={detailsError instanceof Error ? detailsError.message : '无法获取球员详情'} 
        onRetry={refetch} 
      />
    );
  }

  if (!details) return null;

  // Animations
  const headerHeight = scrollY.interpolate({
    inputRange: [0, 120],
    outputRange: [HEADER_EXPANDED_HEIGHT + insets.top, HEADER_COLLAPSED_HEIGHT + insets.top],
    extrapolate: 'clamp',
  });

  // --- Render Helpers ---

  const renderKPIStats = () => {
    if (isLoadingCurrentStats) {
      return (
        <View style={[styles.kpiContainer, { height: 160, justifyContent: 'center' }]}>
          <ActivityIndicator size="small" color={COLORS.textSecondary} />
        </View>
      );
    }
    
    if (kpis.length === 0) return null;

    return (
      <View style={styles.kpiContainer}>
        {kpis.map((kpi, idx) => (
          <View 
            key={idx} 
            style={[
              styles.kpiBox, 
              idx >= 4 && { marginTop: 16, borderTopWidth: 0.5, borderTopColor: COLORS.divider, paddingTop: 16 },
              (idx === 3 || idx === 7) && { borderRightWidth: 0 }
            ]}
          >
            <Text style={styles.kpiValue}>{kpi.value}</Text>
            <Text style={styles.kpiLabel}>{kpi.label}</Text>
          </View>
        ))}
      </View>
    );
  };

  const renderOverviewTab = () => (
    <View style={styles.tabContent}>
      <AnimatedSection index={0} visible={isDataLoaded}>
        {!!gameLog?.events?.length && <TouchableOpacity style={styles.section} onPress={() => handleTabChange('log')}>
          <Text style={styles.sectionHeader}>最近 {Math.min(5, gameLog.events.length)} 场 · 得分 ›</Text>
          <View style={styles.logCard}>
            <View style={styles.logRow}>
              {gameLog.events.slice(0, 5).map((event: any) => (
                <View key={event.eventId} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                  <Text style={styles.logStatValue}>{event.stats?.[0] ?? '—'}</Text>
                  <Text style={styles.logStatLabel}>{event.opponent?.abbreviation}</Text>
                </View>
              ))}
            </View>
          </View>
        </TouchableOpacity>}
        {!!kpis.length && <Text style={styles.sectionHeader}>{currentStats?.season} 赛季场均</Text>}
        {renderKPIStats()}
      </AnimatedSection>

      <AnimatedSection index={1} visible={isDataLoaded}>
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>资料</Text>
          <View style={styles.infoCard}>
            <View style={styles.infoRow}>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>身高</Text>
                <Text style={styles.infoValue}>{details.height || '-'}</Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>体重</Text>
                <Text style={styles.infoValue}>{details.weight || '-'}</Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>年龄</Text>
                <Text style={styles.infoValue}>{details.age || '-'}</Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 16, borderTopWidth: 0.5, borderTopColor: COLORS.divider, paddingTop: 16 }]}>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>大学</Text>
                <Text style={styles.infoValue} numberOfLines={1}>{details.college || '-'}</Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>选秀</Text>
                <Text style={styles.infoValue} numberOfLines={1}>{details.draft || '-'}</Text>
              </View>
            </View>
            <View style={[styles.infoRow, { marginTop: 16, borderTopWidth: 0.5, borderTopColor: COLORS.divider, paddingTop: 16 }]}>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>球龄</Text>
                <Text style={styles.infoValue}>{details.experience || '-'}</Text>
              </View>
              <View style={styles.infoCol}>
                <Text style={styles.infoLabel}>生日</Text>
                <Text style={styles.infoValue}>{details.dob || '-'}</Text>
              </View>
            </View>
          </View>
        </View>
      </AnimatedSection>

      {bio?.awards && bio.awards.length > 0 && (
        <AnimatedSection index={2} visible={isDataLoaded}>
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>荣誉</Text>
            <View style={styles.infoCard}>
              {bio.awards.map((award: any, idx: number) => (
                <View key={idx} style={[styles.awardRow, idx > 0 && styles.awardDivider]}>
                  <Ionicons name="trophy-outline" size={16} color={COLORS.accent} />
                  <Text style={styles.awardText}>{award.displayCount} {award.name}</Text>
                </View>
              ))}
            </View>
          </View>
        </AnimatedSection>
      )}
    </View>
  );

  const renderStatsTab = () => {
    if (!regularStats && regularStatsError) return <ErrorState message="数据加载失败" onRetry={() => retryRegularStats()} />;
    if (!regularStats) return <ActivityIndicator size="small" color={COLORS.textSecondary} style={{marginTop: 40}} />;

    const labels = regularStats.labels || [];
    const stats = regularStats.statistics || [];
    const totals = regularStats.totals || [];

    return (
      <View style={styles.tabContent}>
        <AnimatedSection index={0} visible={isDataLoaded}>
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionHeader}>常规赛场均数据</Text>
              <View style={styles.tableHint}>
                <Text style={styles.tableHintText}>左右滑动</Text>
                <Ionicons name="swap-horizontal" size={13} color={COLORS.textSecondary} />
              </View>
            </View>
            
            <View style={styles.gridContainer}>
              <View style={styles.pinnedColumn}>
                <View style={styles.tableHeader}>
                  <Text style={styles.seasonCol}>赛季</Text>
                </View>
                {stats.map((row: any, idx: number) => (
                  <View key={`season-${idx}`} style={styles.tableRow}>
                    <Text style={styles.seasonColText}>{row.season}</Text>
                  </View>
                ))}
                {totals.length > 0 && (
                  <View style={styles.totalsRow}>
                    <Text style={styles.seasonColTotal}>生涯</Text>
                  </View>
                )}
              </View>

              <ScrollView
                horizontal
                nestedScrollEnabled
                directionalLockEnabled={false}
                showsHorizontalScrollIndicator
                indicatorStyle="white"
                style={styles.statsScroll}
                contentContainerStyle={styles.statsScrollContent}
              >
                <View style={styles.statsTable}>
                  <View style={styles.tableHeader}>
                    {labels.map((label: string, idx: number) => (
                      <Text key={idx} style={styles.statCol}>{label}</Text>
                    ))}
                  </View>
                  
                  {stats.map((row: any, idx: number) => (
                    <View key={`row-${idx}`} style={styles.tableRow}>
                      {row.stats.map((val: string, sIdx: number) => (
                        <Text key={sIdx} style={styles.statColText}>{val}</Text>
                      ))}
                    </View>
                  ))}

                  {totals.length > 0 && (
                    <View style={styles.totalsRow}>
                      {totals.map((val: string, idx: number) => (
                        <Text key={idx} style={styles.statColTotal}>{val}</Text>
                      ))}
                    </View>
                  )}
                </View>
              </ScrollView>
            </View>
          </View>
        </AnimatedSection>
      </View>
    );
  };

  const renderLogTab = () => {
    if (!gameLog && gameLogError) return <ErrorState message="数据加载失败" onRetry={() => retryGameLog()} />;
    if (!gameLog) return <ActivityIndicator size="small" color={COLORS.textSecondary} style={{marginTop: 40}} />;

    const events = gameLog.events || [];

    return (
      <View style={styles.tabContent}>
        <AnimatedSection index={0} visible={isDataLoaded}>
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>最近5场比赛</Text>
            <View style={styles.logCard}>
              {events.map((event: any, idx: number) => {
                const isWin = event.gameResult === 'W';
                const pts = event.stats[0];
                const reb = event.stats[1];
                const ast = event.stats[2];

                return (
                  <TouchableOpacity
                    key={event.eventId || idx}
                    style={[styles.logRow, idx < events.length - 1 && styles.logDivider]}
                    onPress={() => {
                      if (event.eventId) {
                        posthog.capture('game_log_game_tapped', {
                          player_id: playerId,
                          game_id: event.eventId,
                          opponent: event.opponent?.abbreviation ?? null,
                          game_result: event.gameResult ?? null,
                        });
                        router.push(`/game/${event.eventId}`);
                      }
                    }}
                  >
                    <View style={styles.logLeft}>
                      <Text style={styles.logDate}>{event.gameDate ? new Date(event.gameDate).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' }) : '-'}</Text>
                      <View style={styles.logMatchup}>
                        <Image source={getTeamImage(event.opponent?.abbreviation)} style={styles.logTeamLogo} />
                        <Text style={styles.logOpponent}>{event.atVs === 'at' || event.atVs === '@' ? '客' : '主'} {event.opponent?.nameZhCN || event.opponent?.abbreviation || '-'}</Text>
                      </View>
                    </View>
                    
                    <View style={styles.logRight}>
                      <View style={styles.logStatGroup}>
                        <Text style={styles.logStatValue}>{pts}</Text>
                        <Text style={styles.logStatLabel}>得分</Text>
                      </View>
                      <View style={styles.logStatGroup}>
                        <Text style={styles.logStatValue}>{reb}</Text>
                        <Text style={styles.logStatLabel}>篮板</Text>
                      </View>
                      <View style={styles.logStatGroup}>
                        <Text style={styles.logStatValue}>{ast}</Text>
                        <Text style={styles.logStatLabel}>助攻</Text>
                      </View>
                      <View style={[styles.logResult, { backgroundColor: isWin ? COLORS.win : COLORS.loss }]}>
                        <Text style={styles.logResultText}>{isWin ? '胜' : event.gameResult === 'L' ? '负' : '—'}</Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </AnimatedSection>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      {/* Animated Header */}
      <Animated.View style={[styles.header, { height: headerHeight, paddingTop: insets.top, opacity: headerOpacity }]}>
        <DetailScreenHeader
          onBack={() => goBackOrReplace(router, '/players')}
          right={<FavoriteButton kind="player" id={String(playerId)} name={details.name} teamAbbreviation={details.team?.abbreviation} />}
          leading={
            <View style={styles.identityRow}>
              <View style={styles.identityPhoto}>
                <PlayerPortrait id={playerId} uri={details.photo} style={styles.mainPhoto} />
              </View>
              <View style={styles.identityText}>
                <View style={styles.teamRow}>
                  {details.team?.abbreviation && (
                    <Image source={getTeamImage(details.team.abbreviation)} style={styles.teamLogo} />
                  )}
                  <Text style={styles.teamName} numberOfLines={1}>
                    {details.team?.cityZhCN} {details.team?.nameZhCN || details.team?.abbreviation || '自由球员'}
                  </Text>
                </View>
                <Text style={styles.playerNameMain} numberOfLines={1}>{details.name}</Text>
                <Text style={styles.playerMeta} numberOfLines={1}>
                  {details.jersey?.replace('##', '') || '-'} • {details.position || '-'}
                </Text>
              </View>
            </View>
          }
          navBarHeight={64}
          paddingTop={0}
        >
        {/* Tabs */}
        <View style={styles.tabsContainer}>
          <View style={styles.tabs}>
            <TouchableOpacity onPress={() => handleTabChange('overview')} style={styles.tab}>
              <Text style={[styles.tabText, activeTab === 'overview' && styles.tabTextActive]}>概览</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleTabChange('stats')} style={styles.tab}>
              <Text style={[styles.tabText, activeTab === 'stats' && styles.tabTextActive]}>赛季数据</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => handleTabChange('log')} style={styles.tab}>
              <Text style={[styles.tabText, activeTab === 'log' && styles.tabTextActive]}>比赛日志</Text>
            </TouchableOpacity>
          </View>
          <Animated.View style={[styles.tabIndicator, { 
            left: tabIndicatorPos.interpolate({
              inputRange: [0, 1, 2],
              outputRange: [0, width / 3, (width / 3) * 2]
            }) 
          }]} />
        </View>
        </DetailScreenHeader>
      </Animated.View>

      {/* Main Scroll Content */}
      <Animated.ScrollView
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: false }
        )}
        scrollEventThrottle={16}
        contentContainerStyle={{ paddingTop: HEADER_EXPANDED_HEIGHT + insets.top + 12 }}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View style={{ 
          opacity: headerOpacity,
          transform: [{
            translateX: tabContentAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 16]
            })
          }, {
            scale: tabContentAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [1, 0.98]
            })
          }]
        }}>
          {activeTab === 'overview' ? renderOverviewTab() : 
           activeTab === 'stats' ? renderStatsTab() : renderLogTab()}
        </Animated.View>

        {/* Bottom Spacer */}
        <View style={{ height: insets.bottom + 40 }} />
      </Animated.ScrollView>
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
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: COLORS.header,
    zIndex: 100,
    overflow: 'hidden',
  },
  navBar: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  iconButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  compactHeader: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  compactPhoto: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2c2c2e',
  },
  compactTitle: {
    color: COLORS.textMain,
    fontSize: 17,
    fontWeight: '700',
  },
  expandedContent: {
    height: HEADER_EXPANDED_HEIGHT - 46,
    paddingHorizontal: 16,
    paddingTop: 4,
    justifyContent: 'flex-start',
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minWidth: 0,
  },
  identityPhoto: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1c1c1e',
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: '#2c2c2e',
    flexShrink: 0,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  photoContainer: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1c1c1e',
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#2c2c2e',
  },
  initialsHero: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  initialsHeroText: {
    color: COLORS.textSecondary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 2,
  },
  mainPhoto: {
    width: '100%',
    height: '100%',
  },
  headerInfo: {
    flex: 1,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  teamLogo: {
    width: 20,
    height: 20,
  },
  teamName: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  playerNameMain: {
    color: COLORS.textMain,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.5,
  },
  playerMeta: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  tabsContainer: {
    height: 44,
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
    backgroundColor: COLORS.header,
  },
  tabs: {
    flexDirection: 'row',
    height: '100%',
  },
  tab: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.textMain,
  },
  tabIndicator: {
    position: 'absolute',
    bottom: 0,
    width: width / 3,
    height: 2,
    backgroundColor: COLORS.accent,
  },
  tabContent: {
    paddingHorizontal: 16,
  },
  kpiContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    paddingVertical: 16,
    marginBottom: 24,
  },
  kpiBox: {
    width: '25%',
    alignItems: 'center',
    borderRightWidth: 0.5,
    borderRightColor: COLORS.divider,
  },
  kpiValue: {
    color: COLORS.textMain,
    fontSize: 20,
    fontWeight: '800',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  kpiLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 4,
  },
  section: {
    marginBottom: 24,
  },
  sectionHeader: {
    color: COLORS.textMain,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  tableHint: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: COLORS.cardSecondary,
  },
  tableHintText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  infoCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
  },
  infoRow: {
    flexDirection: 'row',
  },
  infoCol: {
    flex: 1,
  },
  infoLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
    textTransform: 'uppercase',
  },
  infoValue: {
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '600',
  },
  awardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  awardDivider: {
    borderTopWidth: 0.5,
    borderTopColor: COLORS.divider,
  },
  awardText: {
    color: COLORS.textMain,
    fontSize: 14,
    fontWeight: '500',
    flex: 1,
  },
  gridContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    overflow: 'hidden',
    paddingVertical: 12,
    paddingLeft: 12,
  },
  pinnedColumn: {
    width: 76,
    backgroundColor: COLORS.card,
    zIndex: 1,
    borderRightWidth: 0.5,
    borderRightColor: COLORS.divider,
  },
  statsScroll: {
    flex: 1,
  },
  statsScrollContent: {
    paddingLeft: 8,
    paddingRight: 18,
  },
  statsTable: {
    minWidth: 52 * 12,
  },
  tableHeader: {
    flexDirection: 'row',
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
    paddingBottom: 8,
    marginBottom: 8,
    height: 32,
  },
  seasonCol: {
    width: 76,
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  statCol: {
    width: 52,
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  tableRow: {
    flexDirection: 'row',
    height: 38,
    borderBottomWidth: 0.5,
    borderBottomColor: 'rgba(255,255,255,0.03)',
    alignItems: 'center',
  },
  seasonColText: {
    width: 76,
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
  },
  statColText: {
    width: 52,
    textAlign: 'center',
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  totalsRow: {
    flexDirection: 'row',
    height: 44,
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: COLORS.divider,
    alignItems: 'center',
  },
  seasonColTotal: {
    width: 76,
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
  },
  statColTotal: {
    width: 52,
    textAlign: 'center',
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  logCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 4,
  },
  logRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  logDivider: {
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
  },
  logLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logDate: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    width: 40,
  },
  logMatchup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logTeamLogo: {
    width: 20,
    height: 20,
  },
  logOpponent: {
    color: COLORS.textMain,
    fontSize: 14,
    fontWeight: '600',
  },
  logRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logStatGroup: {
    alignItems: 'center',
    width: 32,
  },
  logStatValue: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  logStatLabel: {
    color: COLORS.textSecondary,
    fontSize: 8,
    fontWeight: '600',
    marginTop: 2,
  },
  logResult: {
    width: 24,
    height: 24,
    borderRadius: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logResultText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '800',
  },
});
