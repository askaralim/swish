import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { useRouter } from 'expo-router';
import { type Favorite, useFavorites, useSetFavorite } from '../../src/components/Favorite';
import { useSavedCards } from '../../src/components/SavedCards';
import { useQuery } from '@tanstack/react-query';
import playerNames from '../../src/constants/playerNames.json';
import { TeamPass, PerformancePreview, FollowInvite, type Standing } from '../../src/components/PersonalCards';
import { fetchStandings, fetchTeamOverview, fetchTeams } from '../../src/services/api';
import { PlayerPickerModal, TeamGrid } from '../../src/components/PlayerPickerModal';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Image, Alert, Text, StyleSheet, ScrollView, FlatList, TouchableOpacity,
  Modal, Linking, Switch, ActivityIndicator, Platform, useWindowDimensions, type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Application from 'expo-application';
import Constants from 'expo-constants';
import { COLORS } from '../../src/constants/theme';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { getTeamImage } from '../../src/utils/teamImages';
import { getPushOptIn, setPushOptIn } from '../../src/services/pushPreferences';
import {
  registerForPushNotifications, unregisterPushNotifications, sendPushTokenToServer,
} from '../../src/services/notifications';
import { usePostHog } from 'posthog-react-native';
import { Skeleton } from '../../src/components/Skeleton';
import { ErrorState } from '../../src/components/ErrorState';

const fullNames: Record<string, string> = playerNames;
// React Native Web uses CSS snap alignment instead of the native interval.
const webSnapInset = Platform.OS === 'web' ? { scrollPaddingLeft: '16px' } as ViewStyle : undefined;

type Scorer = {
  id: string; name: string; headshot?: string; gamesPlayed: string;
  avgPoints: string; avgRebounds: string; avgAssists: string;
};

function Section({ title, count, action, onPress }: {
  title: string; count?: number; action?: string; onPress?: () => void;
}) {
  return <View style={styles.sectionHead}>
    <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
    {!!count && <Text style={styles.count}>{count}</Text>}
    {!!action && <TouchableOpacity accessibilityRole="button" onPress={onPress} style={styles.sectionAction}>
      {action.startsWith('添加') && <Ionicons name="add" size={17} color={COLORS.accent} />}
      <Text style={styles.link}>{action}</Text>
    </TouchableOpacity>}
  </View>;
}

function EditActions({ name, first, remove }: { name: string; first?: () => void; remove: () => void }) {
  return <View style={styles.tools}>
    {first && <TouchableOpacity onPress={first} style={styles.icon} accessibilityRole="button" accessibilityLabel={`将${name}移到最前`}>
      <Ionicons name="arrow-up" color={COLORS.textMain} size={20} />
    </TouchableOpacity>}
    <TouchableOpacity onPress={remove} style={styles.icon} accessibilityRole="button" accessibilityLabel={`移除${name}`}>
      <Ionicons name="remove-circle-outline" color="#FF706C" size={23} />
    </TouchableOpacity>
  </View>;
}

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const [width, setWidth] = useState(windowWidth);
  const [settings, setSettings] = useState(false);
  const [editing, setEditing] = useState(false);
  const [choosingTeam, setChoosingTeam] = useState(false);
  const [adding, setAdding] = useState(false);
  const [compare, setCompare] = useState<string | null>(null);
  const [allPlayers, setAllPlayers] = useState(false);
  const [allCards, setAllCards] = useState(false);
  const [notice, setNotice] = useState<{ text: string; undo: () => void } | null>(null);
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const favorites = useFavorites();
  const setFavorite = useSetFavorite();
  const { cards, setSaved } = useSavedCards();
  const saved = cards.data ?? [];
  const teams = favorites.data?.filter(f => f.kind === 'team') ?? [];
  const players = favorites.data?.filter(f => f.kind === 'player') ?? [];
  const hasItems = !!(favorites.data?.length || saved.length);
  const teamWidth = width - (teams.length > 1 ? 60 : 32);
  const cardWidth = width - (saved.length > 1 ? 60 : 32);
  const followed = new Set(teams.map(t => t.id));
  const directory = useQuery<{ teams: { abbreviation: string; nameZhCN?: string }[] }>({
    queryKey: ['teams'], queryFn: fetchTeams, enabled: choosingTeam, staleTime: 86400000,
  });
  const league = useQuery<{ conferences: Record<string, { teams: Standing[] }> }>({
    queryKey: ['standings'], queryFn: fetchStandings, staleTime: 60000, enabled: teams.length > 0,
  });
  const standings = new Map<string, Standing & { conference?: string }>();
  for (const [key, group] of Object.entries(league.data?.conferences ?? {})) {
    const conference = key === 'West' ? '西部' : key === 'East' ? '东部' : undefined;
    for (const t of group.teams ?? []) standings.set(t.abbreviation, { ...t, conference });
  }
  const teamId = teams[0]?.id;
  const suggest = teams.length === 1 && !players.length && !editing;
  const overview = useQuery<{ players: Scorer[] }>({
    queryKey: ['teamOverview', teamId], queryFn: () => fetchTeamOverview(teamId),
    enabled: suggest && !choosingTeam, staleTime: 60000,
  });
  const scorers = suggest ? overview.data?.players?.filter(p => Number(p.gamesPlayed) > 0)
    .sort((a, b) => Number(b.avgPoints) - Number(a.avgPoints)).slice(0, 3) ?? [] : [];

  const showingRoster = suggest && (overview.isLoading || scorers.length > 0);

  async function changeFavorite(item: Favorite, add: boolean) {
    const index = favorites.data?.indexOf(item);
    if (!await setFavorite(item, add)) return;
    setNotice({ text: (add ? '已关注 ' : '已取消关注 ') + item.name, undo: () => setFavorite(item, !add, index) });
  }

  function editActions(item: Favorite, index: number) {
    return <EditActions name={item.name} first={index ? () => setFavorite(item, 'first') : undefined}
      remove={() => changeFavorite(item, false)} />;
  }

  const teamSection = teams.length ? <>
    <Section title="我的球队" count={teams.length} action={editing ? undefined : '添加球队'} onPress={() => setChoosingTeam(true)} />
    {editing ? teams.map((t, i) => <View style={styles.line} key={t.id}>
      <Image source={getTeamImage(t.id)} style={styles.portrait} resizeMode="contain" />
      <Text style={[styles.label, styles.flex]} numberOfLines={1}>{t.name}</Text>
      {editActions(t, i)}
    </View>) : <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}
      style={webSnapInset} pagingEnabled={Platform.OS === 'web'} decelerationRate="fast" snapToInterval={teamWidth + 12}>
      {teams.map(t => <TeamPass key={t.id} team={t} standing={standings.get(t.id)}
        conference={standings.get(t.id)?.conference} width={teamWidth} open={() => router.push(`/team/${t.id}`)} />)}
    </ScrollView>}
  </> : null;

  const playerSection = players.length ? <>
    <Section title="我的球员" count={players.length} action={editing ? undefined : '添加球员'} onPress={() => setAdding(true)} />
    {(editing || allPlayers ? players : players.slice(0, 4)).map((p, i) => {
      const name = fullNames[p.id] || p.name;
      const team = p.teamAbbreviation;
      return <View style={styles.line} key={p.id}>
        <TouchableOpacity disabled={editing} style={styles.player} onPress={() => router.push(`/player/${p.id}`)}>
          <PlayerPortrait id={p.id} style={styles.portrait} />
          <View style={styles.flex}>
            <Text style={styles.label} numberOfLines={2}>{name}</Text>
            {!!team && <View style={styles.affiliation}>
              <Image source={getTeamImage(team)} style={styles.smallLogo} resizeMode="contain" />
              <Text style={styles.caption}>{standings.get(team)?.nameZhCN ?? team}</Text>
            </View>}
          </View>
        </TouchableOpacity>
        {editing ? editActions(p, i) : <TouchableOpacity accessibilityLabel={`对比${name}`} accessibilityRole="button"
          style={styles.action} onPress={() => setCompare(p.id)}>
          <View style={styles.compare}><Ionicons name="git-compare-outline" size={15} color={COLORS.textMain} />
            <Text style={styles.chipText}>对比</Text></View>
        </TouchableOpacity>}
      </View>;
    })}
    {!editing && players.length > 4 && <TouchableOpacity style={styles.action} onPress={() => setAllPlayers(!allPlayers)}>
      <Text style={styles.link}>{allPlayers ? '收起' : `查看全部 ${players.length} 位球员`}</Text>
    </TouchableOpacity>}
  </> : showingRoster ? <>
    <Section title={teams[0].name + '球员'} action="添加球员" onPress={() => setAdding(true)} />
    {overview.isLoading && [0, 1, 2].map(i => <View key={i} style={styles.line}>
      <Skeleton width={48} height={48} borderRadius={24} />
      <View style={styles.flex}><Skeleton width="46%" height={15} /><Skeleton width="68%" height={12} /></View>
    </View>)}
    {scorers.map(p => {
      const name = fullNames[p.id] || p.name;
      return <View key={p.id} style={styles.line}>
        <TouchableOpacity style={styles.player} onPress={() => router.push(`/player/${p.id}`)}>
          <PlayerPortrait id={p.id} uri={p.headshot} style={styles.portrait} />
          <View style={styles.flex}>
            <Text style={styles.label} numberOfLines={2}>{name}</Text>
            <Text style={[styles.caption, width < 370 && { fontSize: 12 }]}>
              {width < 370 ? `场均 ${p.avgPoints}分 ${p.avgRebounds}板 ${p.avgAssists}助` :
                `场均 ${p.avgPoints} 分 · ${p.avgRebounds} 板 · ${p.avgAssists} 助`}
            </Text>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.action} accessibilityLabel={'关注' + name} accessibilityRole="button"
          onPress={() => changeFavorite({ kind: 'player', id: String(p.id), name, teamAbbreviation: teamId }, true)}>
          <View style={styles.follow}><Ionicons name="add" color={COLORS.textMain} size={16} /><Text style={styles.chipText}>关注</Text></View>
        </TouchableOpacity>
      </View>;
    })}
  </> : null;

  return <View style={styles.container} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
    <ScreenHeader title="我的" insetsTop={insets.top} rightElement={<View style={styles.tools}>
      {(hasItems || editing) && <TouchableOpacity style={styles.action} onPress={() => setEditing(!editing)}>
        <Text style={styles.link}>{editing ? '完成' : '编辑'}</Text>
      </TouchableOpacity>}
      <TouchableOpacity accessibilityLabel="设置" style={styles.icon} onPress={() => setSettings(true)}>
        <Ionicons name="settings-outline" size={22} color={COLORS.textMain} />
      </TouchableOpacity>
    </View>} />
    <ScrollView contentContainerStyle={styles.library}>
      {favorites.isPending ? <ActivityIndicator /> : favorites.isError ?
        <ErrorState message="未能读取关注" onRetry={() => favorites.refetch()} /> : <>
        {teamSection}
        {playerSection}
      </>}
      {cards.isError && <ErrorState message="未能读取收藏" onRetry={() => cards.refetch()} />}
      {!!saved.length && <>
        <Section title="收藏的表现卡" count={saved.length}
          action={editing || saved.length < 2 ? undefined : allCards ? '收起' : '查看全部'} onPress={() => setAllCards(!allCards)} />
        {editing || (allCards && saved.length > 1) ? saved.map((card, index) => {
          const { player: p, gameId } = card;
          return <View style={styles.line} key={gameId + '-' + p.athleteId}>
            <TouchableOpacity disabled={editing} style={styles.player} onPress={() => router.push(`/game/${gameId}/player/${p.athleteId}`)}>
              <PlayerPortrait id={p.athleteId} uri={p.headshot} style={styles.portrait} />
              <View style={styles.flex}>
                <Text style={styles.label}>{p.name}</Text>
                <Text style={styles.caption}>{p.stats.points} 分　{p.stats.rebounds} 板　{p.stats.assists} 助</Text>
                <Text style={styles.caption}>{card.status.split(' · ')[0]}　{p.gameScore}</Text>
              </View>
              {!editing && <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />}
            </TouchableOpacity>
            {editing && <EditActions name={p.name + '的收藏'} remove={async () => {
              if (await setSaved(card, false)) setNotice({ text: '已移除收藏', undo: () => setSaved(card, true, index) });
            }} />}
          </View>;
        }) : <FlatList horizontal data={saved} initialNumToRender={2} windowSize={3}
          showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}
          style={webSnapInset} pagingEnabled={Platform.OS === 'web'} decelerationRate="fast" snapToInterval={cardWidth + 12}
          keyExtractor={card => card.gameId + '-' + card.player.athleteId}
          renderItem={({ item: card }) => <PerformancePreview card={card} width={cardWidth}
            open={() => router.push(`/game/${card.gameId}/player/${card.player.athleteId}`)} />} />}
      </>}
      {!editing && favorites.isSuccess && <>
        {!teams.length && <FollowInvite open={() => setChoosingTeam(true)} />}
        {!players.length && !showingRoster && <FollowInvite players open={() => setAdding(true)} />}
      </>}
      {!hasItems && editing && <Text style={styles.empty}>暂无关注和收藏</Text>}
    </ScrollView>
    {notice && <View style={styles.toast}>
      <Text style={[styles.flex, styles.label]} numberOfLines={1} accessibilityLiveRegion="polite">{notice.text}</Text>
      <TouchableOpacity style={styles.action} onPress={() => { notice.undo(); setNotice(null); }}>
        <Text style={styles.link}>撤销</Text>
      </TouchableOpacity>
    </View>}
    <Modal visible={choosingTeam} animationType="slide" onRequestClose={() => setChoosingTeam(false)}>
      <View style={[styles.container, { paddingTop: insets.top + 8 }]}>
        <View style={styles.top}>
          <View style={styles.affiliation}>
            <Text style={styles.title}>关注球队</Text>
            {!!teams.length && <Text style={styles.count}>{teams.length}</Text>}
          </View>
          <TouchableOpacity style={styles.action} onPress={() => setChoosingTeam(false)}><Text style={styles.link}>完成</Text></TouchableOpacity>
        </View>
        <ScrollView contentContainerStyle={[styles.contentContainer, { paddingBottom: insets.bottom + 24 }]}>
          {directory.isPaused && !directory.data ? <Text style={styles.empty}>联网后可加载球队</Text> :
            directory.isPending ? <ActivityIndicator /> : directory.isError ?
            <ErrorState message="球队加载失败" onRetry={() => directory.refetch()} /> :
            <TeamGrid managing teams={directory.data.teams} followed={followed} onSelect={t =>
              setFavorite({ kind: 'team', id: t.abbreviation, name: t.nameZhCN || t.abbreviation }, !followed.has(t.abbreviation))} />}
        </ScrollView>
      </View>
    </Modal>
    <PlayerPickerModal visible={!!compare || adding} adding={adding} title={adding ? '添加球员' : undefined} selectedPlayer1Id={compare} selectedPlayer2Id={null}
      onClose={() => { setCompare(null); setAdding(false); }} onSelectPlayer={(id, name, teamAbbreviation) => {
        if (adding) changeFavorite({ kind: 'player', id, name, teamAbbreviation }, true);
        setAdding(false);
        if (compare) router.push(`/playerComparison/${compare}/${id}`);
        setCompare(null);
      }} />
    <Modal visible={settings} animationType="slide" onRequestClose={() => setSettings(false)}>
      {settings && <Settings close={() => setSettings(false)} />}
    </Modal>
  </View>;
}

function Settings({ close }: { close: () => void }) {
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
  return (
    <View style={[styles.container, { backgroundColor: COLORS.bg }]}>
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <Text style={styles.title}>设置</Text>
        <TouchableOpacity onPress={close} style={styles.icon} accessibilityLabel="完成">
          <Ionicons name="close" size={22} color="white" />
        </TouchableOpacity>
      </View>
      <ScrollView contentContainerStyle={styles.contentContainer}>
        <Text style={styles.sectionTitle}>通知</Text>
        <View style={[styles.card,styles.row]}>
          <Ionicons name="notifications-outline" size={22} color="#FFBE66" />
          <View style={{ flex: 1, gap: 5 }}>
            <Text style={styles.label}>比赛提醒</Text>
            <Text style={styles.caption}>推送服务暂停中</Text>
          </View>
          {Platform.OS === 'web' ? <Text style={styles.caption}>仅手机端</Text> : pushLoading || pushBusy ? <ActivityIndicator /> :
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
  tools: { flexDirection: 'row', alignItems: 'center', gap: 8, marginRight: -10 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18 },
  title: { color: COLORS.textMain, fontSize: 22, fontWeight: '700' },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  action: { minHeight: 44, minWidth: 44, justifyContent: 'center', alignItems:'center' },
  link: { color: COLORS.accent, fontWeight: '600', fontSize: 14 },
  library: { paddingTop: 4, paddingBottom: 74 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', minHeight: 48, marginHorizontal: 16, marginTop: 12, gap: 8 },
  heading: { fontSize: 19, fontWeight: '700', color: COLORS.textMain },
  count: { fontSize: 15, fontWeight: '600', color: COLORS.muted },
  sectionAction: { marginLeft: 'auto', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 2 },
  strip: { paddingHorizontal: 16, gap: 12 },
  line: { marginHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 68, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  player: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 11, gap: 12 },
  flex: { flex: 1, minWidth: 0, gap: 4 },
  affiliation: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  smallLogo: { width: 18, height: 18 },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, minHeight: 32, borderRadius: 18, borderColor: '#3C3D43', borderWidth: 1 },
  follow: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 12, minHeight: 32, borderRadius: 18, backgroundColor: '#252830' },
  chipText: { fontSize: 13, color: COLORS.textMain, fontWeight: '600' },
  portrait: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.cardElevated },
  toast: { position: 'absolute', bottom: 10, left: 16, right: 16, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, backgroundColor: '#26272E', borderRadius: 14, minHeight: 54 },
  empty: { color: COLORS.muted, textAlign: 'center', marginTop: 48 },
  caption: { color: COLORS.muted, fontSize: 13 },
  hint: { color: COLORS.muted, fontSize: 14, marginHorizontal: 16, marginBottom: 16, lineHeight: 22 },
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
    fontSize: 16, fontWeight: '600',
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
