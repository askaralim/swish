import { columns, DayPicker, Score, Star, Game, useMatchDay } from '../../src/components/MatchDay';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { ActivityIndicator, Image, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ErrorState } from '../../src/components/ErrorState';
import { FavoriteButton, useFavorites } from '../../src/components/Favorite';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { COLORS } from '../../src/constants/theme';
import { fetchAppConfig, getChineseDate } from '../../src/services/api';
import { getTeamImage } from '../../src/utils/teamImages';

function starInsight(stats: Star['stats']) {
  const { points, rebounds, assists, steals, blocks, turnovers } = stats;
  const doubles = [points, rebounds, assists, steals, blocks].filter(n => Number(n) >= 10).length;
  const [threes, attempts] = String(stats.threePointers).split('-').map(Number);
  if (Number(steals) >= 3 && Number(blocks) >= 3) return `防守端也有${steals}次抢断和${blocks}次盖帽。`;
  if (doubles === 3) return '三项数据上双，拿下三双。';
  if (threes >= 5 && attempts >= threes) return `三分球${attempts}投${threes}中，外线拿下${threes * 3}分。`;
  if (Number(assists) >= 8 && Number(turnovers) <= 1 && turnovers != null)
    return `送出${assists}次助攻，${Number(turnovers) === 0 ? '全场零失误' : '仅有1次失误'}。`;
  const [made, shots] = String(stats.fieldGoals).split('-').map(Number);
  if (shots >= made && made > 0) return `全场${shots}投${made}中，命中率${Math.round(made / shots * 100)}%。`;
  return '';
}

function Comparison({ pair }: { pair: Star[] }) {
  return (
    <View style={s.card}>
      <View style={s.row}>
        <Text style={[s.name, s.center, s.flex]}>{pair[0].name}</Text>
        <View style={{ width: 44 }} />
        <Text style={[s.name, s.center, s.flex]}>{pair[1].name}</Text>
      </View>
      <View style={s.row}>
        <Text style={[s.value, s.flex, s.center]}>{pair[0].gis}</Text><Text style={[s.meta, s.center, { width: 44 }]}>GIS</Text><Text style={[s.value, s.flex, s.center]}>{pair[1].gis}</Text>
      </View>
      {Object.entries(columns).map(([key, label]) => (
        <View key={key} style={s.row}>
          <Text style={[s.name, s.flex, s.center]}>{pair[0].stats[key as keyof typeof columns] ?? '—'}</Text>
          <Text style={[s.meta, s.center, { width: 44 }]}>{label}</Text>
          <Text style={[s.name, s.flex, s.center]}>{pair[1].stats[key as keyof typeof columns] ?? '—'}</Text>
        </View>
      ))}
    </View>
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  useFocusEffect(useCallback(() => () => setRefreshing(false), []));
  const { day, date, offset, setOffset, setToday, schedule, ranking, games, hasFinal, performers } = useMatchDay();
  const [allGames, setAllGames] = useState(false);
  const [selected, setSelected] = useState<string[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const { data: favorites = [] } = useFavorites();
  const title = offset === 0 ? '今日' : offset === -1 ? '昨日' : offset === 1 ? '明日' : `${day.getMonth()+1}/${day.getDate()}`;
  const config = useQuery({ queryKey: ['appConfig'], queryFn: fetchAppConfig, staleTime: 1800000 });
  const stars = performers.slice(0, 10);
  const [previousDate, setPreviousDate] = useState(date);
  if (previousDate !== date) {
    setPreviousDate(date);
    setSelected(null);
    setExpanded(false);
    setAllGames(false);
  }
  const insight = !selected && stars.length ? starInsight(stars[0].stats) : '';
  const watched = (game: Game) => favorites.some(f => f.kind === 'team'
    ? [game.homeTeam.abbreviation, game.awayTeam.abbreviation].includes(f.id)
    : (f.teamAbbreviation && [game.homeTeam.abbreviation, game.awayTeam.abbreviation].includes(f.teamAbbreviation)) || performers.some(p => String(p.id) === f.id && String(p.competitionId) === String(game.gameId)));
  const ordered = [...games].sort((a,b) => Number(watched(b)) - Number(watched(a)) || Number(b.gameStatus === 2) - Number(a.gameStatus === 2));
  const pair = stars.filter(p => selected?.includes(p.id));
  function changeDay(value: number) {
    setRefreshing(false);
    setOffset(value);
  }
  function choose(p: Star) {
    if (!selected) {
      if (p.competitionId) router.push(`/game/${p.competitionId}`);
      else router.push(`/player/${p.id}`);
      return;
    }
    setSelected(selected.includes(p.id) ? selected.filter(id => id !== p.id) : [...pair.slice(-1).map(x => x.id), p.id]);
  }
  const refresh = () => {
    setToday(getChineseDate());
    return Promise.all([schedule.refetch(), ranking.isEnabled && ranking.refetch()]);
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
      <ScreenHeader title="唰数据" insetsTop={insets.top + 6} rightElement={
        <TouchableOpacity style={s.action} onPress={() => router.push({ pathname: '/fullgames', params: { offset } })}>
          <Text style={s.meta}>{day.getMonth()+1} 月 {day.getDate()} 日</Text>
          <Ionicons name="calendar-outline" color={COLORS.textMain} size={19} />
        </TouchableOpacity>
      } />
      <DayPicker onChange={changeDay} />
      <ScrollView key={date} contentContainerStyle={s.content} refreshControl={
        <RefreshControl tintColor={COLORS.accent} refreshing={refreshing} onRefresh={pullToRefresh} />
      }>
        {schedule.isPending && <ActivityIndicator style={s.loading} color={COLORS.accent} />}
        {schedule.isError && <ErrorState message="赛程更新失败" onRetry={refresh} />}
        {schedule.data && <>
          <View style={s.heading}>
            <Text style={s.title}>{title}比赛 <Text style={s.meta}>  {games.length} 场</Text></Text>
            {!hasFinal && offset === 0 ? <TouchableOpacity style={s.action} onPress={() => changeDay(-1)}>
              <Text style={s.link}>看昨天的表现 ›</Text>
            </TouchableOpacity> : <Text style={s.meta}>客队在前</Text>}
          </View>
          {!games.length && <Text style={s.meta}>当天没有比赛</Text>}
          {ordered.slice(0, allGames ? undefined : 3).map(g => {
            const leader = performers.find(p => String(p.competitionId) === String(g.gameId));
            return <TouchableOpacity key={g.gameId} style={[s.card, g.gameStatus === 2 && s.liveCard, watched(g) && s.outline]} onPress={() => router.push(`/game/${g.gameId}`)}>
              <Score game={g} watched={watched(g)} />
              {leader && <Text style={[s.meta,s.center]}>{leader.name}　{leader.stats.points} 分 · {leader.stats.rebounds} 板 · {leader.stats.assists} 助</Text>}
            </TouchableOpacity>;
          })}
          {ordered.length > 3 && <TouchableOpacity style={[s.action, { justifyContent: 'center' }]} onPress={() => setAllGames(!allGames)}>
            <Text style={s.link}>{allGames ? '收起赛程' : `全部 ${ordered.length} 场 ↓`}</Text>
          </TouchableOpacity>}
        </>}
        {hasFinal && <>
          <View style={s.heading}>
            <Text style={s.title}>{offset === 0 ? '今日之星' : offset === -1 ? '昨日之星' : '当日之星'} <Text style={s.meta}>  GIS</Text></Text>
            {stars.length > 1 && <TouchableOpacity style={s.action} onPress={() => setSelected(selected ? null : [])}>
              <Ionicons name="git-compare-outline" size={16} color={COLORS.accent} />
              <Text style={s.link}>{selected ? '退出对比' : '对比'}</Text>
            </TouchableOpacity>}
          </View>
          {ranking.isPending && <ActivityIndicator color={COLORS.accent} />}
          {ranking.isError && <ErrorState message="球员数据更新失败" onRetry={refresh} />}
          {ranking.isSuccess && !stars.length && <Text style={s.meta}>完赛数据整理中</Text>}
          {selected && <Text style={s.meta}>选择两名球员比较单场数据 · {pair.length}/2</Text>}
          {pair.length === 2 && <Comparison pair={pair} />}
          <View style={s.panel}>
            {stars.slice(0, expanded ? 10 : 5).map((p,i) => (
              <View key={p.id} style={[s.entry, (selected ? selected.includes(p.id) : i === 0) && s.active]}>
                <View style={s.star}>
                  <TouchableOpacity style={s.identity} onPress={() => choose(p)}>
                    <Text style={[s.rank, i === 0 && s.link]}>{stars.findIndex(x => x.gis === p.gis)+1}</Text>
                    <Image style={s.face} source={config.data?.showPlayerHeadshots && p.headshot ? {uri:p.headshot} : getTeamImage(p.teamAbbreviation)} />
                    <View style={s.flex}>
                      <Text numberOfLines={1} style={s.name}>{p.name}</Text>
                      <Text numberOfLines={1} style={s.statLine}>{p.teamNameZhCN || p.teamAbbreviation} · {p.stats.points}分  {p.stats.rebounds}板  {p.stats.assists}助</Text>
                    </View>
                    <Text style={[s.value, i > 0 && s.otherScore]}>{Number(p.gis).toFixed(1)}</Text>
                  </TouchableOpacity>
                  {selected ? <TouchableOpacity style={s.check} onPress={() => choose(p)}>
                    <Ionicons name={selected.includes(p.id) ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={COLORS.accent} />
                  </TouchableOpacity> : <FavoriteButton kind="player" id={String(p.id)} name={p.name} teamAbbreviation={p.teamAbbreviation} />}
                </View>
                {i === 0 && !!insight && <Text style={s.insight}>{insight}</Text>}
              </View>
            ))}
          </View>
          {stars.length > 5 && !selected && <TouchableOpacity style={[s.action, { justifyContent: "center" }]} onPress={() => setExpanded(!expanded)}>
            <Text style={s.link}>{expanded ? '收起' : `展开前 ${stars.length} 名`}</Text>
          </TouchableOpacity>}
        </>}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { paddingHorizontal: 14, paddingBottom: 32 },
  active: { backgroundColor: COLORS.accentSoft },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 48 },
  action: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 40 },
  title: { color: COLORS.textMain, fontWeight: '700', fontSize: 19 },
  meta: { color: COLORS.muted, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  link: { color: COLORS.accent, fontSize: 14, fontWeight: '600' },
  panel: { backgroundColor: COLORS.cardMuted, borderRadius: 18, overflow: 'hidden' },
  star: { flexDirection: 'row', alignItems: 'center' },
  insight: { marginLeft: 76, marginRight: 12, marginTop: -4, marginBottom: 9, fontSize: 13, lineHeight: 18, color: '#B9DEFA' },
  entry: { borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.borderSubtle },
  identity: { flex: 1, flexDirection: 'row', alignItems: 'center', paddingVertical: 8, paddingLeft: 8, gap: 8 },
  statLine: { fontSize: 13, color: '#BBC3CD', lineHeight: 18, fontVariant: ['tabular-nums'] },
  otherScore: { color: '#D3DCE8', fontSize: 18 },
  rank: { width: 16, fontWeight: '700', color: COLORS.muted, textAlign: 'center' },
  face: { height: 36, width: 36, borderRadius: 18, backgroundColor: COLORS.cardElevated },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 15, color: COLORS.textMain, fontWeight: '600' },
  value: { fontSize: 20, fontWeight: '700', color: COLORS.accent, fontVariant: ['tabular-nums'] },
  check: { width: 40, alignItems: 'center', paddingVertical: 12 },
  card: { borderRadius: 16, padding: 13, marginBottom: 9, backgroundColor: COLORS.card, gap: 8 },
  outline: { borderWidth: 1, borderColor: COLORS.accent },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  liveCard: { backgroundColor: '#20181D', borderColor: '#542931', borderWidth: StyleSheet.hairlineWidth },
  live: { color: '#FF7777', fontWeight: '700' },
  center: { textAlign: 'center' },
  loading: { marginTop: 50 },
});
