import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator, FlatList, Image, Keyboard, KeyboardAvoidingView, Modal,
  Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import playerNames from '../constants/playerNames.json';
import { COLORS } from '../constants/theme';
import { fetchTeams, fetchPlayersByTeam } from '../services/api';
import { getTeamImage } from '../utils/teamImages';
import { ErrorState } from './ErrorState';
import { useFavorites } from './Favorite';
import { PlayerPortrait } from './PlayerPortrait';

interface PlayerPickerModalProps {
  visible: boolean;
  title?: string;
  onClose: () => void;
  adding?: boolean;
  onSelectPlayer: (playerId: string, name: string, teamAbbreviation?: string) => void;
  selectedPlayer1Id: string | null;
  selectedPlayer2Id: string | null;
}

type Team = { abbreviation: string; nameZhCN?: string; cityZhCN?: string; displayName?: string };
type Player = { id: string; name: string; jersey?: string; position?: string; headshot?: string };

const directory = Object.entries(playerNames).map(([id, name]) => ({ id, name }));
const fullNames: Record<string, string> = playerNames;

function normalized(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\s.'’-]/g, '');
}

export function TeamGrid({ teams, followed, onSelect, managing }: {
  teams: Team[];
  followed: Set<string>;
  managing?: boolean;
  onSelect: (team: Team) => void;
}) {
  return <View style={s.grid}>
    {teams.map(t => (
      <TouchableOpacity key={t.abbreviation} style={s.team} accessibilityRole="button"
        accessibilityState={managing ? { selected: followed.has(t.abbreviation) } : undefined}
        accessibilityLabel={'选择' + (t.nameZhCN || t.abbreviation)} onPress={() => onSelect(t)}>
        <View>
          <Image source={getTeamImage(t.abbreviation)} resizeMode="contain" style={s.logo} />
          {managing && followed.has(t.abbreviation) && <View style={s.checked}>
            <Ionicons name="checkmark" size={13} color="white" />
          </View>}
          {!managing && followed.has(t.abbreviation) && <Ionicons name="star" size={12} color={COLORS.accent} style={s.star} />}
        </View>
        <Text style={s.teamName} numberOfLines={1} adjustsFontSizeToFit>{t.nameZhCN || t.abbreviation}</Text>
      </TouchableOpacity>
    ))}
  </View>;
}

export function PlayerPickerModal(props: PlayerPickerModalProps) {
  return (
    <Modal visible={props.visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={props.onClose}>
      {props.visible && <Picker {...props} />}
    </Modal>
  );
}

function Picker({ title, adding, onClose, onSelectPlayer, selectedPlayer1Id, selectedPlayer2Id }: PlayerPickerModalProps) {
  const [team, setTeam] = useState<Team | null>(null);
  const [search, setSearch] = useState('');
  const insets = useSafeAreaInsets();
  const { data: favorites = [] } = useFavorites();
  const teams = useQuery<{ teams: Team[] }>({
    queryKey: ['teams'],
    queryFn: fetchTeams,
    staleTime: 86400000,
  });
  const roster = useQuery<{ roster: Player[] }>({
    queryKey: ['playersByTeam', team?.abbreviation],
    queryFn: () => fetchPlayersByTeam(team!.abbreviation),
    enabled: !!team,
    staleTime: 300000,
  });

  const term = normalized(search);
  const { results, teamsToShow, quickPicks, followedTeams } = useMemo(() => {
    const excluded = new Set(adding ? favorites.filter(f => f.kind === 'player').map(f => f.id) : []);
    const available = (player: { id: string }) =>
      !excluded.has(String(player.id)) &&
      String(player.id) !== selectedPlayer1Id && String(player.id) !== selectedPlayer2Id;
    const followedTeams = new Set(favorites.filter(f => f.kind === 'team').map(f => f.id));
    const teamsToShow = (teams.data?.teams || []).filter(t =>
      !term || normalized([t.cityZhCN, t.nameZhCN, t.abbreviation, t.displayName].join(' ')).includes(term)
    ).sort((a, b) => Number(followedTeams.has(b.abbreviation)) - Number(followedTeams.has(a.abbreviation)));
    const quickPicks = favorites.filter(f => f.kind === 'player' && available(f));
    const results: Player[] = team ? (roster.data?.roster || []).filter(available)
      : term ? directory.filter(p => available(p) && normalized(p.name).includes(term)) : [];
    return { results, teamsToShow, quickPicks, followedTeams };
  }, [adding, favorites, team, roster.data, selectedPlayer1Id, selectedPlayer2Id, teams.data, term]);

  function choose(player: Player) {
    Keyboard.dismiss();
    onSelectPlayer(String(player.id), fullNames[player.id] || player.name, team?.abbreviation);
  }

  const header = !team ? (
    <>
      {!term && quickPicks.length > 0 && <>
        <Text style={s.section}>已关注</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.shortcuts}>
          {quickPicks.map(player => (
            <TouchableOpacity key={player.id} style={s.shortcut} onPress={() => choose(player)}
              accessibilityLabel={'选择 ' + player.name} accessibilityRole="button">
              <PlayerPortrait id={player.id} style={s.smallFace} />
              <Text style={s.shortcutName} numberOfLines={1}>{player.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </>}
      {teamsToShow.length > 0 && <>
        <Text style={s.section}>{term ? '球队' : '选择球队'}</Text>
        <TeamGrid teams={teamsToShow} followed={followedTeams} onSelect={t => {
          Keyboard.dismiss();
          setTeam(t);
        }} />
      </>}
      {results.length > 0 && <Text style={s.section}>球员</Text>}
    </>
  ) : undefined;
  const list = team ? roster : teams;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.screen}>
      <View style={s.toolbar}>
        {team ? (
          <TouchableOpacity accessibilityLabel="更换球队" accessibilityRole="button" style={s.button} onPress={() => setTeam(null)}>
            <Ionicons name="chevron-back" size={24} color={COLORS.textMain} />
          </TouchableOpacity>
        ) : <View style={s.button} />}
        <View style={s.heading}>
          {team && <Image style={s.badge} source={getTeamImage(team.abbreviation)} />}
          <Text style={s.title}>{team ? team.nameZhCN || team.abbreviation : title ?? '选择对比球员'}</Text>
        </View>
        <TouchableOpacity onPress={onClose} style={s.button} accessibilityRole="button" accessibilityLabel="关闭">
          <Ionicons name="close-circle" size={27} color={COLORS.muted} />
        </TouchableOpacity>
      </View>
      {!team && <View style={s.search}>
        <Ionicons name="search-outline" size={19} color={COLORS.muted} />
        <TextInput value={search} onChangeText={setSearch} autoCorrect={false} autoCapitalize="none"
          returnKeyType="search" style={s.input} placeholderTextColor={COLORS.muted}
          placeholder="球员英文名或球队" accessibilityLabel="搜索球员或球队" />
        {!!search && <TouchableOpacity onPress={() => setSearch('')} accessibilityLabel="清空搜索"
          accessibilityRole="button" style={s.button}>
          <Ionicons name="close-circle" size={18} color={COLORS.muted} />
        </TouchableOpacity>}
      </View>}
      <FlatList key={team?.abbreviation || term} data={results} keyExtractor={player => String(player.id)}
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 20 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" ListHeaderComponent={header}
        ListEmptyComponent={list.isLoading ? <ActivityIndicator style={s.empty} color={COLORS.accent} />
          : list.isPaused && !list.data ? <Text style={s.empty}>联网后可加载{team ? '阵容' : '球队'}</Text>
          : list.isError ? <ErrorState message={team ? '阵容加载失败' : '球队加载失败'} onRetry={() => list.refetch()} />
          : team || !teamsToShow.length ? <Text style={s.empty}>{team ? '暂无可选球员' : '没有匹配结果'}</Text> : undefined}
        renderItem={({ item }) => {
          const name = fullNames[item.id] || item.name;
          const meta = [item.jersey && '#' + item.jersey.replace(/^#/, ''), item.position].filter(Boolean).join('  ·  ');
          return (
            <TouchableOpacity style={s.person} accessibilityRole="button" accessibilityLabel={'选择 ' + name}
              onPress={() => choose(item)}>
              <PlayerPortrait id={item.id} uri={item.headshot} style={s.face} />
              <View style={s.info}>
                <Text style={s.name} numberOfLines={1} adjustsFontSizeToFit>{name}</Text>
                {!!meta && <Text style={s.meta}>{meta}</Text>}
              </View>
              <Ionicons name={adding ? "add" : "chevron-forward"} size={adding ? 22 : 17} color={adding ? COLORS.accent : COLORS.textSecondary} />
            </TouchableOpacity>
          );
        }} />
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  toolbar: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingTop: 6, paddingBottom: 8 },
  button: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  heading: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  badge: { width: 26, height: 26 },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.textMain },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 16, paddingLeft: 12, borderRadius: 12, backgroundColor: COLORS.cardSecondary },
  input: { flex: 1, height: 44, color: COLORS.textMain, fontSize: 16 },
  section: { fontSize: 14, color: COLORS.muted, fontWeight: '600', marginTop: 20, marginBottom: 8 },
  shortcuts: { gap: 8 },
  shortcut: { maxWidth: 260, flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 24, padding: 6, paddingRight: 14, backgroundColor: COLORS.card },
  shortcutName: { color: COLORS.textMain, fontSize: 14, fontWeight: '600', flexShrink: 1 },
  smallFace: { width: 34, height: 34, borderRadius: 17, backgroundColor: COLORS.divider },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  team: { alignItems: 'center', width: '20%', paddingVertical: 10, gap: 6 },
  logo: { width: 37, height: 37 },
  checked: { position: 'absolute', right: -8, bottom: -2, backgroundColor: COLORS.accent, borderRadius: 10,
    borderWidth: 2, borderColor: COLORS.bg, width: 20, height: 20, alignItems: 'center', justifyContent: 'center' },
  star: { position: 'absolute', right: -7, top: -1 },
  teamName: { fontSize: 13, fontWeight: '600', color: COLORS.textMain },
  person: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: COLORS.divider },
  face: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.cardSecondary },
  info: { flex: 1, gap: 3 },
  name: { color: COLORS.textMain, fontWeight: '600', fontSize: 16 },
  meta: { color: COLORS.muted, fontSize: 13 },
  empty: { textAlign: 'center', color: COLORS.muted, fontSize: 15, marginTop: 46 },
});
