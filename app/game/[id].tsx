import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  ScrollView, 
  Image, 
  TouchableOpacity, 
  ActivityIndicator,
  useWindowDimensions,
  Platform,
  Alert
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import { 
  fetchGameDetail, 
  fetchGameSummary, 
  fetchTeamOverview,
} from '../../src/services/api';
import { getTeamImage } from '../../src/utils/teamImages';
import { COLORS } from '../../src/constants/theme';

import { Skeleton } from '../../src/components/Skeleton';
import { ErrorState } from '../../src/components/ErrorState';
import { DetailScreenHeader } from '../../src/components/DetailScreenHeader';
import { usePostHog } from 'posthog-react-native';
import { goBackOrReplace } from '../../src/utils/navigation';

// --- Types ---
interface Period {
  period: number;
  score: number;
  periodType: string;
}

interface Team {
  id: string;
  name: string;
  nameZhCN: string;
  city: string;
  cityZhCN: string;
  abbreviation: string;
  logo: string;
  wins: number;
  losses: number;
  score: number;
  periods: Period[];
  topPerformers?: {
    points: any[];
    rebounds: any[];
    assists: any[];
    plusMinus: any[];
  };
}

interface Athlete {
  athleteId: string;
  gis?: number;
  name: string;
  shortName: string;
  headshot: string;
  position: string;
  starter: boolean;
  didNotPlay: boolean;
  reason?: string;
  stats: {
    minutes: string;
    points: string;
    rebounds: string;
    assists: string;
    plusMinus: string;
    [key: string]: string;
  };
}

interface TeamStatItem {
  name: string;
  displayValue: string;
  label: string;
  abbreviation?: string;
}

interface TeamStats {
  id: string;
  name: string;
  nameZhCN?: string;
  abbreviation: string;
  logo: string;
  homeAway: 'home' | 'away';
  statistics: TeamStatItem[];
  starters: Athlete[];
  bench: Athlete[];
  didNotPlay: Athlete[];
  topPerformers?: {
    points: any[];
    rebounds: any[];
    assists: any[];
    plusMinus: any[];
  };
}

interface Injury {
  playerId: string;
  name: string;
  headshot: string;
  position: string;
  status: string;
  statusText: string;
  date: string;
  teamId: string;
  teamAbbreviation: string;
  teamName: string;
  teamNameZhCN: string;
}

interface GameDetail {
  gameId: string;
  date?: string;
  gameDate?: string;
  dateFormatted?: {
    date?: string;
    dateTime?: string;
  };
  gameEtFormatted?: {
    time?: string;
    date?: string;
    dateTime?: string;
  };
  gameStatusText: string;
  gameStatus: number;
  period: number;
  gameClock: string;
  homeTeam: Team;
  awayTeam: Team;
  seasonSeries: {
    games: any[];
  };
  injuries?: {
    away: Injury[];
    home: Injury[];
    gameStarted: boolean;
  };
  boxscore?: {
    teamStatistics?: {
      team1: any;
      team2: any;
    };
    teams: TeamStats[];
    gameMVP?: any;
  };
}

export default function GameDetailScreen() {
  const { id, from } = useLocalSearchParams<{ id: string; from?: string }>();
  return <GameDetailContent key={id} id={id} from={from} />;
}

function GameDetailContent({ id, from }: { id: string; from?: string }) {
  const router = useRouter();
  const posthog = usePostHog();

  const handleBack = () => {
    if (from === 'fullgames') {
      goBackOrReplace(router, '/fullgames');
    } else {
      goBackOrReplace(router, '/');
    }
  };
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  // Four basic stats fit next to the pinned player column before scrolling.
  const cellWidth = { width: Math.max(36, Math.min(60, (width - 32 - 142) / 4)) };
  const labelStyle = [styles.columnLabel, cellWidth];
  const valueStyle = [styles.statCell, cellWidth];
  const [activeTab, setActiveTab] = useState<'game' | 'away' | 'home'>('game');
  const [expanded, setExpanded] = useState(false);
  const [showLeaders, setShowLeaders] = useState(false);

  // Data Fetching
  const { data: game, isLoading: isLoadingDetail, error: detailError, refetch } = useQuery<GameDetail>({
    queryKey: ['gameDetail', id],
    queryFn: () => fetchGameDetail(id),
    refetchInterval: (query) => {
      const data = query.state.data as GameDetail | undefined;
      return data?.gameStatus === 2 ? 15000 : data?.gameStatus === 1 ? 60000 : false;
    },
    // Ensure we don't use cached data when it's live
    staleTime: (query) => {
      const data = query.state.data as GameDetail | undefined;
      if (data?.gameStatus === 3) return 300000;
      return data?.gameStatus === 2 ? 0 : 5000;
    },
  });

  const { data: summaryData, isLoading: isLoadingSummary } = useQuery({
    queryKey: ['gameSummary', id],
    queryFn: () => fetchGameSummary(id),
    enabled: game?.gameStatus === 3,
    staleTime: 300000,
  });

  const { data: teamStatsAway, isLoading: isLoadingAway, isError: isErrorAway } = useQuery({
    queryKey: ['teamOverview', game?.awayTeam?.abbreviation],
    queryFn: () => fetchTeamOverview(game?.awayTeam?.abbreviation || ''),
    enabled: !!game?.awayTeam?.abbreviation && (Number(game?.gameStatus) === 1 || Number(game?.gameStatus) === 6),
  });

  const { data: teamStatsHome, isLoading: isLoadingHome, isError: isErrorHome } = useQuery({
    queryKey: ['teamOverview', game?.homeTeam?.abbreviation],
    queryFn: () => fetchTeamOverview(game?.homeTeam?.abbreviation || ''),
    enabled: !!game?.homeTeam?.abbreviation && (Number(game?.gameStatus) === 1 || Number(game?.gameStatus) === 6),
  });

  useEffect(() => {
    if (game?.gameStatus) {
      posthog.capture('game_viewed', {
        game_id: id,
        game_status: game.gameStatus,
        home_team: game.homeTeam?.abbreviation ?? null,
        away_team: game.awayTeam?.abbreviation ?? null,
      });
    }
  }, [id, game?.gameStatus, game?.homeTeam?.abbreviation, game?.awayTeam?.abbreviation, posthog]);

  const handleTabChange = (tab: 'game' | 'away' | 'home') => {
    if (tab === activeTab) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    posthog.capture('game_tab_changed', {
      game_id: id,
      tab,
      previous_tab: activeTab,
    });
    setActiveTab(tab);
  };

  if (!game) {
    return (
      <View style={styles.container}>
        <DetailScreenHeader paddingTop={insets.top} onBack={handleBack}
          center={<Text style={styles.sectionHeader}>比赛详情</Text>} />
        {isLoadingDetail ? (
          <View style={styles.loading}>
            <Skeleton width="100%" height={68} />
            <Skeleton width="85%" height={20} />
            <Skeleton width="100%" height={112} />
          </View>
        ) : <ErrorState message={detailError ? '比赛加载失败' : '比赛数据待更新'} onRetry={refetch} />}
      </View>
    );
  }

  const { homeTeam, awayTeam } = game;
  const teams = [awayTeam, homeTeam];
  const summary: string = teams.reduce((text: string, team) => {
    if (!team.nameZhCN || !team.name) return text;
    return text.replaceAll(`${team.city} ${team.name}`, team.nameZhCN).replaceAll(team.name, team.nameZhCN);
  }, summaryData?.summary || '');
  const isScheduled = Number(game.gameStatus) === 1 || Number(game.gameStatus) === 6;
  const isFinished = Number(game.gameStatus) === 3;
  const periods = Array.from({ length: Math.max(4, awayTeam.periods?.length ?? 0, homeTeam.periods?.length ?? 0) }, (_,i) => i+1);
  const points = (team: Team, n: number) => team.periods?.find(p => p.period === n)?.score;
  const verified = isFinished && teams.every(team =>
    periods.every(n => Number.isFinite(points(team, n))) &&
    periods.reduce((total, n) => total + Number(points(team, n)), 0) === Number(team.score));
  const winner = Number(awayTeam.score) > Number(homeTeam.score) ? 0 : 1;
  const loser = 1 - winner;
  // Only show period-end leads when the period totals reconcile with the final score.
  let lead = 0;
  const margins = verified ? periods.map(n => {
    lead += Number(points(awayTeam, n)) - Number(points(homeTeam, n));
    return lead;
  }) : [];

  // Legacy summaries can attribute fewer turnovers to the winner even when the totals disagree.
  const totals = game.boxscore?.teamStatistics;
  const turnovers = teams.map(team => [totals?.team1, totals?.team2]
    .find(row => row?.teamAbbreviation === team.abbreviation)?.turnovers);
  const moreTurnovers = turnovers.every(Number.isFinite) && turnovers[winner] > turnovers[loser];
  const win = teams[winner], loss = teams[loser];
  const final = `${win.nameZhCN}${win.score}比${loss.score}击败${loss.nameZhCN}。`;
  // Only strip the standalone result, never a play that happens to end with the score.
  const sentences = (summary.trim().match(/[^。！？]+[。！？]?/g) || []).filter(sentence => {
    if (sentence === final || sentence === `最终，${final}`) return false;
    return !(moreTurnovers && win.nameZhCN && sentence.startsWith(win.nameZhCN) &&
      /失误(?:比[^，。]+)?(?:更少|少了?\d+次)|失误控制更好/.test(sentence));
  });
  const recap = sentences.join('');
  const collapsible = recap.length > 135 && sentences.length > 2;
  const preview = collapsible && !expanded ? sentences.slice(0, 2).join('') : recap;
  const standouts = teams.flatMap((team, index) => {
    const box = game.boxscore?.teams?.find(row => row.homeAway === (index ? 'home' : 'away'));
    if (!box) return [];
    const [best] = [...(box.starters || []), ...(box.bench || [])]
      .filter(player => !player.didNotPlay && player.stats && Number.isFinite(player.gis))
      .sort((a,b) => Number(b.gis) - Number(a.gis));
    return best ? [{ team, player: best }] : [];
  });

  const scoreLabel = game.gameStatus === 1 ? game.gameEtFormatted?.time || '待定'
    : game.gameStatus === 6 ? '延期' : `${awayTeam.score ?? '–'} – ${homeTeam.score ?? '–'}`;
  const gameStatusLabel =
    game.gameStatus === 3 ? (periods.length > 4 ? '加时完场' : '完场') :
    game.gameStatus === 2 ? '' :
    game.gameStatus === 6 ? '' :
    game.gameStatus === 1 ? '未开赛' :
    game.gameStatusText?.toUpperCase();
  const liveClockLabel = game.gameStatus === 2 && game.period > 0
    ? `${game.period > 4 ? `OT${game.period - 4}` : `第${game.period}节`} ${game.gameClock || ''}`
    : '进行中';
  const expandedStatusLabel = game.gameStatus === 2 && liveClockLabel ? liveClockLabel : gameStatusLabel;
  const gameDateLabel: string | undefined = (() => {
    if (game.gameEtFormatted?.date) return game.gameEtFormatted.date;
    const gameWithDate = game as GameDetail;
    const rawDate =
      gameWithDate.dateFormatted?.date ||
      gameWithDate.dateFormatted?.dateTime ||
      gameWithDate.gameEtFormatted?.dateTime ||
      gameWithDate.gameDate ||
      gameWithDate.date;

    if (!rawDate) return undefined;
    if (!Number.isNaN(Date.parse(rawDate))) {
      const parsed = new Date(rawDate);
      return `${parsed.getMonth() + 1}月${parsed.getDate()}日`;
    }
    return rawDate;
  })();

  const navigateToPlayer = (playerId: string, playerName?: string) => {
    posthog.capture('game_player_tapped', {
      game_id: id,
      player_id: playerId,
      player_name: playerName ?? null,
      game_status: game.gameStatus,
    });
    if (game.gameStatus === 2 || game.gameStatus === 3) {
      router.push(`/game/${id}/player/${playerId}`);
    } else {
      router.push(`/player/${playerId}`);
    }
  };

  // --- Render Helpers ---

  const renderStatRow = (label: string, awayVal: string | number, homeVal: string | number, awayPct: number, homePct: number, awayDisplay?: string, homeDisplay?: string) => (
    <View style={styles.statRow} key={label}>
      <View style={styles.statLabelRow}>
        <View style={styles.statValueContainer}>
          <Text style={styles.statMainValue}>{awayVal}</Text>
          {awayDisplay && <Text style={styles.statSubValue}>{awayDisplay}</Text>}
        </View>
        <Text style={styles.statLabelText}>{label}</Text>
        <View style={[styles.statValueContainer, { alignItems: 'flex-end' }]}>
          <Text style={styles.statMainValue}>{homeVal}</Text>
          {homeDisplay && <Text style={styles.statSubValue}>{homeDisplay}</Text>}
        </View>
      </View>
      <View style={styles.statBarContainer}>
        <View style={[styles.statBarFill, { width: `${awayPct}%`, backgroundColor: COLORS.muted }]} />
        <View style={[styles.statBarFill, { width: `${homePct}%`, backgroundColor: COLORS.accent }]} />
      </View>
    </View>
  );

  const calcPct = (v1: any, v2: any) => {
    const val1 = parseFloat(v1) || 0;
    const val2 = parseFloat(v2) || 0;
    if (val1 + val2 === 0) return 0;
    return (val1 / (val1 + val2)) * 100;
  };

  const renderTopPerformersComparison = () => {
    if (isScheduled || !game.boxscore?.teams) return null;
    const awayP = game.boxscore.teams.find(t => t.homeAway === 'away')?.topPerformers;
    const homeP = game.boxscore.teams.find(t => t.homeAway === 'home')?.topPerformers;

    if (!awayP || !homeP) return null;

    const renderPerformerRow = (label: string, awayPerf: Athlete | undefined, homePerf: Athlete | undefined, statKey: string) => awayPerf && homePerf && (
      <View style={styles.perfRow} key={label}>
        <TouchableOpacity 
          style={styles.perfPlayerSide}
          onPress={() => awayPerf.athleteId && navigateToPlayer(awayPerf.athleteId)}
        >
          <View style={styles.perfPlayerInfo}>
            <Text style={styles.perfName} numberOfLines={1}>{awayPerf.shortName}</Text>
            <Text style={styles.perfStat}>{awayPerf.stats[statKey]}</Text>
          </View>
          <PlayerPortrait id={awayPerf.athleteId} uri={awayPerf.headshot} style={styles.perfHeadshot} />
        </TouchableOpacity>
        
        <Text style={styles.perfLabel}>{label}</Text>
        
        <TouchableOpacity 
          style={styles.perfPlayerSide}
          onPress={() => homePerf.athleteId && navigateToPlayer(homePerf.athleteId)}
        >
          <PlayerPortrait id={homePerf.athleteId} uri={homePerf.headshot} style={[styles.perfHeadshot, { marginLeft: 0, marginRight: 8 }]} />
          <View style={[styles.perfPlayerInfo, { alignItems: 'flex-start' }]}>
            <Text style={styles.perfName} numberOfLines={1}>{homePerf.shortName}</Text>
            <Text style={styles.perfStat}>{homePerf.stats[statKey]}</Text>
          </View>
        </TouchableOpacity>
      </View>
    );

    return (
        <View style={styles.section}>
          <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: showLeaders }}
            onPress={() => setShowLeaders(value => !value)} style={styles.sectionControl}>
            <Text style={styles.sectionHeader}>单项领先</Text>
            <Ionicons name={showLeaders ? 'chevron-up' : 'chevron-down'} color={COLORS.muted} size={18} />
          </TouchableOpacity>
          {showLeaders && <View>
            {renderPerformerRow('得分', awayP.points?.[0], homeP.points?.[0], 'points')}
            {renderPerformerRow('篮板', awayP.rebounds?.[0], homeP.rebounds?.[0], 'rebounds')}
            {renderPerformerRow('助攻', awayP.assists?.[0], homeP.assists?.[0], 'assists')}
            {renderPerformerRow('+/-', awayP.plusMinus?.[0], homeP.plusMinus?.[0], 'plusMinus')}
          </View>}
        </View>
    );
  };

  const renderDetailedTeamStats = () => {
    if (!isScheduled && game.boxscore?.teamStatistics) {
      const rows = [game.boxscore.teamStatistics.team1, game.boxscore.teamStatistics.team2];
      const [t1, t2] = teams.map(team => rows.find(row => row?.teamAbbreviation === team.abbreviation));
      if (!t1 || !t2) return null;

      return (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>数据对比</Text>
            <View style={styles.detailedStatsCard}>
              <View style={styles.statsGroup}>
                {renderStatRow('投篮 (FG)', t1.fieldGoals, t2.fieldGoals, calcPct(t1.fieldGoalPercent, t2.fieldGoalPercent), calcPct(t2.fieldGoalPercent, t1.fieldGoalPercent), `${t1.fieldGoalPercent}%`, `${t2.fieldGoalPercent}%`)}
                {renderStatRow('三分 (3FG)', t1.threePointers, t2.threePointers, calcPct(t1.threePointPercent, t2.threePointPercent), calcPct(t2.threePointPercent, t1.threePointPercent), `${t1.threePointPercent}%`, `${t2.threePointPercent}%`)}
                {renderStatRow('罚球 (FT)', t1.freeThrows, t2.freeThrows, calcPct(t1.freeThrowPercent, t2.freeThrowPercent), calcPct(t2.freeThrowPercent, t1.freeThrowPercent), `${t1.freeThrowPercent}%`, `${t2.freeThrowPercent}%`)}
              </View>
              <View style={styles.statsDivider} />
              <View style={styles.statsGroup}>
                {renderStatRow('总篮板', t1.rebounds, t2.rebounds, calcPct(t1.rebounds, t2.rebounds), calcPct(t2.rebounds, t1.rebounds))}
                {renderStatRow('助攻', t1.assists, t2.assists, calcPct(t1.assists, t2.assists), calcPct(t2.assists, t1.assists))}
                {renderStatRow('抢断', t1.steals, t2.steals, calcPct(t1.steals, t2.steals), calcPct(t2.steals, t1.steals))}
                {renderStatRow('盖帽', t1.blocks, t2.blocks, calcPct(t1.blocks, t2.blocks), calcPct(t2.blocks, t1.blocks))}
                {renderStatRow('失误', t1.turnovers, t2.turnovers, calcPct(t1.turnovers, t2.turnovers), calcPct(t2.turnovers, t1.turnovers))}
              </View>
              <View style={styles.statsDivider} />
              <View style={styles.statsGroup}>
                {renderStatRow('禁区得分', t1.pointsInPaint, t2.pointsInPaint, calcPct(t1.pointsInPaint, t2.pointsInPaint), calcPct(t2.pointsInPaint, t1.pointsInPaint))}
                {renderStatRow('快攻得分', t1.fastBreakPoints, t2.fastBreakPoints, calcPct(t1.fastBreakPoints, t2.fastBreakPoints), calcPct(t2.fastBreakPoints, t1.fastBreakPoints))}
                {renderStatRow('失误送分', t1.turnoverPoints, t2.turnoverPoints, calcPct(t1.turnoverPoints, t2.turnoverPoints), calcPct(t2.turnoverPoints, t1.turnoverPoints))}
              </View>
              <View style={styles.statsDivider} />
              <View style={styles.statsGroup}>
                {renderStatRow('最大领先', t1.largestLead, t2.largestLead, calcPct(t1.largestLead, t2.largestLead), calcPct(t2.largestLead, t1.largestLead))}
                {renderStatRow('犯规', t1.fouls, t2.fouls, calcPct(t1.fouls, t2.fouls), calcPct(t2.fouls, t1.fouls))}
              </View>
            </View>
          </View>
      );
    }

    if (isScheduled && game.boxscore?.teams) {
      const away = game.boxscore.teams.find(t => t.homeAway === 'away');
      const home = game.boxscore.teams.find(t => t.homeAway === 'home');
      
      if (!away?.statistics || !home?.statistics) return null;

      const getVal = (stats: TeamStatItem[], name: string) =>
        stats.find(s => s.name === name || s.label === name)?.displayValue || '—';
      const streak = (stats: TeamStatItem[]) => {
        const match = getVal(stats, 'streak').match(/^([WL])(\d+)$/);
        return match ? match[2] + (match[1] === 'W' ? '连胜' : '连败') : '—';
      };

      const renderInfoRow = (label: string, awayVal: string, homeVal: string) => (
        <View style={styles.statRow} key={label}>
          <View style={styles.statLabelRow}>
            <Text style={styles.statMainValue}>{awayVal}</Text>
            <Text style={styles.statLabelText}>{label}</Text>
            <Text style={[styles.statMainValue, { textAlign: 'right' }]}>{homeVal}</Text>
          </View>
          <View style={[styles.statBarContainer, { height: 1, backgroundColor: COLORS.divider, marginTop: 8 }]} />
        </View>
      );

      return (
          <View style={styles.section}>
            <Text style={styles.sectionHeader}>赛季场均对比</Text>
            <View style={styles.detailedStatsCard}>
              {/* Group 1: Form & Efficiency */}
              <View style={styles.statsGroup}>
                {renderInfoRow('近期战绩', getVal(away.statistics, 'Last Ten Games'), getVal(home.statistics, 'Last Ten Games'))}
                {renderInfoRow('连胜 / 连败', streak(away.statistics), streak(home.statistics))}
              </View>

              <View style={styles.statsDivider} />

              {/* Group 2: Scoring */}
              <View style={styles.statsGroup}>
                {renderStatRow('场均得分', getVal(away.statistics, 'avgPoints'), getVal(home.statistics, 'avgPoints'), calcPct(getVal(away.statistics, 'avgPoints'), getVal(home.statistics, 'avgPoints')), calcPct(getVal(home.statistics, 'avgPoints'), getVal(away.statistics, 'avgPoints')))}
                {renderStatRow('场均失分', getVal(away.statistics, 'avgPointsAgainst'), getVal(home.statistics, 'avgPointsAgainst'), calcPct(getVal(away.statistics, 'avgPointsAgainst'), getVal(home.statistics, 'avgPointsAgainst')), calcPct(getVal(home.statistics, 'avgPointsAgainst'), getVal(away.statistics, 'avgPointsAgainst')))}
                {renderStatRow('投篮命中率', `${getVal(away.statistics, 'fieldGoalPct')}%`, `${getVal(home.statistics, 'fieldGoalPct')}%`, calcPct(getVal(away.statistics, 'fieldGoalPct'), getVal(home.statistics, 'fieldGoalPct')), calcPct(getVal(home.statistics, 'fieldGoalPct'), getVal(away.statistics, 'fieldGoalPct')))}
                {renderStatRow('三分命中率', `${getVal(away.statistics, 'threePointFieldGoalPct')}%`, `${getVal(home.statistics, 'threePointFieldGoalPct')}%`, calcPct(getVal(away.statistics, 'threePointFieldGoalPct'), getVal(home.statistics, 'threePointFieldGoalPct')), calcPct(getVal(home.statistics, 'threePointFieldGoalPct'), getVal(away.statistics, 'threePointFieldGoalPct')))}
              </View>

              <View style={styles.statsDivider} />

              {/* Group 3: Activity */}
              <View style={styles.statsGroup}>
                {renderStatRow('场均篮板', getVal(away.statistics, 'avgRebounds'), getVal(home.statistics, 'avgRebounds'), calcPct(getVal(away.statistics, 'avgRebounds'), getVal(home.statistics, 'avgRebounds')), calcPct(getVal(home.statistics, 'avgRebounds'), getVal(away.statistics, 'avgRebounds')))}
                {renderStatRow('场均助攻', getVal(away.statistics, 'avgAssists'), getVal(home.statistics, 'avgAssists'), calcPct(getVal(away.statistics, 'avgAssists'), getVal(home.statistics, 'avgAssists')), calcPct(getVal(home.statistics, 'avgAssists'), getVal(away.statistics, 'avgAssists')))}
                {renderStatRow('场均抢断', getVal(away.statistics, 'avgSteals'), getVal(home.statistics, 'avgSteals'), calcPct(getVal(away.statistics, 'avgSteals'), getVal(home.statistics, 'avgSteals')), calcPct(getVal(home.statistics, 'avgSteals'), getVal(away.statistics, 'avgSteals')))}
                {renderStatRow('场均盖帽', getVal(away.statistics, 'avgBlocks'), getVal(home.statistics, 'avgBlocks'), calcPct(getVal(away.statistics, 'avgBlocks'), getVal(home.statistics, 'avgBlocks')), calcPct(getVal(home.statistics, 'avgBlocks'), getVal(away.statistics, 'avgBlocks')))}
                {renderStatRow('场均失误', getVal(away.statistics, 'avgTotalTurnovers'), getVal(home.statistics, 'avgTotalTurnovers'), calcPct(getVal(away.statistics, 'avgTotalTurnovers'), getVal(home.statistics, 'avgTotalTurnovers')), calcPct(getVal(home.statistics, 'avgTotalTurnovers'), getVal(away.statistics, 'avgTotalTurnovers')))}
              </View>
            </View>
          </View>
      );
    }

    return null;
  };

  const renderSeasonSeries = () => {
    const series = game.seasonSeries?.games?.filter(g => !g.isCurrentGame && String(g.gameId) !== id);
    if (!series?.length) return null;

    return (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>赛季交锋</Text>
          <View style={styles.seriesCard}>
            {series.map((g: any, idx: number) => (
              <View key={idx} style={[styles.seriesRow, idx < series.length - 1 && styles.seriesDivider]}>
                <Text style={styles.seriesDate} numberOfLines={1}>{g.dateFormatted?.shortDate || g.dateFormatted?.date || '—'}</Text>
                <View style={styles.seriesContent}>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.seriesTeam, g.winner === 'away' && styles.boldText]}>
                    {g.awayTeam.nameZhCN || teams.find(t => t.abbreviation === g.awayTeam.abbreviation)?.nameZhCN || g.awayTeam.abbreviation} {g.isCompleted ? g.awayTeam.score : ''}
                  </Text>
                  <Text style={styles.seriesVs}>@</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.seriesTeam, g.winner === 'home' && styles.boldText]}>
                    {g.homeTeam.nameZhCN || teams.find(t => t.abbreviation === g.homeTeam.abbreviation)?.nameZhCN || g.homeTeam.abbreviation} {g.isCompleted ? g.homeTeam.score : ''}
                  </Text>
                </View>
                <Text style={styles.seriesStatus}>{g.isCompleted ? '已结束' : '未开赛'}</Text>
              </View>
            ))}
          </View>
        </View>
    );
  };

  const renderInjuries = () => {
    if (!isScheduled || !game.injuries) return null;
    const { away, home } = game.injuries;
    if (!away?.length && !home?.length) return null;

    const renderTeamInjuries = (teamAbbr: string, teamName: string, teamInjuries: Injury[]) => {
      if (!teamInjuries?.length) return null;
      return (
        <View style={styles.injuryTeamSection}>
          <View style={styles.injuryTeamHeader}>
            <Image source={getTeamImage(teamAbbr)} style={styles.injuryTeamLogo} />
            <Text style={styles.injuryTeamName}>{teamName}</Text>
          </View>
          <View style={styles.injuryCard}>
            {teamInjuries.map((p, pIdx) => (
              <TouchableOpacity 
                key={p.playerId} 
                style={[styles.injuryRow, pIdx < teamInjuries.length - 1 && styles.seriesDivider]}
                onPress={() => navigateToPlayer(p.playerId)}
              >
                <PlayerPortrait id={p.playerId} uri={p.headshot} style={styles.injuryHeadshot} />
                <View style={styles.injuryInfo}>
                  <View style={styles.injuryNameRow}>
                    <Text style={styles.injuryPlayerName}>{p.name}</Text>
                    <View style={[styles.injuryStatusBadge, { backgroundColor: p.status.toLowerCase().includes('out') ? '#ef444420' : '#f59e0b20' }]}>
                      <Text style={[styles.injuryStatusText, { color: p.status.toLowerCase().includes('out') ? '#ef4444' : '#f59e0b' }]}>
                        {p.status === 'Out' ? '缺阵' : p.status === 'Day-To-Day' ? '出战存疑' : p.status}
                      </Text>
                    </View>
                  </View>
                  <Text style={styles.injuryComment} numberOfLines={2}>{p.statusText}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      );
    };

    return (
        <View style={styles.section}>
          <Text style={styles.sectionHeader}>伤病名单</Text>
          <View style={styles.injuryContainer}>
            {renderTeamInjuries(awayTeam.abbreviation, awayTeam.nameZhCN, away)}
            {renderTeamInjuries(homeTeam.abbreviation, homeTeam.nameZhCN, home)}
          </View>
        </View>
    );
  };

  const renderGameTab = () => (
    <View style={styles.tabContent}>
      {isScheduled && (
        <View style={styles.records}>
          <Text style={styles.record}>{awayTeam.wins != null ? `${awayTeam.wins} 胜 ${awayTeam.losses} 负` : '—'}</Text>
          <Text style={styles.caption}>赛季战绩</Text>
          <Text style={styles.record}>{homeTeam.wins != null ? `${homeTeam.wins} 胜 ${homeTeam.losses} 负` : '—'}</Text>
        </View>
      )}
      {isScheduled && renderSeasonSeries()}
      {isScheduled && renderInjuries()}

      {isFinished && (isLoadingSummary || !!recap) && (
        <View style={styles.recap}>
          <View style={styles.recapHeading}>
            <Text style={styles.sectionHeader}>{summaryData?.source === 'ai' ? 'AI 战报' : '赛后回顾'}</Text>
            {collapsible && <TouchableOpacity hitSlop={10} accessibilityRole="button"
              accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)}>
              <Text style={styles.more}>{expanded ? '收起' : '展开'}</Text>
            </TouchableOpacity>}
          </View>
          {isLoadingSummary ? <Skeleton width="90%" height={18} /> : <Text style={styles.aiText}>{preview}</Text>}
        </View>
      )}

      {!isScheduled && (
        <View style={styles.periodScores}>
          <View style={styles.periodRow}>
            <Text style={[styles.periodTeamInfo, styles.caption]}>分节</Text>
            {periods.map(n => <Text key={n} style={[styles.periodValueBox, styles.caption]}>
              {n > 4 ? `OT${n-4}` : `Q${n}`}
            </Text>)}
          </View>
          {teams.map((team, index) => (
            <View key={team.id} style={styles.periodRow}>
              <Text style={[styles.periodTeamInfo, styles.periodTeamName]} numberOfLines={1} adjustsFontSizeToFit>
                {team.nameZhCN || team.abbreviation}
              </Text>
              {periods.map(n => {
                const score = points(team, n);
                const other = points(teams[1-index], n);
                return <Text key={n} style={[styles.periodValueBox, styles.periodScore,
                  score != null && other != null && score > other && styles.periodWon]}>
                  {score ?? '–'}
                </Text>;
              })}
            </View>
          ))}
          {verified && <View style={[styles.periodRow, styles.marginRow]}>
            <Text style={[styles.periodTeamInfo, styles.caption]}>节末领先</Text>
            {margins.map((diff, i) => (
              <View key={i} style={styles.marginCell}>
                {diff !== 0 && <Image style={styles.marginLogo} source={getTeamImage(teams[diff > 0 ? 0 : 1].abbreviation)} />}
                <Text style={styles.marginText}>{diff === 0 ? '平' : Math.abs(diff)}</Text>
              </View>
            ))}
          </View>}
        </View>
      )}

      {!isScheduled && standouts.length > 0 && (
        <View style={styles.standouts}>
          <View style={styles.recapHeading}>
            <Text style={styles.sectionHeader}>{isFinished && standouts.length === 2 ? '两队最佳' : '场上表现'}</Text>
            <TouchableOpacity accessibilityLabel="查看 GIS 评分说明" accessibilityRole="button"
              style={styles.gisLabel} hitSlop={10}
              onPress={() => Alert.alert('GIS 评分', '综合得分、篮板、助攻、效率与防守，扣除失误等影响。完赛后胜方加 2 分。')}>
              <Text style={styles.caption}>GIS</Text>
              <Ionicons name="information-circle-outline" size={15} color={COLORS.muted} />
            </TouchableOpacity>
          </View>
          {standouts.map(({ team, player }) => (
            <TouchableOpacity key={team.id} style={styles.standout} accessibilityRole="button"
              accessibilityLabel={`查看${player.name}的表现卡`} onPress={() => navigateToPlayer(player.athleteId, player.name)}>
              <View>
                <PlayerPortrait id={player.athleteId} uri={player.headshot} style={styles.standoutFace} />
                <Image source={getTeamImage(team.abbreviation)} style={styles.standoutLogo} />
              </View>
              <View style={styles.standoutInfo}>
                <Text style={styles.standoutName} numberOfLines={1} adjustsFontSizeToFit>{player.name || player.shortName}</Text>
                <Text style={styles.standoutLine}>{player.stats.points} 分  ·  {player.stats.rebounds} 篮板  ·  {player.stats.assists} 助攻</Text>
              </View>
              <Text style={styles.gisValue}>{Number(player.gis).toFixed(1)}</Text>
              <Ionicons name="chevron-forward" size={15} color={COLORS.textSecondary} />
            </TouchableOpacity>
          ))}
        </View>
      )}
      {renderTopPerformersComparison()}
      {renderDetailedTeamStats()}
    </View>
  );

  const renderTeamPlayerStats = ({
    team, 
    boxscoreTeam, 
    seasonStats, 
    isLoading, 
    isError 
  }: { 
    team: Team, 
    boxscoreTeam?: TeamStats, 
    seasonStats?: any,
    isLoading?: boolean,
    isError?: boolean
  }) => {
    if (isScheduled) {
      if (isLoading) {
        return (
          <View style={[styles.loadingContainer, { height: 400 }]}>
            <ActivityIndicator size="small" color={COLORS.textSecondary} />
          </View>
        );
      }

      if (isError || !seasonStats?.players) {
        return (
          <View style={[styles.emptyContainer, { height: 400 }]}>
            <Text style={styles.emptyText}>暂时无法获取球队赛季数据</Text>
          </View>
        );
      }

      const roster = seasonStats.players;
      const teamTotals = seasonStats.teamStats;
      
      return (
        <View style={styles.tabContent}>
          <TouchableOpacity 
            style={styles.teamHeaderCard}
            onPress={() => router.push(`/team/${team.abbreviation}`)}
          >
            <Image source={getTeamImage(team.abbreviation)} style={styles.teamHeaderLogo} />
            <View>
              <Text style={styles.teamHeaderName}>{team.nameZhCN || team.name}</Text>
              <Text style={styles.teamHeaderRecord}>{seasonStats.team?.record || `${team.wins}-${team.losses}`}</Text>
            </View>
          </TouchableOpacity>

          {/* Totals card for season average */}
          {teamTotals && (
            <View style={styles.teamTotalsCard}>
              <View style={styles.totalsHeader}>
                <Text style={styles.totalsTitle}>赛季场均数据</Text>
              </View>
              <View style={styles.totalsGrid}>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>得分</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgPoints?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>篮板</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgRebounds?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>助攻</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgAssists?.value || '-'}</Text>
                </View>
              </View>
              <View style={styles.totalsGrid}>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>抢断</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgSteals?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>盖帽</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgBlocks?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>失误</Text>
                  <Text style={styles.totalValue}>{teamTotals.avgTurnovers?.value || '-'}</Text>
                </View>
              </View>
              <View style={styles.totalsGrid}>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>投篮命中率</Text>
                  <Text style={styles.totalValue}>{teamTotals.fieldGoalPct?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>三分命中率</Text>
                  <Text style={styles.totalValue}>{teamTotals.threePointFieldGoalPct?.value || '-'}</Text>
                </View>
                <View style={styles.totalItem}>
                  <Text style={styles.totalLabel}>罚球命中率</Text>
                  <Text style={styles.totalValue}>{teamTotals.freeThrowPct?.value || '-'}</Text>
                </View>
              </View>
            </View>
          )}

          {/* Column Header */}
          <View style={styles.gridContainer}>
            <View style={styles.pinnedColumn}>
              <View style={styles.columnHeader}>
                <Text style={styles.columnLabelPlayer}>球员</Text>
              </View>
      {roster.map((player: any) => (
        <View key={`name-${player.id}`} style={styles.playerRow}>
          <TouchableOpacity 
            style={styles.playerPinnedColumn}
            onPress={() => navigateToPlayer(player.id)}
          >
            <PlayerPortrait id={player.id} uri={player.headshot} style={styles.playerAvatar} />
            <View style={styles.playerNameContainer}>
              <Text style={styles.playerName} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.82}>{player.name}</Text>
              <Text style={styles.playerPosition}>{player.position}</Text>
            </View>
          </TouchableOpacity>
        </View>
      ))}
            </View>

            <ScrollView horizontal directionalLockEnabled>
              <View>
                <View style={styles.columnHeader}>
                  <View style={styles.columnStatsLabels}>
                    <Text style={labelStyle}>得分</Text>
                    <Text style={labelStyle}>篮板</Text>
                    <Text style={labelStyle}>助攻</Text>
                    <Text style={labelStyle}>分钟</Text>
                    <Text style={labelStyle}>场次</Text>
                    <Text style={labelStyle}>抢断</Text>
                    <Text style={labelStyle}>盖帽</Text>
                    <Text style={labelStyle}>失误</Text>
                    <Text style={labelStyle}>犯规</Text>
                    <Text style={styles.columnLabelWide}>助攻/失误</Text>
                  </View>
                </View>

                {roster.map((player: any) => (
                  <View key={`stats-${player.id}`} style={styles.playerRow}>
                    <View style={styles.playerStatsGrid}>
                      <Text style={[valueStyle, styles.statCellBold]}>{player.avgPoints}</Text>
                      <Text style={valueStyle}>{player.avgRebounds}</Text>
                      <Text style={valueStyle}>{player.avgAssists}</Text>
                      <Text style={valueStyle}>{player.avgMinutes}</Text>
                      <Text style={valueStyle}>{player.gamesPlayed}</Text>
                      <Text style={valueStyle}>{player.avgSteals}</Text>
                      <Text style={valueStyle}>{player.avgBlocks}</Text>
                      <Text style={valueStyle}>{player.avgTurnovers}</Text>
                      <Text style={valueStyle}>{player.avgFouls}</Text>
                      <Text style={styles.statCellWide}>{player.assistTurnoverRatio}</Text>
                    </View>
                  </View>
                ))}
              </View>
            </ScrollView>
          </View>
        </View>
      );
    }

    if (!boxscoreTeam) {
      return (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>球员数据更新中</Text>
        </View>
      );
    }

    const renderPlayerNameColumn = (player: Athlete) => (
      <View key={`name-${player.athleteId}`} style={[styles.playerRow, player.didNotPlay && { opacity: 0.5 }]}>
        <TouchableOpacity 
          style={styles.playerPinnedColumn}
          onPress={() => player.didNotPlay ? router.push(`/player/${player.athleteId}`) : navigateToPlayer(player.athleteId)}
        >
          <PlayerPortrait id={player.athleteId} uri={player.headshot} style={styles.playerAvatar} />
          <View style={styles.playerNameContainer}>
            <Text style={styles.playerName} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.82}>{player.shortName}</Text>
            <Text style={styles.playerPosition}>{player.position}</Text>
          </View>
        </TouchableOpacity>
      </View>
    );

    const renderPlayerStatsColumn = (player: Athlete) => (
      <View key={`stats-${player.athleteId}`} style={[styles.playerRow, player.didNotPlay && { opacity: 0.5 }]}>
        <View style={styles.playerStatsGrid}>
          {player.didNotPlay ? (
            <View style={styles.dnpContainer}>
              <Text style={styles.dnpText}>{player.reason || 'DNP'}</Text>
            </View>
          ) : (
            <>
              <Text style={[valueStyle, styles.statCellBold]}>{player.stats.points}</Text>
              <Text style={valueStyle}>{player.stats.rebounds}</Text>
              <Text style={valueStyle}>{player.stats.assists}</Text>
              <Text style={valueStyle}>{player.stats.minutes}</Text>
              <Text style={styles.statCellWide}>{player.stats.fieldGoals}</Text>
              <Text style={styles.statCellWide}>{player.stats.threePointers}</Text>
              <Text style={styles.statCellWide}>{player.stats.freeThrows}</Text>
              <Text style={valueStyle}>{player.stats.steals}</Text>
              <Text style={valueStyle}>{player.stats.blocks}</Text>
              <Text style={valueStyle}>{player.stats.turnovers}</Text>
              <Text style={valueStyle}>{player.stats.fouls}</Text>
              <Text style={[
                valueStyle,
                parseFloat(player.stats.plusMinus) > 0 ? { color: '#10b981' } :
                parseFloat(player.stats.plusMinus) < 0 ? { color: '#ef4444' } : null
              ]}>
                {parseFloat(player.stats.plusMinus) > 0 ? `${player.stats.plusMinus}` : player.stats.plusMinus}
              </Text>
            </>
          )}
        </View>
      </View>
    );

    const renderTeamTotals = () => {
      const stats = boxscoreTeam.statistics;
      if (!stats) return null;

      const getStatValue = (label: string) => stats.find(s => s.label === label || s.name === label || s.abbreviation === label)?.displayValue || '-';

      return (
        <View style={styles.teamTotalsCard}>
          <View style={styles.totalsGrid}>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>投篮 (FG)</Text>
              <Text style={styles.totalValue}>{getStatValue('FG')}</Text>
              <Text style={styles.totalSubValue}>{getStatValue('fieldGoalPct')}%</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>三分 (3PT)</Text>
              <Text style={styles.totalValue}>{getStatValue('3PT')}</Text>
              <Text style={styles.totalSubValue}>{getStatValue('threePointFieldGoalPct')}%</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>罚球 (FT)</Text>
              <Text style={styles.totalValue}>{getStatValue('FT')}</Text>
              <Text style={styles.totalSubValue}>{getStatValue('freeThrowPct')}%</Text>
            </View>
          </View>
          
          <View style={[styles.totalsGrid, { marginTop: 16, borderTopWidth: 0.5, borderTopColor: COLORS.divider, paddingTop: 16 }]}>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>篮板</Text>
              <Text style={styles.totalValue}>{getStatValue('REB')}</Text>
              <Text style={styles.totalSubValue}>{getStatValue('OR')}前 / {getStatValue('DR')}后</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>助攻</Text>
              <Text style={styles.totalValue}>{getStatValue('AST')}</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>抢断/盖帽</Text>
              <Text style={styles.totalValue}>{getStatValue('STL')} / {getStatValue('BLK')}</Text>
            </View>
          </View>

          <View style={[styles.totalsGrid, { marginTop: 16, borderTopWidth: 0.5, borderTopColor: COLORS.divider, paddingTop: 16 }]}>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>失误</Text>
              <Text style={styles.totalValue}>{getStatValue('ToTO')}</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>犯规</Text>
              <Text style={styles.totalValue}>{getStatValue('PF')}</Text>
            </View>
            <View style={styles.totalItem}>
              <Text style={styles.totalLabel}>最大领先</Text>
              <Text style={styles.totalValue}>{getStatValue('LL')}</Text>
            </View>
          </View>
        </View>
      );
    };

    return (
      <View style={styles.tabContent}>
        {/* Sync'd Grid Layout */}
        <View style={styles.gridContainer}>
          {/* Pinned Left Column */}
          <View style={styles.pinnedColumn}>
            <View style={styles.columnHeader}>
              <Text style={styles.columnLabelPlayer}>球员</Text>
            </View>
            
            <Text style={styles.playerGroupHeader}>首发</Text>
            {boxscoreTeam.starters.map(renderPlayerNameColumn)}
            
            <Text style={[styles.playerGroupHeader, { marginTop: 16 }]}>替补</Text>
            {boxscoreTeam.bench.map(renderPlayerNameColumn)}

            {boxscoreTeam.didNotPlay && boxscoreTeam.didNotPlay.length > 0 && (
              <>
                <Text style={[styles.playerGroupHeader, { marginTop: 16 }]}>未上场</Text>
                {boxscoreTeam.didNotPlay.map(renderPlayerNameColumn)}
              </>
            )}
          </View>

          {/* Scrollable Right Stats */}
          <ScrollView horizontal directionalLockEnabled>
            <View>
              <View style={styles.columnHeader}>
                <View style={styles.columnStatsLabels}>
                  <Text style={labelStyle}>得分</Text>
                  <Text style={labelStyle}>篮板</Text>
                  <Text style={labelStyle}>助攻</Text>
                  <Text style={labelStyle}>时间</Text>
                  <Text style={styles.columnLabelWide}>投篮</Text>
                  <Text style={styles.columnLabelWide}>三分</Text>
                  <Text style={styles.columnLabelWide}>罚球</Text>
                  <Text style={labelStyle}>抢断</Text>
                  <Text style={labelStyle}>盖帽</Text>
                  <Text style={labelStyle}>失误</Text>
                  <Text style={labelStyle}>犯规</Text>
                  <Text style={labelStyle}>+/-</Text>
                </View>
              </View>

              <View style={styles.groupSpacer} />
              {boxscoreTeam.starters.map(renderPlayerStatsColumn)}
              
              <View style={[styles.groupSpacer, { marginTop: 16 }]} />
              {boxscoreTeam.bench.map(renderPlayerStatsColumn)}

              {boxscoreTeam.didNotPlay && boxscoreTeam.didNotPlay.length > 0 && (
                <>
                  <View style={[styles.groupSpacer, { marginTop: 16 }]} />
                  {boxscoreTeam.didNotPlay.map(renderPlayerStatsColumn)}
                </>
              )}
            </View>
          </ScrollView>
        </View>
        {renderTeamTotals()}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <DetailScreenHeader onBack={handleBack} paddingTop={insets.top} center={
        <View style={styles.meta}>
          {!!gameDateLabel && <Text style={styles.caption}>{gameDateLabel}</Text>}
          {!!expandedStatusLabel && <Text style={[styles.caption, game.gameStatus === 2 && styles.live]}>{expandedStatusLabel}</Text>}
        </View>
      }>
        <View style={styles.scoreboard}>
          <TouchableOpacity style={styles.teamContainer} onPress={() => router.push(`/team/${awayTeam.abbreviation}`)}>
            <Image source={getTeamImage(awayTeam.abbreviation)} style={styles.logo} />
            <Text style={styles.teamName}>{awayTeam.nameZhCN || awayTeam.name}</Text>
          </TouchableOpacity>
          <Text style={[styles.mainScore, width < 345 && { fontSize: 29 }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{scoreLabel}</Text>
          <TouchableOpacity style={styles.teamContainer} onPress={() => router.push(`/team/${homeTeam.abbreviation}`)}>
            <Image source={getTeamImage(homeTeam.abbreviation)} style={styles.logo} />
            <Text style={styles.teamName}>{homeTeam.nameZhCN || homeTeam.name}</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.tabs}>
          {(['game', 'away', 'home'] as const).map((key, i) => (
            <TouchableOpacity key={key} onPress={() => handleTabChange(key)} accessibilityRole="tab"
              accessibilityState={{ selected: key === activeTab }} style={[styles.tab, key === activeTab && styles.tabActive]}>
              <Text style={[styles.tabText, key === activeTab && styles.tabTextActive]}>
                {i === 0 ? '比赛' : teams[i-1].nameZhCN || teams[i-1].abbreviation}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </DetailScreenHeader>
      <ScrollView key={activeTab} style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + 28 }}>
        {activeTab === 'game' ? renderGameTab() : renderTeamPlayerStats({
            team: activeTab === 'away' ? awayTeam : homeTeam,
            boxscoreTeam: game.boxscore?.teams?.find(t => t.homeAway === activeTab),
            seasonStats: activeTab === 'away' ? teamStatsAway : teamStatsHome,
            isLoading: activeTab === 'away' ? isLoadingAway : isLoadingHome,
            isError: activeTab === 'away' ? isErrorAway : isErrorHome,
          })}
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
  loading: { padding: 16, gap: 22 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  caption: { color: COLORS.muted, fontSize: 13, fontWeight: '500' },
  live: { color: COLORS.live, fontWeight: '700' },
  scoreboard: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingBottom: 8 },
  teamContainer: { width: '20%', maxWidth: 80, alignItems: 'center', gap: 3 },
  logo: { width: 36, height: 36, resizeMode: 'contain' },
  teamName: { color: COLORS.textMain, fontSize: 14, fontWeight: '700' },
  mainScore: { flex: 1, textAlign: 'center', color: COLORS.textMain, fontSize: 33, fontWeight: '800', fontVariant: ['tabular-nums'] },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: COLORS.accent },
  tabText: { color: COLORS.muted, fontSize: 15, fontWeight: '600' },
  tabTextActive: { color: COLORS.textMain, fontWeight: '700' },
  tabContent: { paddingHorizontal: 16, paddingTop: 16 },
  section: { marginBottom: 20, gap: 12 },
  sectionHeader: { color: COLORS.textMain, fontSize: 18, fontWeight: '700' },
  sectionControl: { minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  recap: { gap: 9, marginBottom: 12 },
  recapHeading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  more: { fontSize: 14, color: COLORS.accent, fontWeight: '600' },
  aiText: { color: COLORS.textMain, fontSize: 16, lineHeight: 25 },
  standouts: { marginTop: 20, marginBottom: 4, gap: 4 },
  standout: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  standoutFace: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.cardSecondary },
  standoutLogo: { width: 21, height: 21, position: 'absolute', bottom: -1, right: -3, borderRadius: 11, borderWidth: 1, borderColor: COLORS.bg, backgroundColor: COLORS.bg },
  standoutInfo: { flex: 1, gap: 5 },
  standoutName: { color: COLORS.textMain, fontWeight: '700', fontSize: 16 },
  standoutLine: { color: COLORS.muted, fontSize: 13, fontVariant: ['tabular-nums'] },
  gisLabel: { flexDirection: 'row', gap: 3, alignItems: 'center' },
  gisValue: { fontSize: 21, color: COLORS.accent, fontWeight: '800', fontVariant: ['tabular-nums'] },
  perfRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  perfPlayerSide: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  perfPlayerInfo: {
    alignItems: 'flex-end',
    flex: 1,
  },
  perfName: {
    color: COLORS.textSecondary,
    fontSize: 14,
    marginBottom: 2,
  },
  perfStat: {
    color: COLORS.textMain,
    fontSize: 18,
    fontWeight: '700',
  },
  perfHeadshot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.header,
    marginLeft: 8,
  },
  perfLabel: {
    width: 60,
    textAlign: 'center',
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
  },
  detailedStatsCard: {
    paddingTop: 8,
  },
  statsGroup: {
    gap: 16,
  },
  statsDivider: {
    height: 1,
    backgroundColor: '#1c1c1e',
    marginVertical: 20,
    opacity: 0.5,
  },
  statRow: {
    marginBottom: 4,
  },
  statLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statValueContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 4,
  },
  statMainValue: {
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '600',
  },
  statSubValue: {
    color: COLORS.textSecondary,
    fontSize: 11,
  },
  statLabelText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
    flex: 1,
  },
  statBarContainer: { flexDirection: 'row', height: 2, borderRadius: 1, overflow: 'hidden', backgroundColor: COLORS.divider },
  statBarFill: { height: '100%' },
  emptyContainer: {
    padding: 60,
    alignItems: 'center',
  },
  emptyText: {
    color: COLORS.textSecondary,
    fontSize: 15,
  },
  periodScores: { paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  periodRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7 },
  periodTeamInfo: { width: 66 },
  periodTeamName: { color: COLORS.textMain, fontSize: 15, fontWeight: '600' },
  periodValueBox: { flex: 1, textAlign: 'center', fontVariant: ['tabular-nums'] },
  periodScore: { color: COLORS.muted, fontSize: 16, fontWeight: '600' },
  periodWon: { color: COLORS.textMain, fontWeight: '800' },
  marginRow: { marginTop: 5, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: COLORS.divider },
  marginCell: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 2 },
  marginLogo: { width: 16, height: 16 },
  marginText: { fontWeight: '600', fontSize: 13, color: COLORS.textMain, fontVariant: ['tabular-nums'] },
  records: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 17,
    marginBottom: 18, borderBottomColor: COLORS.divider, borderBottomWidth: StyleSheet.hairlineWidth },
  record: { color: COLORS.textMain, fontSize: 17, fontWeight: '700' },
  // Series Styles
  seriesCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 4,
  },
  seriesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
  },
  seriesDivider: {
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
  },
  seriesDate: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
    width: 60,
  },
  seriesContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  seriesTeam: {
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '500',
    width: 60,
    textAlign: 'center',
  },
  seriesVs: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  seriesStatus: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    width: 60,
    textAlign: 'right',
  },
  boldText: {
    fontWeight: '900',
    color: COLORS.textMain,
  },
  // Injury Styles
  injuryContainer: {
    gap: 16,
  },
  injuryTeamSection: {
    gap: 8,
  },
  injuryTeamHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  injuryTeamLogo: {
    width: 20,
    height: 20,
  },
  injuryTeamName: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '700',
  },
  injuryCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 4,
  },
  injuryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
  },
  injuryHeadshot: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2c2c2e',
  },
  injuryInfo: {
    flex: 1,
    gap: 2,
  },
  injuryNameRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  injuryPlayerName: {
    flexShrink: 1,
    color: COLORS.textMain,
    fontSize: 15,
    fontWeight: '600',
  },
  injuryStatusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  injuryStatusText: {
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  injuryComment: {
    color: COLORS.muted,
    lineHeight: 17,
    fontSize: 12,
  },
  // Team Player Stats Styles
  teamHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  teamHeaderLogo: {
    width: 36,
    height: 36,
    marginRight: 12,
  },
  teamHeaderName: {
    color: COLORS.textMain,
    fontSize: 17,
    fontWeight: '700',
  },
  teamHeaderRecord: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '500',
  },
  teamTotalsCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 24,
  },
  totalsHeader: {
    marginBottom: 12,
  },
  totalsTitle: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  totalsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  totalItem: {
    flex: 1,
  },
  totalLabel: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '600',
    marginBottom: 4,
  },
  totalValue: {
    color: COLORS.textMain,
    fontSize: 16,
    fontWeight: '700',
  },
  totalSubValue: {
    color: COLORS.textSecondary,
    fontSize: 11,
    marginTop: 2,
  },
  gridContainer: {
    flexDirection: 'row',
  },
  pinnedColumn: {
    width: 142,
    backgroundColor: COLORS.bg,
    zIndex: 1,
  },
  columnHeader: {
    height: 40,
    justifyContent: 'center',
    borderBottomWidth: 0.5,
    borderBottomColor: COLORS.divider,
    backgroundColor: COLORS.bg,
  },
  columnLabelPlayer: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    paddingLeft: 4,
  },
  columnStatsLabels: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 40,
  },
  columnLabel: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    textAlign: 'center',
  },
  columnLabelWide: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    width: 60,
    textAlign: 'center',
  },
  groupSpacer: {
    marginTop: 8,
    height: 24, // Matches playerGroupHeader height
    justifyContent: 'center',
  },
  playerList: {
    paddingTop: 8,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 56,
  },
  playerPinnedColumn: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    width: 142,
    backgroundColor: COLORS.bg,
    paddingRight: 4,
  },
  playerAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#2c2c2e',
    marginRight: 8,
  },
  playerNameContainer: {
    flex: 1,
  },
  playerName: {
    color: COLORS.textMain,
    fontSize: 12,
    lineHeight: 15,
    fontWeight: '600',
  },
  playerPosition: {
    color: COLORS.textSecondary,
    fontSize: 10,
    fontWeight: '500',
  },
  playerStatsGrid: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  statCell: {
    color: COLORS.textMain,
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  statCellWide: {
    color: COLORS.textMain,
    fontSize: 12,
    fontWeight: '500',
    width: 60,
    textAlign: 'center',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  statCellBold: {
    fontWeight: '700',
    color: COLORS.textMain,
  },
  dnpContainer: {
    paddingLeft: 12,
    height: 56,
    justifyContent: 'center',
  },
  dnpText: {
    color: COLORS.textSecondary,
    fontSize: 11,
    fontWeight: '500',
    fontStyle: 'italic',
  },
  playerGroupHeader: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    height: 24,
    lineHeight: 24,
    marginTop: 8,
    paddingHorizontal: 4,
  },
});
