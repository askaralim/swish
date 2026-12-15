import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { usePostHog } from 'posthog-react-native';
import { useCallback, useEffect, useState } from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DetailScreenHeader } from '@/src/components/DetailScreenHeader';
import { ErrorState } from '@/src/components/ErrorState';
import { PlayerPickerModal } from '@/src/components/PlayerPickerModal';
import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import { Skeleton } from '@/src/components/Skeleton';
import { COLORS } from '@/src/constants/theme';
import { fetchPlayerCurrentStats, fetchPlayerDetails, RateLimitError } from '@/src/services/api';
import { goBackOrReplace } from '@/src/utils/navigation';
import { getTeamImage } from '@/src/utils/teamImages';

type Player = {
  name: string;
  jersey?: string;
  photo?: string;
  team?: { abbreviation: string; nameZhCN?: string };
};
type Stats = Record<string, string | number | undefined>;
type Metric = {
  key: string;
  label: string;
  shots?: string;
  lower?: boolean;
  neutral?: boolean;
};

const core: Metric[] = [
  { key: 'avgPoints', label: '得分' },
  { key: 'avgRebounds', label: '篮板' },
  { key: 'avgAssists', label: '助攻' },
];
const shooting: Metric[] = [
  { key: 'fieldGoalPct', label: '投篮', shots: 'avgFieldGoalsMade-avgFieldGoalsAttempted' },
  { key: 'threePointFieldGoalPct', label: '三分', shots: 'avgThreePointFieldGoalsMade-avgThreePointFieldGoalsAttempted' },
  { key: 'freeThrowPct', label: '罚球', shots: 'avgFreeThrowsMade-avgFreeThrowsAttempted' },
];
const other: Metric[] = [
  { key: 'avgSteals', label: '抢断' },
  { key: 'avgBlocks', label: '盖帽' },
  { key: 'avgOffensiveRebounds', label: '前场篮板' },
  { key: 'avgDefensiveRebounds', label: '后场篮板' },
  { key: 'avgTurnovers', label: '失误', lower: true },
  { key: 'avgFouls', label: '犯规', lower: true },
];
const usage: Metric[] = [
  { key: 'gamesPlayed', label: '出场次数', neutral: true },
  { key: 'gamesStarted', label: '首发次数', neutral: true },
  { key: 'avgMinutes', label: '场均分钟', neutral: true },
];

function useComparedPlayer(id: string) {
  const info = useQuery<Player>({
    queryKey: ['playerDetails', id],
    queryFn: () => fetchPlayerDetails(id),
    enabled: !!id,
    staleTime: 300000,
  });
  const season = useQuery<{ season: string; stats: Stats }>({
    queryKey: ['playerCurrentStats', id],
    queryFn: () => fetchPlayerCurrentStats(id),
    enabled: !!id,
    staleTime: 300000,
    retry: (attempt, error) => !(error instanceof RateLimitError) && !error.message.includes('404') && attempt < 1,
  });
  return { id, info, season };
}

function Identity({ player, choose }: { player: ReturnType<typeof useComparedPlayer>; choose: () => void }) {
  const details = player.info.data;
  const team = details?.team;
  const teamLogo = getTeamImage(team?.abbreviation);
  const caption = [team?.nameZhCN || team?.abbreviation, details?.jersey].filter(Boolean).join('  ·  ');
  return (
    <TouchableOpacity accessibilityRole="button" accessibilityLabel={details ? '更换 ' + details.name : '选择球员'}
      onPress={choose} style={s.identity} activeOpacity={0.7}>
      {player.info.isLoading ? <>
        <Skeleton width={72} height={72} borderRadius={36} marginBottom={8} />
        <Skeleton width={100} height={18} />
      </> : details ? <>
        <View>
          <PlayerPortrait id={player.id} uri={details.photo} style={s.portrait} />
          {!!teamLogo && <Image source={teamLogo} resizeMode="contain" style={s.teamLogo} />}
        </View>
        <View style={s.nameRow}>
          <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.74}>{details.name}</Text>
          <Ionicons name="chevron-down" size={13} color={COLORS.accent} />
        </View>
        <Text style={s.caption} numberOfLines={1}>{caption}</Text>
      </> : <>
        <Ionicons name="add-circle-outline" color={COLORS.accent} size={34} />
        <Text style={s.select}>选择球员</Text>
      </>}
    </TouchableOpacity>
  );
}

function measurement(stats: Stats, metric: Metric) {
  const raw = String(stats[metric.key] ?? '').trim().replace(/%$/, '');
  const volume = metric.shots && String(stats[metric.shots] ?? '').match(/^(\d+(?:\.\d+)?)-(\d+(?:\.\d+)?)$/);
  const absent = !raw || !Number.isFinite(Number(raw)) || (volume && Number(volume[2]) === 0);
  return {
    value: absent ? null : Number(raw),
    text: absent ? '—' : raw + (metric.shots ? '%' : ''),
    detail: volume ? volume[1] + ' / ' + volume[2] : '—',
  };
}

function ComparisonRows({ title, metrics, left, right, primary }: {
  title: string; metrics: Metric[]; left: Stats; right: Stats; primary?: boolean;
}) {
  return (
    <View style={s.section}>
      <View style={s.sectionTitle}>
        <View style={s.rule} /><Text style={s.eyebrow}>{title}</Text><View style={s.rule} />
      </View>
      {metrics.map(metric => {
        const a = measurement(left, metric);
        const b = measurement(right, metric);
        const diff = a.value === null || b.value === null || metric.neutral ? 0
          : Number((a.value - b.value).toFixed(1)) * (metric.lower ? -1 : 1);
        return (
          <View key={metric.key} style={[s.row, primary && s.coreRow]} accessible
            accessibilityLabel={metric.label + '，左侧 ' + a.text + '，右侧 ' + b.text}>
            <View style={s.side}>
              <Text style={[s.value, primary && s.mainValue, diff > 0 && s.winner]}>{a.text}</Text>
              {metric.shots && <Text style={s.volume}>{a.detail}</Text>}
            </View>
            <View style={s.middle}>
              <Text style={s.label}>{metric.label}</Text>
              {primary && diff !== 0 && <View style={s.gap}>
                {diff > 0 && <Ionicons name="caret-back" size={11} color={COLORS.accent} />}
                <Text style={s.delta}>{Math.abs(diff).toFixed(1)}</Text>
                {diff < 0 && <Ionicons name="caret-forward" size={11} color={COLORS.accent} />}
              </View>}
            </View>
            <View style={s.side}>
              <Text style={[s.value, primary && s.mainValue, diff < 0 && s.winner]}>{b.text}</Text>
              {metric.shots && <Text style={s.volume}>{b.detail}</Text>}
            </View>
          </View>
        );
      })}
    </View>
  );
}

export default function PlayerComparisonScreen() {
  const { id1, id2 } = useLocalSearchParams<{ id1: string; id2: string }>();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const posthog = usePostHog();
  const [slot, setSlot] = useState<1 | 2 | null>(null);
  const left = useComparedPlayer(id1);
  const right = useComparedPlayer(id2 === id1 ? '' : id2);
  const queries = [left.info, left.season, right.info, right.season];
  const failed = queries.filter(query => query.isError && !query.data && !query.error.message.includes('404'));
  const a = left.season.data;
  const b = right.season.data;
  const valid = left.info.data && right.info.data && a?.stats && b?.stats && a.season && a.season !== 'Current' && a.season === b.season;

  useEffect(() => {
    posthog.capture('player_comparison_viewed', { player1_id: id1, player2_id: id2 });
  }, [posthog, id1, id2]);
  useFocusEffect(useCallback(() => () => setSlot(null), []));

  return (
    <View style={s.screen}>
      <Stack.Screen options={{ headerShown: false }} />
      <DetailScreenHeader paddingTop={insets.top} onBack={() => goBackOrReplace(router, '/players')}
        center={<Text style={s.title}>球员对比</Text>} />
      <View style={s.pair}>
        <Identity player={left} choose={() => setSlot(1)} />
        <Identity player={right} choose={() => setSlot(2)} />
        <Text style={s.versus} pointerEvents="none">VS</Text>
      </View>
      <ScrollView key={id1 + '/' + id2} contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}>
        {failed.length > 0 ? (
          <ErrorState message="赛季数据加载失败" onRetry={() => failed.forEach(query => query.refetch())} />
        ) : queries.some(query => query.isLoading) ? (
          <View style={s.loading}>{core.map(item => <Skeleton key={item.key} height={42} />)}</View>
        ) : valid ? (
          <>
            <ComparisonRows title={a.season + ' 赛季场均'} metrics={core} left={a.stats} right={b.stats} primary />
            <ComparisonRows title="命中率  ·  场均命中 / 出手" metrics={shooting} left={a.stats} right={b.stats} />
            <ComparisonRows title="其他场均" metrics={other} left={a.stats} right={b.stats} />
            <ComparisonRows title="出场" metrics={usage} left={a.stats} right={b.stats} />
          </>
        ) : (
          <Text style={s.empty}>{!right.id ? '请选择另一名球员' : '暂无同赛季数据，请更换球员'}</Text>
        )}
      </ScrollView>
      {slot && <PlayerPickerModal visible selectedPlayer1Id={left.id} selectedPlayer2Id={right.id}
        onClose={() => setSlot(null)} onSelectPlayer={id => {
          if (id === left.id || id === right.id) return;
          posthog.capture('player_selected_for_comparison', { player_id: id, slot });
          setSlot(null);
          router.setParams(slot === 1 ? { id1: id } : { id2: id });
        }} />}
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  title: { color: COLORS.textMain, fontSize: 18, fontWeight: '700' },
  pair: { flexDirection: 'row', backgroundColor: COLORS.header, paddingTop: 8, paddingBottom: 16 },
  identity: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 125, paddingHorizontal: 8 },
  portrait: { width: 76, height: 76, borderRadius: 38, backgroundColor: COLORS.divider },
  teamLogo: { position: 'absolute', width: 30, height: 30, bottom: -1, right: -5, borderRadius: 15, backgroundColor: COLORS.header, borderWidth: 2, borderColor: COLORS.header },
  versus: { position: 'absolute', top: 34, alignSelf: 'center', width: '100%', textAlign: 'center', fontSize: 19, fontWeight: '900', fontStyle: 'italic', color: COLORS.textSecondary },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  name: { flexShrink: 1, fontWeight: '700', color: COLORS.textMain, fontSize: 17, letterSpacing: -0.3 },
  caption: { fontSize: 13, fontWeight: '500', color: COLORS.muted },
  select: { fontSize: 15, fontWeight: '600', color: COLORS.accent },
  section: { marginTop: 18 },
  sectionTitle: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 20, marginBottom: 6 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: COLORS.divider, flex: 1 },
  eyebrow: { fontSize: 13, fontWeight: '600', color: COLORS.muted },
  row: { flexDirection: 'row', minHeight: 38, alignItems: 'center', paddingVertical: 6 },
  coreRow: { minHeight: 52 },
  side: { flex: 1, alignItems: 'center', gap: 2 },
  middle: { position: 'absolute', width: '100%', alignItems: 'center', gap: 2 },
  label: { fontSize: 14, color: COLORS.muted, fontWeight: '500' },
  value: { fontSize: 19, fontWeight: '600', fontVariant: ['tabular-nums'], color: COLORS.textMain },
  mainValue: { fontSize: 27, fontWeight: '800', letterSpacing: -0.65 },
  winner: { color: COLORS.accent, fontWeight: '800' },
  gap: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  delta: { fontSize: 12, fontWeight: '700', color: COLORS.accent, fontVariant: ['tabular-nums'] },
  volume: { fontSize: 12, fontVariant: ['tabular-nums'], color: COLORS.muted },
  loading: { padding: 24, gap: 10 },
  empty: { margin: 24, color: COLORS.muted, fontSize: 15, textAlign: 'center' },
});
