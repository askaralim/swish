import { usePathname } from 'expo-router';
import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { View, Text, Image, TouchableOpacity, StyleSheet } from 'react-native';
import { fetchGames, apiGet, formatDateForAPI, getChineseDate } from '../services/api';
import { getTeamImage } from '../utils/teamImages';
import { COLORS } from '../constants/theme';

type Team = { abbreviation: string; nameZhCN: string; score: number | null; wins?: number; losses?: number };
export type Game = {
  gameId: string; awayTeam: Team; homeTeam: Team; gameStatus: number;
  gameEtFormatted?: { time?: string }; gameStatusText?: string;
  period?: number; gameClock?: string; isOvertime?: boolean;
};
export const columns = { points: '得分', rebounds: '篮板', assists: '助攻', steals: '抢断',
  blocks: '盖帽', turnovers: '失误', fieldGoals: '投篮', threePointers: '三分', freeThrows: '罚球' };
export type Star = {
  id: string; name: string; teamAbbreviation: string; teamNameZhCN?: string;
  competitionId: string; headshot?: string; gis: number;
  stats: Partial<Record<keyof typeof columns, number | string>>;
};


const DayContext = createContext<ReturnType<typeof useDay> | null>(null);

function useDay() {
  const [offset, setOffset] = useState(0);
  const [today, setToday] = useState(getChineseDate);
  useEffect(() => {
    const timer = setInterval(() => {
      const now = getChineseDate();
      setToday(previous => previous.getTime() === now.getTime() ? previous : now);
    }, 60000);
    return () => clearInterval(timer);
  }, []);
  const day = new Date(today);
  day.setDate(day.getDate() + offset);
  const selection = { day, today, offset, setOffset, setToday };
  const data = useDayData(day, usePathname() === '/', offset === 0);
  return { ...selection, ...data };
}

export function useDayData(day: Date, needsGames: boolean, current = true) {
  const date = formatDateForAPI(day);
  const schedule = useQuery<{ games: Game[] }>({
    queryKey: ['games', date, 'all'],
    queryFn: () => fetchGames(day),
    enabled: needsGames,
    staleTime: 15000,
    refetchInterval: query => query.state.data?.games?.some(g => g.gameStatus === 2) ? 30000 : current ? 120000 : false,
  });
  const games = schedule.data?.games || [];
  const hasFinal = games.some(g => g.gameStatus === 3);
  const ranking = useQuery<{ performers?: Star[] }>({
    // Refetch on the last final even when live polling just stopped.
    queryKey: ['todayTopPerformers', date, 'all', games.filter(g => g.gameStatus === 3).map(g => g.gameId).sort()],
    queryFn: ({ signal }) => apiGet('/api/v1/nba/todayTopPerformers', { date, scope: 'all', insight: 'false' }, false, signal),
    enabled: needsGames && (hasFinal || games.some(g => g.gameStatus === 2)),
    staleTime: 15000,
    refetchInterval: games.some(g => g.gameStatus === 2 || g.gameStatus === 1) ? 60000 : false,
  });
  const performers = (ranking.data?.performers || []).filter(p => p.stats && p.gis != null);
  return { date, games, schedule, ranking, hasFinal, performers };
}

export function DayProvider({ children }: { children: ReactNode }) {
  const value = useDay();
  return <DayContext.Provider value={value}>{children}</DayContext.Provider>;
}

export function useMatchDay() {
  return useContext(DayContext)!;
}

export function DayPicker({ onChange }: { onChange?: (offset: number) => void }) {
  const { today, offset, setOffset } = useMatchDay();
  const changeDay = onChange ?? setOffset;
  return (
    <View style={s.days}>
        {[-2,-1,0,1,2].map(n => {
          const d = new Date(today);
          d.setDate(d.getDate()+n);
          return <TouchableOpacity key={n} onPress={() => changeDay(n)} style={[s.day, offset === n && s.currentDay]}>
            <Text style={offset === n ? s.currentLabel : s.dateLabel}>{['昨天','今天','明天'][n+1] || `${d.getMonth()+1}/${d.getDate()}`}</Text>
          </TouchableOpacity>;
        })}
      </View>
  );
}

export function gameTime(game: Game) {
  if (game.gameStatus === 3) return game.isOvertime ? '加时完场' : '完场';
  if (game.gameStatus === 1) return game.gameEtFormatted?.time || '待定';
  if (game.gameStatus === 6) return '延期';
  const period = game.period || 0;
  const label = period > 4 ? `OT${period - 4}` : period ? `Q${period}` : '进行中';
  return `${label} ${game.gameClock || ''}`;
}

function Side({ team, home, record }: { team: Team; home?: boolean; record?: boolean }) {
  return (
    <View style={[s.side, home && s.reverse]}>
      <Image style={s.logo} source={getTeamImage(team.abbreviation)} />
      <View style={s.flex}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[s.name, home && s.end]}>
          {team.nameZhCN || team.abbreviation}
        </Text>
        {record && team.wins != null && team.losses != null &&
          <Text style={[s.meta, home && s.end]}>{team.wins}–{team.losses}</Text>}
      </View>
    </View>
  );
}

export function Score({ game: g, watched, record }: { game: Game; watched?: boolean; record?: boolean }) {
  const playing = g.gameStatus === 2 || g.gameStatus === 3;
  return (
    <View style={s.row}>
      <Side record={record} team={g.awayTeam} />
        <View style={s.middle}>
          <Text style={s.score} numberOfLines={1} adjustsFontSizeToFit>{playing ? `${g.awayTeam.score ?? '–'} – ${g.homeTeam.score ?? '–'}` : gameTime(g)}</Text>
          <Text style={[s.meta, g.gameStatus===2 && s.live]}>{watched ? '★ ' : ''}{g.gameStatus === 2 && '●  '}{playing ? gameTime(g) : g.gameStatus===1 ? '未开赛' : ''}</Text>
        </View>
      <Side record={record} team={g.homeTeam} home />
    </View>
  );
}

const s = StyleSheet.create({
  days: { flexDirection: 'row', backgroundColor: COLORS.header, padding: 6 },
  day: { flex: 1, alignItems: 'center', justifyContent: 'center', height: 44, borderRadius: 22 },
  currentDay: { backgroundColor: COLORS.accent },
  dateLabel: { color: COLORS.muted, fontSize: 14, fontWeight: '500' },
  currentLabel: { color: '#041525', fontSize: 14, fontWeight: '700' },
  side: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  reverse: { flexDirection: 'row-reverse' },
  end: { textAlign: 'right' },
  logo: { height: 30, width: 30 },
  middle: { alignItems: 'center', paddingHorizontal: 6 },
  score: { fontSize: 21, fontWeight: '700', fontVariant: ['tabular-nums'], color: COLORS.textMain },
  meta: { color: COLORS.muted, fontSize: 12, lineHeight: 18, fontWeight: '500' },
  flex: { flex: 1, gap: 2 },
  name: { fontSize: 15, color: COLORS.textMain, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  live: { color: '#FF7777', fontWeight: '700' },
});
