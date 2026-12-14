import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { useRouter } from 'expo-router';
import { Favorite, FavoriteButton, useFavorites } from '../../src/components/Favorite';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Image, Alert,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Modal, RefreshControl,
  Linking,
  Switch,
  ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { COLORS } from '../../src/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { getTeamImage } from '../../src/utils/teamImages';
import { getPushOptIn, setPushOptIn } from '../../src/services/pushPreferences';
import {
  registerForPushNotifications, unregisterPushNotifications,
  sendPushTokenToServer,
} from '../../src/services/notifications';
import { usePostHog } from 'posthog-react-native';

import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import { gameTime, Game, Star, useMatchDay } from '../../src/components/MatchDay';
import { fetchGameDetail, fetchPlayerDetails, fetchTeamRecentGames } from '../../src/services/api';
import { ErrorState } from '../../src/components/ErrorState';

type BoxPlayer = { athleteId: string; headshot?: string; stats?: Star['stats']; gis?: number; didNotPlay?: boolean };
type BoxTeam = { starters: BoxPlayer[]; bench: BoxPlayer[]; didNotPlay: BoxPlayer[] };

function FollowedGame({ game, players, performers }: { game: Game; players: Favorite[]; performers: Star[] }) {
  const router = useRouter();
  const started = game.gameStatus === 2 || game.gameStatus === 3;
  const find = (id: string) => performers.find(p => String(p.id) === id && String(p.competitionId) === String(game.gameId));
  // Only look up a followed game if the daily list cannot confirm a player's status.
  const missing = started && players.some(p => !find(p.id));
  const detail = useQuery<{ boxscore?: { teams: BoxTeam[] } }>({
    queryKey: ['gameDetail', String(game.gameId)],
    queryFn: () => fetchGameDetail(game.gameId),
    enabled: missing,
    refetchInterval: missing && game.gameStatus === 2 ? 60000 : false,
  });
  const box = detail.data?.boxscore?.teams?.flatMap(t => [...(t.starters || []), ...(t.bench || []), ...(t.didNotPlay || [])]);
  return (
    <LinearGradient colors={['#203853', '#121D2A', '#14171D']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.group}>
      <TouchableOpacity onPress={() => router.push(`/game/${game.gameId}`)}>
        <View style={styles.match}>
          {[game.awayTeam, game.homeTeam].map((team, i) => <React.Fragment key={team.abbreviation}>
            {i === 1 && <View style={{ alignItems: 'center', flex: 1.55 }}>
              <Text style={styles.score} numberOfLines={1} adjustsFontSizeToFit>
                {started ? `${game.awayTeam.score ?? '–'} – ${game.homeTeam.score ?? '–'}` : gameTime(game)}
              </Text>
              <Text style={[styles.kicker, game.gameStatus === 2 && { color: '#FF927F' }]}>{started ? gameTime(game) : game.gameStatus === 1 ? '北京时间' : ''}</Text>
            </View>}
            <View style={{ alignItems: 'center', flex: 1, gap: 7 }}>
              <Image source={getTeamImage(team.abbreviation)} style={styles.logo} />
              <Text style={styles.heading}>{team.nameZhCN || team.abbreviation}</Text>
              <Text style={styles.caption}>{i ? '主场' : '客场'}</Text>
            </View>
          </React.Fragment>)}
        </View>
        <View style={styles.cta}>
          <Text style={styles.kicker}>{game.gameStatus === 3 ? '战报与数据' : game.gameStatus === 2 ? '比赛实况' : '查看对阵'}</Text>
          <Ionicons name="chevron-forward" size={14} color="#B5D9FF" />
        </View>
      </TouchableOpacity>
      {started && players.length > 0 && <View style={[styles.bar, { marginTop: 12 }]}>
        <View style={{ flex: 1 }} />
        {['分','板','助','GIS'].map((label,i) => <Text key={label} style={[styles.stat, i === 3 && styles.gis, styles.caption]}>{label}</Text>)}
      </View>}
      {players.map(p => {
        const athlete = box?.find(a => String(a.athleteId) === p.id);
        const ranked = find(p.id);
        const row = ranked ?? athlete;
        const status = !started ? (game.gameStatus === 6 ? '延期' : '未开赛') : athlete?.didNotPlay && !ranked
          ? game.gameStatus === 3 ? '未出场' : '暂未登场' : !row?.stats ? '数据待更新' : null;
        const team = game.homeTeam.abbreviation === p.teamAbbreviation ? game.homeTeam : game.awayTeam;
        return <TouchableOpacity key={p.id} style={styles.line} onPress={() => router.push(`/player/${p.id}`)}>
          <PlayerPortrait id={p.id} uri={row?.headshot} style={styles.portrait} />
          <View style={{ flex: 1, paddingVertical: 8 }}>
            <Text style={styles.label}>{p.name}</Text>
            <Text style={styles.caption}>{team.nameZhCN || team.abbreviation}</Text>
          </View>
          {status ? <Text style={styles.caption}>{status}</Text> : <>
            <Text style={styles.stat}>{row?.stats?.points ?? '—'}</Text>
            <Text style={styles.stat}>{row?.stats?.rebounds ?? '—'}</Text>
            <Text style={styles.stat}>{row?.stats?.assists ?? '—'}</Text>
            <Text style={[styles.stat, styles.gis]}>{row?.gis == null ? '—' : Number(row.gis).toFixed(1)}</Text>
          </>}
        </TouchableOpacity>;
      })}
    </LinearGradient>
  );
}

type Fixture = {
  id: string; date: string; dateFormatted: { shortDate: string }; won?: boolean;
  awayTeam: Game['awayTeam']; homeTeam: Game['homeTeam'];
};

function TeamForm({ team }: { team: Favorite }) {
  const router = useRouter();
  const [upcoming, setUpcoming] = useState(false);
  const { data, isPending, isError, refetch } = useQuery<{ last5Games: Fixture[]; next3Games: Fixture[] }>({
    queryKey: ['teamRecentGames', team.id],
    queryFn: () => fetchTeamRecentGames(team.id, { limit: 5 }),
    staleTime: 300000,
  });
  const recent = data?.last5Games ?? [];
  const wins = recent.filter(g => g.won).length;
  const fixtures = upcoming ? data?.next3Games ?? [] : recent;
  return <View style={[styles.card, { marginBottom: 18 }]}>
    <TouchableOpacity style={styles.row} onPress={() => router.push(`/team/${team.id}`)}>
      <Image source={getTeamImage(team.id)} style={{ width: 44, height: 44 }} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={styles.heading}>{team.name}</Text>
        <Text style={styles.caption}>{recent.length ? `近${recent.length}场  ·  ${wins}胜 ${recent.length - wins}负` : '球队详情'}</Text>
      </View>
      <Ionicons name="chevron-forward" size={17} color={COLORS.muted} />
    </TouchableOpacity>
    <View style={styles.switcher}>
      {['近期战绩','未来赛程'].map((title, i) => <TouchableOpacity key={title} onPress={() => setUpcoming(i === 1)}
        style={[styles.segment, upcoming === Boolean(i) && { backgroundColor: '#30343D' }]}>
        <Text style={{ color: upcoming === Boolean(i) ? 'white' : COLORS.muted, fontWeight: '600' }}>{title}</Text>
      </TouchableOpacity>)}
    </View>
    {isPending ? <ActivityIndicator style={styles.row} /> : isError ? <ErrorState message="暂时无法加载球队赛程" onRetry={() => refetch()} /> :
      !fixtures.length ? <Text style={[styles.caption, styles.row]}>暂无比赛</Text> :
      fixtures.map(g => {
        const home = g.homeTeam.abbreviation === team.id;
        const opponent = home ? g.awayTeam : g.homeTeam;
        const own = home ? g.homeTeam : g.awayTeam;
        const tip = new Date(g.date).toLocaleTimeString('zh-CN', { timeZone: 'Asia/Shanghai', hour12: false, hour: '2-digit', minute: '2-digit' });
        return <TouchableOpacity key={g.id} style={styles.fixture} onPress={() => router.push(`/game/${g.id}`)}>
          <Text style={[styles.caption, { width: 62 }]}>{g.dateFormatted.shortDate}</Text>
          <Text style={styles.caption}>{home ? '主' : '客'}</Text>
          <Image source={getTeamImage(opponent.abbreviation)} style={{ width: 24, height: 24 }} />
          <Text style={[styles.label, { flex: 1 }]}>{opponent.nameZhCN || opponent.abbreviation}</Text>
          <Text style={styles.result}>{upcoming ? tip : `${own.score} – ${opponent.score}`}</Text>
          {!upcoming && <Text style={{ color: g.won ? '#54DAB0' : '#FF8987', fontWeight: '700' }}>{g.won ? '胜' : '负'}</Text>}
        </TouchableOpacity>;
      })}
  </View>;
}

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const favorites = useFavorites();
  const client = useQueryClient();
  const { schedule, games, performers, ranking, date, day, offset, setOffset } = useMatchDay();
  const list = favorites.data ?? [];
  const unknown = list.filter(f => f.kind === 'player' && !f.teamAbbreviation && !performers.some(p => String(p.id) === f.id));
  const profiles = useQueries({ queries: unknown.map(p => ({
    queryKey: ['playerDetails', p.id], queryFn: () => fetchPlayerDetails(p.id), staleTime: 3600000,
  })) });
  const entries: Favorite[] = list.map(f => ({ ...f, teamAbbreviation: f.kind === 'team' ? f.id :
    performers.find(p => String(p.id) === f.id)?.teamAbbreviation ?? f.teamAbbreviation ??
    profiles[unknown.indexOf(f)]?.data?.team?.abbreviation }));
  const groups = games.map(game => ({ game, items: entries.filter(f =>
    f.teamAbbreviation && [game.awayTeam.abbreviation, game.homeTeam.abbreviation].includes(f.teamAbbreviation))
  })).filter(g => g.items.length).sort((a,b) => Number(b.game.gameStatus === 2) - Number(a.game.gameStatus === 2));
  const teams = entries.filter(f => f.kind === "team");
  const idle = entries.filter(f => f.kind === "player" && !groups.some(g => g.items.includes(f)));
  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([favorites.refetch(), schedule.refetch(), ranking.isEnabled && ranking.refetch(),
        ...teams.map(t => client.invalidateQueries({ queryKey: ['teamRecentGames', t.id] })),
        ...profiles.filter(p => p.isError).map(p => p.refetch())]);
    } finally { setRefreshing(false); }
  }
  return <View style={styles.container}>
    <View style={[styles.top, { paddingTop: insets.top + 4 }]}>
      <Text style={styles.title}>我的关注</Text>
      <TouchableOpacity accessibilityLabel="设置与关注" style={styles.icon} onPress={() => setSettings(true)}>
        <Ionicons name="options-outline" size={23} color="white" />
      </TouchableOpacity>
    </View>
    <ScrollView key={date} contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.accent} />}>
      {favorites.isPending ? <ActivityIndicator /> : favorites.isError ? <ErrorState message="暂时无法读取关注" onRetry={refresh} /> :
        !list.length ? <View style={[styles.group, { padding: 24, gap: 10 }]}>
          <Text style={styles.heading}>关注你的主队</Text>
          <Text style={styles.value}>在球队或球员页点亮星标，集中查看赛程、战绩和个人表现。</Text>
          <TouchableOpacity style={styles.action} onPress={() => router.navigate('/teams')}><Text style={styles.link}>浏览球队 ›</Text></TouchableOpacity>
        </View> : <>
          <View style={styles.bar}>
            <TouchableOpacity onPress={() => setOffset(0)} accessibilityLabel="回到今天" style={styles.action}>
              <Text style={styles.heading}>{['前天','昨天','今天','明天','后天'][offset+2]}  <Text style={styles.kicker}>{day.getMonth()+1}月{day.getDate()}日 · 周{'日一二三四五六'[day.getDay()]}</Text></Text>
            </TouchableOpacity>
            <View style={{ flexDirection: 'row' }}>
              {[-1,1].map(n => <TouchableOpacity accessibilityLabel={n < 0 ? '前一天' : '后一天'} key={n} style={styles.arrow}
                disabled={Math.abs(offset+n)>2} onPress={() => setOffset(offset+n)}>
                <Ionicons name={n < 0 ? 'chevron-back' : 'chevron-forward'} size={20} color={Math.abs(offset+n)>2 ? COLORS.divider : 'white'} />
              </TouchableOpacity>)}
            </View>
          </View>
          {schedule.isPending && <ActivityIndicator />}
          {(schedule.isError || ranking.isError) && <ErrorState message="比赛数据更新失败" onRetry={refresh} />}
          {groups.map(({ game, items }) => <FollowedGame key={game.gameId} game={game} players={items.filter(f => f.kind === 'player')} performers={performers} />)}
          {schedule.data && !groups.length && <Text style={[styles.kicker, { marginBottom: 16 }]}>这天没有关注的比赛</Text>}
          {teams.length > 0 && <Text style={[styles.heading, { marginVertical: 14 }]}>我的球队</Text>}
          {teams.map(team => <TeamForm key={team.id} team={team} />)}
          {schedule.data && idle.length > 0 && <View style={styles.card}>
            {idle.map(f => <TouchableOpacity key={f.id} style={styles.row} onPress={() => router.push(`/player/${f.id}`)}>
              <PlayerPortrait id={f.id} style={styles.portrait} />
              <Text style={[styles.label, { flex: 1 }]}>{f.name}</Text>
              <Text style={styles.caption}>{f.teamAbbreviation ? '当日无比赛' : '球队待更新'} ›</Text>
            </TouchableOpacity>)}
          </View>}
        </>}
    </ScrollView>
    <Modal visible={settings} animationType="slide" onRequestClose={() => setSettings(false)}>
      {settings && <Settings close={() => setSettings(false)} />}
    </Modal>
  </View>;
}

function Settings({ close }: { close: () => void }) {
  const router = useRouter();
  const { data: favorites, isError } = useFavorites();
  const insets = useSafeAreaInsets();
  const posthog = usePostHog();
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushLoading, setPushLoading] = useState(true);
  const [pushBusy, setPushBusy] = useState(false);

  const appVersion = Constants.expoConfig?.version ?? Application.nativeApplicationVersion ?? '—';
  const buildVersion = Constants.appOwnership === 'expo' ? null : Application.nativeBuildVersion;

  const loadPushPref = useCallback(async () => {
    try {
      const on = await getPushOptIn();
      setPushEnabled(on);
    } finally {
      setPushLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPushPref();
  }, [loadPushPref]);

  const handlePressLink = (url: string) => {
    Linking.openURL(url).catch((err) => {
      if (__DEV__) console.error('Failed to open URL:', err);
    });
  };

  const onTogglePush = async (value: boolean) => {
    setPushBusy(true);
    try {
      if (value) {
        const token = await registerForPushNotifications();
        if (!token) {
          Alert.alert('未开启通知', '请在系统设置中允许唰数据发送通知。');
          return;
        }
        if (!await sendPushTokenToServer(token)) throw new Error('Registration failed');
      } else {
        await unregisterPushNotifications();
      }
      await setPushOptIn(value);
      setPushEnabled(value);
      posthog.capture('push_notifications_toggled', { enabled: value });
    } catch {
      Alert.alert('提醒设置未更新', '请检查网络连接并重试。');
    } finally {
      setPushBusy(false);
    }
  };

  const [gisOpen, setGisOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const teams = favorites?.filter(f => f.kind === 'team') ?? [];
  const players = favorites?.filter(f => f.kind === 'player') ?? [];
  return (
    <View style={[styles.container, { backgroundColor: '#0B0C0F' }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>设置</Text>
        <TouchableOpacity onPress={close} style={styles.icon} accessibilityLabel="完成">
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={styles.bar}>
          <Text style={styles.heading}>管理关注</Text>
          {!!favorites?.length && <TouchableOpacity style={styles.action} onPress={() => setEditing(!editing)}>
            <Text style={styles.link}>{editing ? '完成' : '编辑'}</Text>
          </TouchableOpacity>}
        </View>
        <View style={styles.card}>
          {[...teams, ...players].map((item, i) => (
            <View key={item.kind + item.id}>
              {i > 0 && <View style={styles.divider} />}
              <View style={styles.row}>
                <TouchableOpacity style={[styles.inline, { flex: 1 }]} onPress={() => { close(); router.push(`/${item.kind}/${item.id}`); }}>
                  {item.kind === 'team' ?
                    <Image source={getTeamImage(item.id)} style={{ width: 38, height: 38 }} /> :
                    <PlayerPortrait id={item.id} style={styles.portrait} />}
                  <View style={{ flex: 1, gap: 3 }}>
                    <Text style={styles.label}>{item.name}</Text>
                    <Text style={styles.caption}>{item.kind === 'team' ? '球队' : '球员'}  ·  {item.kind === 'team' ? item.id : item.teamAbbreviation ?? '个人资料'}</Text>
                  </View>
                  {!editing && <Ionicons name="chevron-forward" size={17} color={COLORS.muted} />}
                </TouchableOpacity>
                {editing && <FavoriteButton {...item} />}
              </View>
            </View>
          ))}
          {!favorites?.length && <Text style={[styles.kicker,styles.row]}>{isError ? '暂时无法读取关注' : '还没有关注球队或球员'}</Text>}
          <View style={styles.divider} />
          <TouchableOpacity style={styles.row} onPress={() => { close(); router.navigate('/teams'); }}>
            <View style={styles.inline}><Ionicons name="add-circle-outline" size={23} color={COLORS.accent} /><Text style={styles.link}>添加球队</Text></View>
          </TouchableOpacity>
        </View>
        <Text style={styles.hint}>{editing ? '轻点星标取消关注' : `${teams.length} 支球队 · ${players.length} 名球员，关注仅保存在本机`}</Text>
        <Text style={styles.sectionTitle}>通知</Text>
        <View style={[styles.card,styles.row]}>
          <Ionicons name="notifications-outline" size={22} color="#FFBE66" />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.label}>比赛提醒</Text>
            <Text style={styles.caption}>全部比赛的末节胶着时刻和赛后最佳</Text>
          </View>
          {pushLoading || pushBusy ? <ActivityIndicator /> :
            <Switch value={pushEnabled} onValueChange={onTogglePush} trackColor={{ true: COLORS.accent }} />}
        </View>
        <Text style={styles.sectionTitle}>了解唰数据</Text>
        <View style={styles.card}>
          <TouchableOpacity style={styles.row} onPress={() => setGisOpen(!gisOpen)}>
            <Ionicons name="stats-chart-outline" size={21} color="#70BFFF" />
            <Text style={[styles.label,{ flex: 1 }]}>GIS 评分说明</Text>
            <Ionicons name={gisOpen ? 'chevron-up' : 'chevron-down'} size={17} color={COLORS.muted} />
          </TouchableOpacity>
          {gisOpen && <Text style={styles.hint}>GIS 衡量单场表现，综合得分、投篮效率、篮板、助攻和防守，扣除失误等影响。获胜加 2 分。</Text>}
          <View style={styles.divider} />
          <TouchableOpacity style={styles.row} onPress={() => {
            posthog.capture('privacy_policy_tapped');
            handlePressLink('https://swishinsight.com/privacy/');
          }}>
            <Ionicons name="shield-checkmark-outline" size={22} color="#62D2B3" />
            <Text style={[styles.label,{ flex: 1 }]}>隐私政策</Text>
            <Ionicons name="open-outline" size={17} color={COLORS.muted} />
          </TouchableOpacity>
        </View>
        <View style={styles.footerBlock}>
          <Text style={styles.footerText}>唰数据 · Swish Insight  {appVersion}{buildVersion ? ` (${buildVersion})` : ''}</Text>
          <Text style={styles.footerText}>非官方统计工具，与 ESPN 或 NBA 无官方关联。</Text>
          <Text style={styles.icpText}>沪ICP备2026014116号-1A</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  portrait: { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.cardElevated, marginRight: 6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  title: { color: 'white', fontSize: 29, fontWeight: '800', letterSpacing: -0.6 },
  icon: { height: 44, width: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#20232A' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  arrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  match: { flexDirection: 'row', alignItems: 'center', paddingVertical: 15 },
  logo: { width: 58, height: 58 },
  score: { fontSize: 30, color: 'white', fontVariant: ['tabular-nums'], fontWeight: '800', letterSpacing: -0.8 },
  kicker: { color: '#BDCEE1', lineHeight: 22, fontWeight: '500', fontSize: 14 },
  cta: { borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#FFFFFF26', paddingTop: 12, gap: 4, alignItems: 'center', justifyContent: 'center', flexDirection: 'row' },
  switcher: { backgroundColor: '#0D0E11', marginHorizontal: 12, borderRadius: 12, padding: 3, flexDirection: 'row', marginBottom: 6 },
  segment: { flex: 1, minHeight: 38, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  fixture: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, marginHorizontal: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.borderSubtle },
  result: { fontSize: 16, fontVariant: ['tabular-nums'], fontWeight: '600', color: 'white' },
  hint: { color: COLORS.muted, fontSize: 13, marginHorizontal: 10, marginVertical: 10, lineHeight: 20 },
  action: { minHeight: 44, justifyContent: 'center' },
  link: { color: COLORS.accent, fontWeight: '600', fontSize: 15 },
  heading: { fontSize: 18, fontWeight: '700', color: COLORS.textMain },
  group: { borderRadius: 22, padding: 14, marginBottom: 8 },
  line: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  stat: { width: '10%', color: COLORS.textMain, fontVariant: ['tabular-nums'], textAlign: 'right', fontSize: 16 },
  gis: { width: '17%', color: COLORS.accent, fontWeight: '700' },
  caption: { color: COLORS.muted, fontSize: 12 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },

  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 40,
  },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: 'white', marginTop: 22, marginBottom: 12 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    overflow: 'hidden',
  },
  row: {
    gap: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  label: {
    color: COLORS.textMain,
    fontSize: 16,
  },
  value: {
    color: COLORS.muted,
    fontSize: 16, lineHeight: 24,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: COLORS.divider,
    marginLeft: 16,
  },
  footerBlock: {
    marginTop: 32,
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  footerText: {
    color: COLORS.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  icpText: {
    color: COLORS.muted,
    fontSize: 11,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
});
