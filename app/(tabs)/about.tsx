import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { useRouter } from 'expo-router';
import { FavoriteButton, useFavorites, useSetFavorite } from '../../src/components/Favorite';
import { useSavedCards } from '../../src/components/SavedCards';
import { useQuery } from '@tanstack/react-query';
import { fetchTeams } from '../../src/services/api';
import { PlayerPickerModal, TeamGrid } from '../../src/components/PlayerPickerModal';
import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Image, Alert, Text, StyleSheet, ScrollView, TouchableOpacity,
  Modal, Linking, Switch, ActivityIndicator, Platform,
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
import { ErrorState } from '../../src/components/ErrorState';

export default function AboutScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [settings, setSettings] = useState(false);
  const [editing, setEditing] = useState(false);
  const [choosingTeam, setChoosingTeam] = useState(false);
  const [adding, setAdding] = useState(false);
  const [compare, setCompare] = useState<string | null>(null);
  const favorites = useFavorites();
  const setFavorite = useSetFavorite();
  const [added, setAdded] = useState<string | null>(null);
  useEffect(() => {
    if (!added) return;
    const timer = setTimeout(() => setAdded(null), 6000);
    return () => clearTimeout(timer);
  }, [added]);
  const { cards, toggle } = useSavedCards();
  const teams = favorites.data?.filter(f => f.kind === 'team') ?? [];
  const players = favorites.data?.filter(f => f.kind === 'player') ?? [];
  const recent = players.find(p => p.id === added);
  const hasItems = !!(favorites.data?.length || cards.data?.length);
  const firstVisit = !hasItems && favorites.isSuccess && cards.isSuccess && !editing;
  const showTeams = firstVisit || choosingTeam;
  const directory = useQuery<{ teams: { abbreviation: string; nameZhCN?: string }[] }>({
    queryKey: ['teams'], queryFn: fetchTeams, enabled: showTeams, staleTime: 86400000,
  });
  const followed = new Set(teams.map(team => team.id));
  return <View style={styles.container}>
    <ScreenHeader title="我的" insetsTop={insets.top} rightElement={<View style={styles.tools}>
      {!choosingTeam && (hasItems || editing) && <TouchableOpacity style={styles.action} onPress={() => setEditing(!editing)}>
        <Text style={styles.link}>{editing ? '完成' : '编辑'}</Text>
      </TouchableOpacity>}
      <TouchableOpacity accessibilityLabel="设置" style={styles.icon} onPress={() => setSettings(true)}>
        <Ionicons name="settings-outline" size={22} color={COLORS.textMain} />
      </TouchableOpacity>
    </View>} />
    <ScrollView contentContainerStyle={styles.contentContainer}>
      {favorites.isPending ? <ActivityIndicator /> : favorites.isError ?
        <ErrorState message="未能读取关注" onRetry={() => favorites.refetch()} /> : <>
        <View style={styles.sectionHead}>
          <Text style={styles.heading}>{firstVisit ? '关注球队' : '我的球队'}</Text>
          {firstVisit && !choosingTeam ? <TouchableOpacity style={styles.action} onPress={() => setAdding(true)}>
            <Text style={styles.link}>添加球员</Text>
          </TouchableOpacity> : !editing && <TouchableOpacity style={styles.action} onPress={() => setChoosingTeam(!choosingTeam)}>
            <Text style={styles.link}>{choosingTeam ? '完成' : '添加球队'}</Text>
          </TouchableOpacity>}
        </View>
        {showTeams ? directory.isPending ? <ActivityIndicator /> : directory.isError ?
          <ErrorState message="球队加载失败" onRetry={() => directory.refetch()} /> :
          <TeamGrid teams={directory.data.teams} followed={followed} onSelect={team => {
            setFavorite({ kind: 'team', id: team.abbreviation, name: team.nameZhCN || team.abbreviation }, !followed.has(team.abbreviation));
            if (firstVisit) setChoosingTeam(true);
          }} /> : !!teams.length && <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.teams}>
          {teams.map(team => <View key={team.id} style={styles.tile}>
            <TouchableOpacity disabled={editing} style={styles.tile} onPress={() => router.push(`/team/${team.id}`)}>
              <View style={styles.crest}><Image source={getTeamImage(team.id)} style={styles.logo} /></View>
              <Text style={styles.teamName} numberOfLines={1}>{team.name}</Text>
            </TouchableOpacity>
            {editing && <View style={styles.remove}><FavoriteButton {...team} /></View>}
          </View>)}
        </ScrollView>}
        {!firstVisit && <>
          <View style={styles.sectionHead}>
            <Text style={styles.heading}>我的球员</Text>
            {!editing && <TouchableOpacity style={styles.action} onPress={() => setAdding(true)}>
              <Text style={styles.link}>添加球员</Text>
            </TouchableOpacity>}
          </View>
          {players.map(p => <View style={styles.line} key={p.id}>
            <TouchableOpacity disabled={editing} style={styles.player} onPress={() => router.push(`/player/${p.id}`)}>
              <PlayerPortrait id={p.id} style={styles.portrait} />
              <Text style={[styles.label, styles.flex]} numberOfLines={2}>{p.name}</Text>
              {!!p.teamAbbreviation && <Image style={styles.smallLogo} source={getTeamImage(p.teamAbbreviation)} />}
            </TouchableOpacity>
            {editing ? <FavoriteButton {...p} /> :
              <TouchableOpacity accessibilityLabel={`对比${p.name}`} style={styles.compare} onPress={() => setCompare(p.id)}>
                <Ionicons name="git-compare-outline" size={15} color={COLORS.accent} /><Text style={styles.link}>对比</Text>
              </TouchableOpacity>}
          </View>)}
          {!editing && recent && <TouchableOpacity accessibilityLabel={`撤销关注${recent.name}`} style={styles.undo} onPress={() => {
            setFavorite(recent, false);
            setAdded(null);
          }}>
            <Ionicons name="arrow-undo-outline" size={16} color={COLORS.accent} /><Text style={styles.link}>撤销</Text>
          </TouchableOpacity>}
        </>}
      </>}
      {cards.isError && <ErrorState message="未能读取收藏" onRetry={() => cards.refetch()} />}
      {!!cards.data?.length && <Text style={styles.heading}>收藏的表现卡</Text>}
      {cards.data?.map(card => {
        const { player: p, gameId } = card;
        return <View style={styles.line} key={gameId + '-' + p.athleteId}>
          <TouchableOpacity style={styles.player} onPress={() => router.push(`/game/${gameId}/player/${p.athleteId}`)}>
            <PlayerPortrait id={p.athleteId} uri={p.headshot} style={styles.portrait} />
            <View style={styles.flex}>
              <Text style={styles.label}>{p.name}</Text>
              <Text style={styles.caption}>{p.stats.points} 分　{p.stats.rebounds} 板　{p.stats.assists} 助</Text>
              <Text style={styles.caption}>{card.status.split(' · ')[0]}　{p.gameScore}</Text>
            </View>
          </TouchableOpacity>
          {editing ? <TouchableOpacity accessibilityLabel="移除收藏" style={styles.icon} onPress={() => toggle(card)}>
            <Ionicons name="remove-circle-outline" size={22} color={COLORS.loss} />
          </TouchableOpacity> : <Ionicons name="chevron-forward" size={16} color={COLORS.muted} />}
        </View>;
      })}
    </ScrollView>
    <PlayerPickerModal visible={!!compare || adding} adding={adding} title={adding ? '添加球员' : undefined} selectedPlayer1Id={compare} selectedPlayer2Id={null}
      onClose={() => { setCompare(null); setAdding(false); }} onSelectPlayer={(id, name, teamAbbreviation) => {
        if (adding) {
          setFavorite({ kind: 'player', id, name, teamAbbreviation }, true);
          setAdded(id);
        }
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
  heading: { fontSize: 19, fontWeight: '700', color: COLORS.textMain, marginTop: 12, marginBottom: 14 },
  teams: { gap: 14, paddingBottom: 14, paddingTop: 6 },
  tile: { width: 75, alignItems: 'center', gap: 10 },
  crest: { width: 70, height: 70, borderRadius: 35, backgroundColor: COLORS.card, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  logo: { width: 52, height: 52 },
  smallLogo: { width: 22, height: 22 },
  teamName: { color: COLORS.textMain, fontSize: 14, fontWeight: '600' },
  remove: { position: 'absolute', right: -6, top: -9, backgroundColor: COLORS.bg, borderRadius: 22 },
  line: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  player: { flexDirection: 'row', alignItems: 'center', flex: 1, paddingVertical: 14, gap: 12 },
  flex: { flex: 1, gap: 4 },
  compare: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 46, paddingLeft: 18 },
  undo: { flexDirection: 'row', alignSelf: 'flex-end', alignItems: 'center', gap: 6, minHeight: 44 },
  portrait: { width: 48, height: 48, borderRadius: 24, backgroundColor: COLORS.cardElevated },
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
