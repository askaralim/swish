import { PlayerPortrait } from '@/src/components/PlayerPortrait';
import React from 'react';
import { View, Text, StyleSheet, Image } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '@/src/constants/theme';
import { getQrDownloadUrl } from '@/src/constants/appLinks';
import { getTeamImage } from '@/src/utils/teamImages';
import QRCode from 'react-native-qrcode-svg';

export type PlayerPerformanceCardStats = {
  minutes: string;
  points: string | number;
  rebounds: string | number;
  assists: string | number;
  steals?: string | number;
  blocks?: string | number;
  plusMinus: string;
  fieldGoals?: string;
  threePointers?: string;
  freeThrows?: string;
  offensiveRebounds?: string | number;
  defensiveRebounds?: string | number;
  turnovers?: string;
  fouls?: string;
};

export type PlayerPerformanceCardData = {
  athleteId: string;
  name: string;
  headshot: string;
  position: string;
  teamAbbreviation: string;
  teamNameZhCN: string;
  gameScore: string;
  gis: number | null;
  stats: PlayerPerformanceCardStats;
};

export type PlayerPerformanceCardProps = {
  cardWidth: number;
  player: PlayerPerformanceCardData;
  gameStatusLabel: string;
  onPortraitReady?: (success: boolean) => void;
};

function Shooting({ title, line }: { title: string; line?: string }) {
  const [made, attempts] = (line ?? '').split('-').map(Number);
  const ratio = attempts > 0 && made >= 0 && made <= attempts ? made / attempts : null;
  return <View style={s.shooting}>
    <Text style={s.small}>{title}</Text>
    <Text style={s.split}>{line?.replace('-', ' / ') ?? '—'}</Text>
    <View style={s.track}>
      {ratio != null && <View style={[s.fill, { width: `${100 * ratio}%` }]} />}
    </View>
    <Text style={s.percent}>{ratio == null ? '—' : (ratio * 100).toFixed(1) + '%'}</Text>
  </View>;
}

export function PlayerPerformanceCard({ cardWidth, player, gameStatusLabel, onPortraitReady }: PlayerPerformanceCardProps) {
  const { stats, gis } = player;
  const premium = gis != null && gis >= 50;
  const signed = Number(stats.plusMinus);
  const paint = signed > 0 ? COLORS.win : signed < 0 ? COLORS.loss : COLORS.textMain;
  const plusMinus = signed > 0 ? '+' + signed : stats.plusMinus;
  const smallCard = cardWidth < 330;
  return <View style={[s.card, { width: cardWidth }]}>
    <LinearGradient colors={premium ? ['#35291B', '#18181A'] : ['#14293D', '#16171B']}
      start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.85 }} style={s.hero}>
      <View style={s.head}>
        <View style={s.identity}>
          <View style={s.badge}>
            <Image source={getTeamImage(player.teamAbbreviation)} style={s.logo} />
            <Text style={s.team}>{[player.teamNameZhCN, player.position].filter(Boolean).join(' · ')}</Text>
          </View>
          <Text adjustsFontSizeToFit numberOfLines={2} style={s.name}>{player.name}</Text>
        </View>
        <PlayerPortrait id={player.athleteId} uri={player.headshot} style={s.photo} onReady={onPortraitReady} />
      </View>
      <View style={s.result}>
        <View style={s.identity}>
          <Text style={s.score}>{player.gameScore}</Text>
          <Text style={s.small}>{gameStatusLabel}</Text>
        </View>
        {gis != null && <View style={s.rating}>
          {premium && <Ionicons name="trophy" size={15} color="#FFD083" />}
          <Text style={[s.index, premium && s.gold]}>GIS</Text>
          <Text style={[s.ratingValue, premium && s.gold]}>{Number(gis).toFixed(1)}</Text>
        </View>}
      </View>
    </LinearGradient>
    <View style={s.body}>
      <View style={s.primary}>
        {[stats.minutes, stats.points, stats.rebounds, stats.assists, plusMinus].map((value, i) =>
          <View style={s.item} key={i}>
            <Text numberOfLines={1} adjustsFontSizeToFit
              style={[s.number, smallCard && s.compactNumber, i === 4 && { color: paint }]}>{value ?? '—'}</Text>
            <Text style={s.small}>{['时间','得分','篮板','助攻','+/-'][i]}</Text>
          </View>)}
      </View>
      <View style={s.secondary}>
        {[stats.steals, stats.blocks, stats.offensiveRebounds, stats.defensiveRebounds, stats.turnovers, stats.fouls].map((value,i) =>
          <View style={s.item} key={i}>
            <Text style={s.value}>{value ?? '—'}</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.small, s.statLabel, smallCard && s.compactLabel]}>
              {['抢断','盖帽','前场篮板','后场篮板','失误','犯规'][i]}
            </Text>
          </View>)}
      </View>
      <Shooting title="投篮" line={stats.fieldGoals} />
      <Shooting title="三分" line={stats.threePointers} />
      <Shooting title="罚球" line={stats.freeThrows} />
      <View style={s.footer}>
        <View style={s.brandBlock}>
          <Image source={require('../../assets/brand/swish.png')} style={s.brandLogo} />
          <Text style={s.brand}>唰数据</Text>
        </View>
        <View style={s.qr}><QRCode value={getQrDownloadUrl()} size={46} color={COLORS.bg} backgroundColor={COLORS.textMain} /></View>
      </View>
    </View>
  </View>;
}

const s = StyleSheet.create({
  card: { backgroundColor: COLORS.cardMuted, borderRadius: 18, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  hero: { paddingHorizontal: 18, paddingTop: 14 },
  head: { flexDirection: 'row', alignItems: 'center' },
  identity: { flex: 1, minWidth: 0, gap: 5 },
  badge: { flexDirection:'row', alignItems: 'center', gap: 6 },
  logo: { width: 24, height: 24 },
  team: { flexShrink: 1, color: '#CFD3DA', fontWeight: '600', fontSize: 12 },
  name: { fontSize: 22, lineHeight: 26, color: COLORS.textMain, letterSpacing: -0.7, fontWeight: '800' },
  photo: { width: '39%', height: 96, marginRight: -10, resizeMode: 'cover' },
  result: { paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderColor: '#FFFFFF30', flexDirection: 'row', alignItems: 'center', gap: 8 },
  score: { color: COLORS.textMain, fontSize: 15, fontWeight: '700' },
  small: { color: '#BBC0C9', fontWeight: '500', fontSize: 12 },
  rating: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  index: { fontSize: 12, color: COLORS.accent, fontWeight: '800' },
  ratingValue: { color: COLORS.accent, fontSize: 23, fontWeight: '800', letterSpacing: -0.7 },
  gold: { color: '#FFD083' },
  body: { paddingHorizontal: 18 },
  primary: { flexDirection: 'row', paddingVertical: 16 },
  item: { flex: 1, alignItems: 'center', gap: 4 },
  secondary: { flexDirection: 'row', borderColor: COLORS.divider, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 15, marginBottom: 11 },
  number: { width: '100%', textAlign: 'center', fontSize: 29, fontWeight: '800', color: COLORS.textMain, letterSpacing: -1, fontVariant: ['tabular-nums'] },
  compactNumber: { fontSize: 24 },
  statLabel: { width: '100%', textAlign: 'center' },
  compactLabel: { fontSize: 10 },
  value: { fontSize: 20, fontWeight: '700', color: COLORS.textMain },
  shooting: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 32 },
  split: { color: COLORS.textMain, fontSize: 15, fontWeight: '700', width: 65, fontVariant: ['tabular-nums'] },
  track: { flex: 1, height: 4, backgroundColor: COLORS.divider, borderRadius: 2 },
  fill: { backgroundColor: COLORS.accent, height: 4, borderRadius: 2 },
  percent: { textAlign: 'right', width: 58, fontSize: 13, fontVariant: ['tabular-nums'], color: COLORS.textMain, fontWeight: '600' },
  footer: { marginTop: 16, paddingVertical: 13, borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandBlock: { alignItems: 'center', gap: 3 },
  brandLogo: { width: 39, height: 39, borderRadius: 9 },
  brand: { fontWeight: '700', color: COLORS.textMain, fontSize: 12, letterSpacing: 1 },
  qr: { borderRadius: 6, backgroundColor: COLORS.textMain, padding: 5 },
});
