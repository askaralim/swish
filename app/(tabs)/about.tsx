import { useRouter } from 'expo-router';
import { Favorite, FavoriteButton, useFavorites } from '../../src/components/Favorite';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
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
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { getPushOptIn, setPushOptIn } from '../../src/services/pushPreferences';
import {
  registerForPushNotifications,
  sendPushTokenToServer,
} from '../../src/services/notifications';
import { usePostHog } from 'posthog-react-native';

import { useQueries, useQuery } from '@tanstack/react-query';
import { DayPicker, Game, Score, Star, useMatchDay } from '../../src/components/MatchDay';
import { fetchGameDetail, fetchPlayerDetails, fetchTeamRecentGames } from '../../src/services/api';
import { ErrorState } from '../../src/components/ErrorState';

type BoxPlayer = { athleteId: string; stats?: Star['stats']; gis?: number; didNotPlay?: boolean };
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
    <View style={styles.group}>
      <TouchableOpacity onPress={() => router.push(`/game/${game.gameId}`)}><Score game={game} /></TouchableOpacity>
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
    </View>
  );
}

function IdleFavorite({ item }: { item: Favorite }) {
  const router = useRouter();
  const { data } = useQuery({
    queryKey: ['teamRecentGames', item.id],
    queryFn: () => fetchTeamRecentGames(item.id, { limit: 5 }),
    enabled: item.kind === 'team',
    staleTime: 300000,
  });
  const last = item.kind === 'team' && data?.last5Games?.[0];
  return <View>
    <TouchableOpacity style={styles.row} onPress={() => router.push(`/${item.kind}/${item.id}`)}>
      <Text style={[styles.label, { flex: 1 }]}>{item.name}</Text>
      <Text style={styles.caption}>{item.teamAbbreviation ? '当日无比赛' : '球队待更新'} ›</Text>
    </TouchableOpacity>
    {last?.id && last.awayTeam?.score != null && last.homeTeam?.score != null &&
      <TouchableOpacity style={styles.row} onPress={() => router.push(`/game/${last.id}`)}>
        <Text style={styles.caption}>最近一场 · {last.dateFormatted?.date}</Text>
        <Text style={styles.link}>{last.awayTeam.nameZhCN} {last.awayTeam.score} – {last.homeTeam.score} {last.homeTeam.nameZhCN} ›</Text>
      </TouchableOpacity>}
  </View>;
}

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const favorites = useFavorites();
  const { schedule, games, performers, ranking, date } = useMatchDay();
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
  const idle = entries.filter(f => !groups.some(g => g.items.includes(f)));
  async function refresh() {
    setRefreshing(true);
    try {
      await Promise.all([favorites.refetch(), schedule.refetch(), ranking.isEnabled && ranking.refetch(),
        ...profiles.filter(p => p.isError).map(p => p.refetch())]);
    } finally { setRefreshing(false); }
  }
  return <View style={styles.container}>
    <ScreenHeader title="我的" insetsTop={insets.top} rightElement={
      <TouchableOpacity style={styles.action} onPress={() => setSettings(true)}><Text style={styles.link}>设置与关注</Text></TouchableOpacity>
    } />
    <DayPicker />
    <ScrollView key={date} contentContainerStyle={styles.contentContainer}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={COLORS.accent} />}>
      {favorites.isPending ? <ActivityIndicator /> : favorites.isError ? <ErrorState message="暂时无法读取关注" onRetry={refresh} /> :
        !list.length ? <View style={[styles.group, { padding: 24, gap: 10 }]}>
          <Text style={styles.heading}>今天想看谁？</Text>
          <Text style={styles.value}>点亮星标，在这里看比赛和球员表现。</Text>
          <TouchableOpacity style={styles.action} onPress={() => router.navigate('/players')}><Text style={styles.link}>去数据榜选球员 ›</Text></TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={() => router.navigate('/teams')}><Text style={styles.link}>去选球队 ›</Text></TouchableOpacity>
        </View> : <>
          <View style={styles.bar}>
            <Text style={styles.heading}>关注的比赛 · {groups.length}</Text>
            <TouchableOpacity style={styles.action} onPress={() => router.navigate('/players')}><Text style={styles.link}>＋ 找球员</Text></TouchableOpacity>
          </View>
          {schedule.isPending && <ActivityIndicator />}
          {(schedule.isError || ranking.isError) && <ErrorState message="比赛数据更新失败" onRetry={refresh} />}
          {groups.map(({ game, items }) => <FollowedGame key={game.gameId} game={game} players={items.filter(f => f.kind === 'player')} performers={performers} />)}
          {schedule.data && idle.length > 0 && <View style={styles.card}>
            {idle.map(f => <IdleFavorite key={f.kind + f.id} item={f} />)}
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
    posthog.capture('push_notifications_toggled', { enabled: value });
    setPushBusy(true);
    try {
      if (value) {
        const token = await registerForPushNotifications();
        if (token) {
          const ok = await sendPushTokenToServer(token);
          if (ok) {
            await setPushOptIn(true);
            setPushEnabled(true);
          }
        }
        const stillOn = await getPushOptIn();
        setPushEnabled(stillOn);
      } else {
        await setPushOptIn(false);
        setPushEnabled(false);
      }
    } finally {
      setPushBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <ScreenHeader title="设置与关注" rightElement={<TouchableOpacity onPress={close} style={styles.action}><Text style={styles.link}>完成</Text></TouchableOpacity>} insetsTop={insets.top} />

      <ScrollView contentContainerStyle={styles.contentContainer}>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>我的关注 · 仅保存在本机</Text>
          <View style={styles.card}>
            {favorites?.map(item => (
              <View key={item.kind + item.id} style={styles.row}>
                <TouchableOpacity style={{ flex: 1 }} onPress={() => { close(); router.push(`/${item.kind}/${item.id}`); }}>
                  <Text style={styles.label}>{item.name}</Text>
                  <Text style={styles.pushHint}>{item.kind === 'player' ? '球员' : '球队'}</Text>
                </TouchableOpacity>
                <FavoriteButton {...item} />
              </View>
            ))}
            {!favorites?.length && <View style={styles.row}>
              <Text style={styles.value}>{isError ? '暂时无法读取关注' : '点球员或球队旁的星标，优先查看相关比赛。'}</Text>
            </View>}
          </View>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>GIS 怎么看？</Text>
          <Text style={styles.value}>综合得分、效率、篮板、助攻和防守等表现，扣除失误等影响。获胜加 2 分，按单场排名。</Text>
        </View>
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>应用信息</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.label}>版本</Text>
              <Text style={styles.value}>
                {appVersion}{buildVersion ? ` (${buildVersion})` : ''}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>提醒</Text>
          <View style={styles.card}>
            <View style={styles.rowMultiline}>
              <View style={styles.pushTextCol}>
                <Text style={styles.label}>开启比赛提醒</Text>
                <Text style={styles.pushHint}>
                  末节关键时刻、本场 GIS 表现推送。可随时关闭。
                </Text>
              </View>
              {pushLoading ? (
                <ActivityIndicator color={COLORS.accent} />
              ) : (
                <Switch
                  value={pushEnabled}
                  onValueChange={onTogglePush}
                  disabled={pushBusy}
                  trackColor={{ false: COLORS.divider, true: COLORS.accent + '88' }}
                  thumbColor={pushEnabled ? COLORS.accent : '#888'}
                />
              )}
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>法律声明</Text>
          <View style={styles.card}>
            <TouchableOpacity
              style={styles.row}
              onPress={() => {
                posthog.capture('privacy_policy_tapped');
                handlePressLink('https://swishinsight.com/privacy/');
              }}
            >
              <Text style={styles.label}>隐私政策</Text>
              <Ionicons name="chevron-forward" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <View style={styles.divider} />
          </View>
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>数据来源</Text>
          <View style={styles.card}>
            <View style={styles.row}>
              <Text style={styles.value}>
                本应用为非官方统计展示工具，与 ESPN 或 NBA 无官方关联。
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.footerBlock}>
          <Text style={styles.footerText}>
            Swish - 您的NBA伴侣。所有版权归属其各自所有者。
          </Text>
          <Text style={styles.icpText}>ICP备案号：沪ICP备2026014116号-1A</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  action: { minHeight: 44, justifyContent: 'center' },
  link: { color: COLORS.accent, fontWeight: '600', fontSize: 15 },
  heading: { fontSize: 18, fontWeight: '700', color: COLORS.textMain },
  group: { backgroundColor: COLORS.card, borderRadius: 18, padding: 13, marginBottom: 12 },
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
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: COLORS.muted,
    fontSize: 13,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 12,
    paddingLeft: 8,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  rowMultiline: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  pushTextCol: {
    flex: 1,
  },
  pushHint: {
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 6,
    lineHeight: 16,
  },
  label: {
    color: COLORS.textMain,
    fontSize: 16,
  },
  value: {
    color: COLORS.muted,
    fontSize: 16,
    flex: 1,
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
