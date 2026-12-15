import { PlayerPortrait } from '../../src/components/PlayerPortrait';
import { LinearGradient } from 'expo-linear-gradient';
import { PlayerPickerModal } from '../../src/components/PlayerPickerModal';
import { DayPicker, Score, Star, Game, useMatchDay } from '../../src/components/MatchDay';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, usePathname, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ErrorState } from '../../src/components/ErrorState';
import { FavoriteButton, useFavorites } from '../../src/components/Favorite';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { COLORS } from '../../src/constants/theme';
import { apiGet, fetchGameDetail, fetchTranslatedNews, getChineseDate, RateLimitError } from '../../src/services/api';
import { getTeamImage } from '../../src/utils/teamImages';

function starInsight(stats: Star['stats']) {
  const { points, rebounds, assists, steals, blocks, turnovers } = stats;
  const doubles = [points, rebounds, assists, steals, blocks].filter(n => Number(n) >= 10).length;
  const [threes, attempts] = String(stats.threePointers).split('-').map(Number);
  if (Number(points) >= 10 && Number(rebounds) >= 10 && Number(assists) >= 7 && Number(assists) < 10)
    return `再有${10 - Number(assists)}次助攻就能拿到三双。`;
  if (Number(steals) >= 3 && Number(blocks) >= 3) return `防守端贡献${steals}次抢断和${blocks}次盖帽。`;
  if (doubles >= 3) return '三项数据上双，拿下三双。';
  const [made, shots] = String(stats.fieldGoals).split('-').map(Number);
  if (threes >= 4 && attempts >= threes && shots > attempts && made >= threes)
    return `三分球${attempts}投${threes}中，两分球${shots-attempts}投${made-threes}中。`;
  if (threes >= 5 && attempts >= threes) return `三分球${attempts}投${threes}中，外线拿下${threes * 3}分。`;
  if (Number(assists) >= 8 && Number(turnovers) <= 1 && turnovers != null)
    return `送出${assists}次助攻，${Number(turnovers) === 0 ? '没有失误' : '仅有1次失误'}。`;
  if (Number(blocks) >= 3) return `送出${blocks}次封盖，抢下${rebounds}个篮板。`;
  if (Number(steals) >= 3) return `完成${steals}次抢断，另有${assists}次助攻。`;
  if (Number(assists) >= 10) return `送出${assists}次助攻，直接为队友创造至少${Number(assists)*2}分。`;
  if (Number(rebounds) >= 12) return `抢下${rebounds}个篮板，${doubles === 2 ? '收获两双' : '另有' + assists + '次助攻'}。`;
  if (shots >= made && made > 0) return `${shots}投${made}中，命中率${Math.round(made / shots * 100)}%。`;
  return `贡献${points ?? '—'}分、${rebounds ?? '—'}篮板和${assists ?? '—'}助攻。`;
}

type Side = { periods?: { score: number }[] };

function recapTitle(game: Game, detail?: { awayTeam: Side; homeTeam: Side }) {
  const home = game.homeTeam, away = game.awayTeam;
  if (home.score == null || away.score == null || home.score === away.score) return '比赛回看';
  const homeWon = home.score > away.score;
  const winner = homeWon ? home : away;
  const loser = homeWon ? away : home;
  const margin = Math.abs(home.score - away.score);
  const half = (side?: Side) => {
    const periods = side?.periods;
    if (!periods || periods.length < 4 || !periods.every(q => Number.isFinite(q.score))) return null;
    return periods[0].score + periods[1].score;
  };
  const h = half(detail?.homeTeam), a = half(detail?.awayTeam);
  const deficit = h != null && a != null ? (homeWon ? a - h : h - a) : 0;
  const ot = game.isOvertime || (game.period ?? 0) > 4 ? '加时' : '';
  if (deficit >= 10) return `半场落后 ${deficit} 分，${winner.nameZhCN}${ot}逆转`;
  return `${winner.nameZhCN}${ot}以 ${margin} 分优势击败${loser.nameZhCN}`;
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(useCallback(() => () => setRefreshing(false), []));
  const { day, date, offset, setOffset, setToday, schedule, ranking, games, hasFinal, performers } = useMatchDay();
  const [compare, setCompare] = useState<Star | null>(null);
  const [expanded, setExpanded] = useState(false);
  const { data: favorites = [] } = useFavorites();
  const title = offset === 0 ? '今日' : offset === -1 ? '昨日' : offset === 1 ? '明日' : `${day.getMonth()+1}/${day.getDate()}`;
  const finals = games.filter(g => g.gameStatus === 3);
  const showHeadlines = usePathname() === '/' && offset === 0 && !!schedule.data && !hasFinal && games.length <= 3;
  const headlines = useQuery<{ data: { articles: { id: string; title: string; author?: string; publishedTime: string }[] } }>({
    queryKey: ['translatedNews', 'headlines'],
    queryFn: () => fetchTranslatedNews({ limit: 12 }),
    enabled: showHeadlines,
    staleTime: 5 * 60000,
    retry: false,
  });
  const stories = showHeadlines ? (headlines.data?.data?.articles ?? [])
    .filter(story => story.title && !/梦幻篮球|投注|博彩|盘口|赔率|fantasy|betting/i.test(story.title))
    .slice(0, 3) : [];
  const stars = performers
    .filter(p => finals.some(g => String(g.gameId) === String(p.competitionId)) && Number.isFinite(Number(p.gis)))
    .sort((a, b) => b.gis - a.gis)
    .slice(0, 10);
  const featured = finals.find(g => String(g.gameId) === String(stars[0]?.competitionId));
  const { data: detail } = useQuery({
    queryKey: ['gameDetail', featured?.gameId],
    queryFn: () => fetchGameDetail(featured!.gameId),
    enabled: !!featured,
    staleTime: 5 * 60000,
  });
  const { data: notes } = useQuery<{ performers: (Star & { insight?: string })[] }>({
    queryKey: ['starBriefs', date, stars.map(p => [p.competitionId, p.id, p.stats])],
    queryFn: ({ signal }) => apiGet('/api/v1/nba/todayTopPerformers', { date, scope: 'briefs' }, false, signal),
    enabled: stars.length > 0,
    staleTime: 5 * 60000,
    retry: false,
  });
  const [previousDate, setPreviousDate] = useState(date);
  if (previousDate !== date) {
    setPreviousDate(date);
    setCompare(null);
    setExpanded(false);
  }
  const watched = (game: Game) => favorites.some(f => f.kind === 'team'
    ? [game.homeTeam.abbreviation, game.awayTeam.abbreviation].includes(f.id)
    : (f.teamAbbreviation && [game.homeTeam.abbreviation, game.awayTeam.abbreviation].includes(f.teamAbbreviation)) || performers.some(p => String(p.id) === f.id && String(p.competitionId) === String(game.gameId)));
  const ordered = [...games].sort((a,b) => Number(watched(b)) - Number(watched(a)) || Number(b.gameStatus === 2) - Number(a.gameStatus === 2));
  function changeDay(value: number) {
    setRefreshing(false);
    setOffset(value);
  }
  const refresh = () => {
    setToday(getChineseDate());
    return Promise.all([schedule.refetch(), ranking.isEnabled && ranking.refetch(), showHeadlines && headlines.refetch()]);
  };
  const pullToRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <View style={s.screen}>
      <ScreenHeader title="唰数据" insetsTop={insets.top} rightElement={
        <View style={s.row}>
        <TouchableOpacity accessibilityLabel="NBA 新闻" style={s.news} onPress={() => router.push('/news')}>
          <Ionicons name="newspaper-outline" size={21} color={COLORS.textMain} />
        </TouchableOpacity>
        <TouchableOpacity accessibilityLabel="全部比赛" style={s.action} onPress={() => router.push({ pathname: '/fullgames', params: { offset } })}>
          <Text style={s.meta}>{day.getMonth()+1} 月 {day.getDate()} 日</Text>
          <Ionicons name="calendar-outline" color={COLORS.textMain} size={19} />
        </TouchableOpacity>
        </View>
      } />
      <DayPicker onChange={changeDay} />
      <ScrollView key={date} contentContainerStyle={s.content} refreshControl={
        <RefreshControl tintColor={COLORS.accent} refreshing={refreshing} onRefresh={pullToRefresh} />
      }>
        {schedule.isPending && <ActivityIndicator style={s.loading} color={COLORS.accent} />}
        {schedule.isError && !schedule.data && <ErrorState message={schedule.error instanceof RateLimitError ? schedule.error.message : "赛程更新失败"} onRetry={refresh} />}
        {hasFinal && <>
          <View style={s.heading}>
            <Text style={s.title}>{offset === 0 ? '今日' : offset === -1 ? '昨日' : '当日'}影响力</Text>
            <Text style={s.meta}>已完赛 · GIS 排名</Text>
          </View>
          {ranking.isPending && <ActivityIndicator color={COLORS.accent} />}
          {ranking.isError && !ranking.data && <ErrorState message="球员数据更新失败" onRetry={refresh} />}
          {ranking.isSuccess && !stars.length && <Text style={s.meta}>完赛数据整理中</Text>}
          <View style={s.panel}>
            {stars.slice(0, expanded ? 10 : 5).map((p,i) => {
              const first = i === 0;
              const note = notes?.performers.find(n => String(n.id) === String(p.id) &&
                String(n.competitionId) === String(p.competitionId))?.insight || starInsight(p.stats);
              return <View key={p.id} style={[s.entry, first && s.active]}>
                {first && <LinearGradient colors={['#372A1E', COLORS.card]} start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />}
                <View style={s.star}>
                  <TouchableOpacity style={s.identity} onPress={() => router.push(`/game/${p.competitionId}/player/${p.id}`)}>
                    {!first && <Text style={s.rank}>{stars.findIndex(x => x.gis === p.gis)+1}</Text>}
                    <PlayerPortrait id={p.id} uri={p.headshot} style={first ? s.heroFace : s.face} />
                    <View style={s.flex}>
                      {first && <Text style={s.kicker}>No. 1　·　{p.teamNameZhCN || p.teamAbbreviation}</Text>}
                      <Text numberOfLines={first ? 2 : 1} adjustsFontSizeToFit style={[s.name,first && s.heroName]}>{p.name}</Text>
                      <Text numberOfLines={1} adjustsFontSizeToFit style={s.statLine}>{!first && (p.teamNameZhCN || p.teamAbbreviation) + ' · '}{p.stats.points}分  {p.stats.rebounds}板  {p.stats.assists}助</Text>
                    </View>
                    <Text style={[s.value, !first && s.otherScore]}>{Number(p.gis).toFixed(1)}</Text>
                  </TouchableOpacity>
                  <FavoriteButton kind="player" id={String(p.id)} name={p.name} teamAbbreviation={p.teamAbbreviation} />
                </View>
                <View style={s.row}>
                  <Text style={s.insight}>{note}</Text>
                  <TouchableOpacity style={s.compare} accessibilityLabel={`对比${p.name}的赛季数据`} onPress={() => setCompare(p)}>
                    <Ionicons name="git-compare-outline" size={15} color={COLORS.accent} />
                    <Text style={s.link}>对比</Text>
                  </TouchableOpacity>
                </View>
              </View>;
            })}
            {stars.length > 5 && <TouchableOpacity style={[s.action, s.more]} onPress={() => setExpanded(!expanded)}>
              <Text style={s.link}>{expanded ? '收起' : '更多'}</Text>
              <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={14} color={COLORS.accent} />
            </TouchableOpacity>}
          </View>
        </>}
        {schedule.data && <>
          <View style={s.heading}>
            <Text style={s.title}>{title}比赛 <Text style={s.meta}>  {games.length} 场</Text></Text>
            {!hasFinal && offset === 0 ? <TouchableOpacity style={s.action} onPress={() => changeDay(-1)}>
              <Text style={s.link}>看昨天的表现 ›</Text>
            </TouchableOpacity> : <Text style={s.meta}>客队在前</Text>}
          </View>
          {!games.length && <Text style={s.meta}>当天没有比赛</Text>}
          {ordered.map(g => {
            const recap = featured === g;
            return <TouchableOpacity key={g.gameId} style={[s.card, g.gameStatus === 2 && s.liveCard, watched(g) && s.outline]} onPress={() => router.push(`/game/${g.gameId}`)}>
              {recap && <View style={s.recap}>
                <Image source={getTeamImage(stars[0].teamAbbreviation)} style={s.watermark} />
                <View style={s.row}>
                  <Text style={s.kicker}>{title}回看</Text>
                  <Ionicons name="arrow-up-outline" size={19} color={COLORS.textMain} style={{ transform: [{ rotate: '45deg' }] }} />
                </View>
                <Text style={s.heroName}>{recapTitle(g, detail)}</Text>
                <Text style={s.meta}>{stars[0].name} · {stars[0].stats.points}分 {stars[0].stats.rebounds}板 {stars[0].stats.assists}助</Text>
              </View>}
              <Score game={g} watched={watched(g)} />
            </TouchableOpacity>;
          })}
        </>}
        {stories.length > 0 && <View style={s.newsFeed}>
          <TouchableOpacity accessibilityRole="button" style={s.heading} onPress={() => router.push('/news')}>
            <Text style={s.title}>最新消息</Text>
            <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
          </TouchableOpacity>
          {stories.map(story => <TouchableOpacity key={story.id} style={s.story} onPress={() => router.push(`/news/${story.id}`)}>
            <Text style={s.headline} numberOfLines={2}>{story.title}</Text>
            <Text style={s.meta}>{[story.author, story.publishedTime].filter(Boolean).join('  ·  ')}</Text>
          </TouchableOpacity>)}
        </View>}
      </ScrollView>
      {compare && <PlayerPickerModal visible selectedPlayer1Id={String(compare.id)} selectedPlayer2Id={null}
        onClose={() => setCompare(null)} onSelectPlayer={id => {
          setCompare(null);
          router.push(`/playerComparison/${compare.id}/${id}`);
        }} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 16, paddingBottom: 32 },
  active: { paddingTop: 5, paddingBottom: 4 },
  kicker: { color: '#FFC681', fontSize: 12, fontWeight: '700' },
  heroFace: { height: 62, width: 62, borderRadius: 31, backgroundColor: COLORS.cardElevated },
  heroName: { color: COLORS.textMain, fontWeight: '800', fontSize: 18 },
  more: { justifyContent: 'center', minHeight: 44 },
  recap: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider, overflow: 'hidden', paddingBottom: 12, gap: 5 },
  watermark: { position: 'absolute', width: 128, height: 128, opacity: 0.16, right: -14, top: -24, transform: [{ rotate: '12deg' }] },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  newsFeed: { marginTop: 12 },
  story: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider, paddingVertical: 13, gap: 6 },
  headline: { fontSize: 16, lineHeight: 23, fontWeight: '600', color: COLORS.textMain },
  news: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 6 },
  action: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 40 },
  title: { color: COLORS.textMain, fontWeight: '700', fontSize: 19 },
  meta: { color: COLORS.muted, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  link: { color: COLORS.accent, fontSize: 14, fontWeight: '600' },
  panel: { backgroundColor: COLORS.cardMuted, borderRadius: 18, overflow: 'hidden' },
  star: { flexDirection: 'row', alignItems: 'center' },
  compare: { flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 4, paddingHorizontal: 13 },
  insight: { flex: 1, marginLeft: 14, paddingVertical: 6, fontSize: 13, lineHeight: 18, color: '#CBD1D8' },
  entry: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.borderSubtle },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingLeft: 8, gap: 8 },
  statLine: { fontSize: 13, color: '#BBC3CD', lineHeight: 18, fontVariant: ['tabular-nums'] },
  otherScore: { color: '#D3DCE8', fontSize: 18 },
  rank: { width: 16, fontWeight: '700', color: COLORS.muted, textAlign: 'center' },
  face: { height: 36, width: 36, borderRadius: 18, backgroundColor: COLORS.cardElevated },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 15, color: COLORS.textMain, fontWeight: '600' },
  value: { fontSize: 23, fontWeight: '800', color: '#FFC681', fontVariant: ['tabular-nums'] },
  card: { borderRadius: 16, padding: 13, marginBottom: 9, backgroundColor: COLORS.card, gap: 8 },
  outline: { borderWidth: 1, borderColor: COLORS.accent },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveCard: { backgroundColor: '#20181D', borderColor: '#542931', borderWidth: StyleSheet.hairlineWidth },
  live: { color: '#FF7777', fontWeight: '700' },
  loading: { marginTop: 50 },
});
