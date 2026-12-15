import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '@/src/constants/theme';
import { getTeamImage } from '@/src/utils/teamImages';

export function ProfileTabs<T extends string>({ tabs, selected, onChange }: {
  tabs: Record<T, string>;
  selected: T;
  onChange: (tab: T) => void;
}) {
  return (
    <View style={s.tabs} accessibilityRole="tablist">
      {(Object.keys(tabs) as T[]).map(tab => (
        <TouchableOpacity key={tab} style={s.tab} accessibilityRole="tab"
          accessibilityState={{ selected: selected === tab }} onPress={() => onChange(tab)}>
          <Text style={[s.tabText, selected === tab && s.selected]}>{tabs[tab]}</Text>
          {selected === tab && <View style={s.indicator} />}
        </TouchableOpacity>
      ))}
    </View>
  );
}

type Point = {
  id: string;
  opponent: string;
  date: string;
  label: string;
  value: number;
};

// Oldest game at left. Team margins cross zero, player totals start at zero.
export function ProfileForm({ games, margins, average, open }: {
  games: Point[];
  margins?: boolean;
  average?: number;
  open: (id: string) => void;
}) {
  const points = games.slice(0, 5).reverse();
  if (!points.length) return null;
  const top = Math.max(1, average ?? 0, ...points.map(p => p.value));
  const bottom = Math.min(0, ...points.map(p => p.value));
  const scale = 66 / (top - bottom);
  const reference = margins ? 0 : average;
  return (
    <View style={s.plot}>
      {reference != null && <View style={[s.line, { top: 23 + (top - reference) * scale }]} />}
      {points.map(p => {
        const color = margins
          ? (p.value < 0 ? COLORS.loss : COLORS.win)
          : (average != null && p.value < average ? COLORS.textSecondary : COLORS.accent);
        const positive = p.value >= 0;
        return (
          <TouchableOpacity key={p.id} style={s.point} accessibilityRole="button"
            accessibilityLabel={p.label} onPress={() => open(p.id)}>
            <View style={[s.bar, {
              backgroundColor: color,
              height: Math.max(1, Math.abs(p.value) * scale),
              top: 23 + (top - Math.max(0, p.value)) * scale,
            }]} />
            <Text style={[s.value, { top: 23 + (top - p.value) * scale + (positive ? -21 : 3) }]}>
              {margins && p.value > 0 ? '+' : ''}{p.value}
            </Text>
            <Image source={getTeamImage(p.opponent)} resizeMode="contain" style={s.logo} />
            <Text style={s.date}>{p.date}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  tabs: { flexDirection: 'row', backgroundColor: COLORS.bg, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: COLORS.divider },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 },
  tabText: { color: COLORS.muted, fontSize: 15, fontWeight: '600' },
  selected: { color: COLORS.textMain, fontWeight: '800' },
  indicator: { width: 24, height: 3, borderRadius: 2, backgroundColor: COLORS.accent, position: 'absolute', bottom: 0 },
  plot: { flexDirection: 'row', justifyContent: 'center', marginTop: 14 },
  line: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: COLORS.textSecondary, opacity: 0.65 },
  point: { flex: 1, maxWidth: '25%', alignItems: 'center', paddingTop: 114, gap: 4 },
  bar: { position: 'absolute', width: 19, borderRadius: 3 },
  value: { position: 'absolute', paddingHorizontal: 2, backgroundColor: COLORS.card, color: COLORS.textMain, fontWeight: '700', fontSize: 14, lineHeight: 18, fontVariant: ['tabular-nums'] },
  logo: { width: 24, height: 24 },
  date: { fontSize: 11, color: COLORS.muted, fontVariant: ['tabular-nums'] },
});
