import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../constants/theme';
import { getTeamImage } from '../utils/teamImages';
import { PlayerPortrait } from './PlayerPortrait';
import type { Favorite } from './Favorite';
import type { SavedCard } from './SavedCards';

export type Standing = {
  abbreviation: string; cityZhCN?: string; nameZhCN?: string; name?: string;
  location?: string; wins: number; losses: number; playoffSeed?: number;
};

// Dark tints keep type readable even for teams with yellow or white uniforms.
const tints: Record<string, string> = {
  ATL: '#74242F', BKN: '#393940', BOS: '#165541', CHA: '#145669', CHI: '#771836',
  CLE: '#621E39', DAL: '#154770', DEN: '#183E69', DET: '#7A263B', GS: '#184D9C',
  HOU: '#801634', IND: '#254469', LAC: '#243E64', LAL: '#502C77', MEM: '#354D84',
  MIA: '#771936', MIL: '#1E513B', MIN: '#234966', NO: '#263F63', NY: '#204E85',
  OKC: '#16598A', ORL: '#15537E', PHI: '#184D91', PHX: '#503578', POR: '#6D2735',
  SAC: '#4A3474', SA: '#424751', TOR: '#7B2131', UTAH: '#41316F', WSH: '#1A4267',
};

export function TeamPass({ team, standing, conference, width, open }: {
  team: Favorite; standing?: Standing; conference?: string; width: number; open: () => void;
}) {
  // Some standings snapshots split “Portland Trail Blazers” after “Trail”.
  const city = team.id === 'POR' ? '波特兰' : standing?.cityZhCN ?? '';
  const name = standing?.nameZhCN ? city + standing.nameZhCN : team.name;
  const english = team.id === 'POR' ? 'Portland Trail Blazers' : [standing?.location, standing?.name].filter(Boolean).join(' ');
  const compact = width < 310;
  const nameSize = Math.min(27, Math.floor(((width - 36) * 0.69 - 6) / name.length));
  const rank = standing?.playoffSeed && conference ? conference + '第 ' + standing.playoffSeed : '';
  const record = standing?.wins != null && standing.losses != null ? `${standing.wins} 胜  ${standing.losses} 负` : '';
  return (
    <TouchableOpacity onPress={open} accessibilityRole="button" activeOpacity={0.8}
      accessibilityLabel={[name, record, rank, '球队详情'].filter(Boolean).join('，')} style={{ width }}>
      <LinearGradient colors={['#14151C', tints[team.id] ?? '#30333D']} start={{ x: 0, y: 0.8 }} end={{ x: 1, y: 0 }}
        style={s.pass}>
        <Image source={getTeamImage(team.id)} style={s.watermark} resizeMode="contain" />
        <View style={s.identity}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={s.english}>{compact ? team.id : english || team.id}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[s.name, { fontSize: nameSize }]}>{name}</Text>
          <View style={s.record}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[s.standing, compact && { fontSize: 12 }]}>{[record, rank].filter(Boolean).join(' · ') || '球队详情'}</Text>
            <Ionicons name="chevron-forward" size={14} color="#DCDDE4" />
          </View>
        </View>
        <Image source={getTeamImage(team.id)} style={s.logo} resizeMode="contain" />
      </LinearGradient>
    </TouchableOpacity>
  );
}

export function PerformancePreview({ card, width, open }: {
  card: SavedCard; width: number; open: () => void;
}) {
  const { player: p, status } = card;
  const line = [p.stats.points, p.stats.rebounds, p.stats.assists];
  return (
    <TouchableOpacity onPress={open} accessibilityRole="button" activeOpacity={0.8}
      style={[s.preview, { width }]}>
      <LinearGradient colors={[COLORS.card, tints[p.teamAbbreviation] ?? '#313846']}
        start={{ x: 0.18, y: 0.9 }} end={{ x: 1, y: 0 }} style={s.cover}>
        <View style={s.identity}>
          <View style={s.byline}>
            <Image source={getTeamImage(p.teamAbbreviation)} style={s.miniLogo} resizeMode="contain" />
            <Text style={s.date} numberOfLines={1}>{status.split(' · ')[0]}</Text>
          </View>
          <Text numberOfLines={2} adjustsFontSizeToFit style={[s.player, width < 310 && { fontSize: 17 }]}>{p.name}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[s.score, width < 310 && { fontSize: 11 }]}>{p.gameScore}</Text>
        </View>
        <PlayerPortrait id={p.athleteId} uri={p.headshot} style={s.photo}
          placeholder={<Image source={getTeamImage(p.teamAbbreviation)} resizeMode="contain" style={s.placeholder} />} />
      </LinearGradient>
      <View style={s.stats}>
        {line.map((v, i) => <View key={i} style={s.item}>
          <Text style={s.number}>{v ?? '—'}</Text>
          <Text style={s.unit}>{['得分', '篮板', '助攻'][i]}</Text>
        </View>)}
        {p.gis != null && <View style={[s.item, s.rating]}>
          <Text style={[s.number, s.gold]}>{Number(p.gis).toFixed(1)}</Text>
          <Text style={s.unit}>GIS</Text>
        </View>}
      </View>
    </TouchableOpacity>
  );
}

// These are examples for the two entry points, never preselected favorites.
export function FollowInvite({ players = false, open }: { players?: boolean; open: () => void }) {
  const jersey = <Ionicons name="shirt" size={62} color="#696572" />;
  const title = players ? '关注球员' : '关注球队';
  return <TouchableOpacity onPress={open} accessibilityRole="button" accessibilityLabel={title} style={s.invite}>
    <LinearGradient colors={players ? ['#1C1B21', '#393340'] : ['#161D28', '#243B5D']}
      start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={s.inviteBody}>
      <View style={s.identity}>
        <Text style={s.inviteTitle}>{title}</Text>
        <Text style={s.description}>{players ? '球员资料与赛季对比' : '赛季战绩与分区排名'}</Text>
        <View style={s.add}><Ionicons name="add" size={18} color={COLORS.bg} /><Text style={s.addLabel}>添加</Text></View>
      </View>
      <View style={s.art} pointerEvents="none">
        {players ? <>
          <PlayerPortrait id="1966" style={[s.face, s.sideFace, { left: -3 }]} placeholder={jersey} />
          <PlayerPortrait id="5104157" style={[s.face, s.sideFace, { right: -3 }]} placeholder={jersey} />
          <PlayerPortrait id="3975" style={s.face} placeholder={jersey} />
        </> : <>
          <Image source={getTeamImage('BOS')} style={[s.badge, s.left]} />
          <Image source={getTeamImage('GS')} style={[s.badge, s.right]} />
          <Image source={getTeamImage('LAL')} style={s.badge} />
        </>}
      </View>
    </LinearGradient>
  </TouchableOpacity>;
}

const s = StyleSheet.create({
  identity: { flex: 1, minWidth: 0 },
  pass: { minHeight: 145, overflow: 'hidden', borderRadius: 18, padding: 18, flexDirection: 'row', alignItems: 'center' },
  english: { color: '#D2D6E1', fontSize: 11, textTransform: 'uppercase', fontWeight: '700', letterSpacing: 1 },
  name: { color: COLORS.textMain, fontWeight: '800', marginTop: 5, letterSpacing: -0.7 },
  record: { flexDirection: 'row', alignItems: 'center', marginTop: 20, gap: 4 },
  standing: { color: '#F1F2F6', fontSize: 14, flexShrink: 1, fontWeight: '600', fontVariant: ['tabular-nums'] },
  watermark: { position: 'absolute', width: 248, height: 248, right: -64, top: -62, opacity: 0.14 },
  logo: { width: '31%', height: 96, marginLeft: 5 },
  preview: { borderRadius: 17, overflow: 'hidden', backgroundColor: COLORS.card },
  cover: { flexDirection: 'row', alignItems: 'center', paddingLeft: 16, paddingRight: 4, minHeight: 102 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  miniLogo: { width: 21, height: 21 },
  date: { fontSize: 12, color: '#D9DAE0', flexShrink: 1 },
  player: { fontSize: 21, fontWeight: '800', color: COLORS.textMain, marginTop: 6, letterSpacing: -0.5 },
  score: { fontSize: 12, color: '#D4D6DE', marginTop: 4 },
  placeholder: { width: 82, height: 82, opacity: 0.62 },
  photo: { width: '38%', height: 98, alignSelf: 'flex-end' },
  stats: { flexDirection: 'row', alignItems: 'center', borderTopWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider, paddingVertical: 12 },
  item: { flex: 1, alignItems: 'center', gap: 3 },
  number: { color: COLORS.textMain, fontSize: 22, fontWeight: '800', fontVariant: ['tabular-nums'] },
  unit: { color: COLORS.muted, fontSize: 11, fontWeight: '500' },
  gold: { color: '#FFD083' },
  rating: { borderLeftWidth: StyleSheet.hairlineWidth, borderColor: '#39393D', flex: 1.17 },
  invite: { marginHorizontal: 16, borderRadius: 18, overflow: 'hidden', marginTop: 14 },
  inviteBody: { paddingLeft: 20, minHeight: 146, flexDirection: 'row', alignItems: 'center' },
  description: { fontSize: 12, marginTop: 5, color: '#D4D6DE' },
  inviteTitle: { fontSize: 22, fontWeight: '800', color: COLORS.textMain },
  add: { marginTop: 16, flexDirection: 'row', gap: 3, backgroundColor: COLORS.textMain, paddingHorizontal: 12, minHeight: 32, alignSelf: 'flex-start', alignItems: 'center', borderRadius: 20 },
  addLabel: { fontSize: 14, fontWeight: '700' },
  art: { width: '56%', height: 146, justifyContent: 'center', alignItems: 'center' },
  badge: { width: 86, height: 86, position: 'absolute' },
  face: { width: '66%', height: 116, position: 'absolute', bottom: 0 },
  sideFace: { width: '51%', height: 98, opacity: 0.8 },
  left: { left: -8, opacity: 0.72, transform: [{ translateY: -14 }, { scale: 0.82 }] },
  right: { right: -6, opacity: 0.72, transform: [{ translateY: -14 }, { scale: 0.82 }] },
});
