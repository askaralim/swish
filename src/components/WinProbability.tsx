import { useId, useState } from 'react';
import { Platform, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { COLORS } from '../constants/theme';

export type WinPoint = [period: number, secondsLeft: number, homeProbability: number, away: number, home: number];
const awayColor = '#55B6FF';
const homeColor = '#FFAD62';
const touchStyle = Platform.OS === 'web' ? { touchAction: 'pan-y' } as ViewStyle : undefined;

function elapsed(period: number, secondsLeft = 0) {
  return Math.min(period, 4) * 720 + Math.max(period - 4, 0) * 300 - secondsLeft;
}

function label(period: number) {
  return period <= 4 ? 'Q' + period : 'OT' + (period - 4);
}

function clock(seconds: number) {
  if (seconds < 60) return seconds.toFixed(1) + ' 秒';
  return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
}

export function WinProbability({ points, away, home, periods, final }: {
  points: WinPoint[]; away: string; home: string; periods: number; final: boolean;
}) {
  const id = useId().replace(/[^a-z0-9]/gi, '');
  const [width, setWidth] = useState(0);
  const [cursor, setCursor] = useState<number | null>(null);
  const last = points[points.length - 1];
  const count = Math.max(4, periods, last[0]);
  const duration = elapsed(count);
  const x = (time: number) => 5 + (width - 10) * time / duration;
  // The away team is above the 50% line, the home team below it.
  const y = (homeChance: number) => 6 + 100 * homeChance;
  const px = (p: WinPoint) => x(elapsed(p[0], p[1]));
  const line = points.map((p, i) => (i ? 'L' : 'M') + px(p).toFixed(2) + ' ' + y(p[2]).toFixed(2)).join('');
  const quarters = Array.from({ length: count }, (_, i) => i + 1);
  const selected = cursor == null ? last : points.reduce((best, p) =>
    Math.abs(px(p) - cursor) <= Math.abs(px(best) - cursor) ? p : best);
  const [period, remaining, probability, awayScore, homeScore] = selected;
  const homePct = Math.round(probability * 1000);
  const showClock = cursor != null || !final || remaining > 0 || period < count;
  return <View style={s.section}>
    <View style={s.row}>
      <Text accessibilityRole="header" style={s.title}>胜率走势</Text>
      {showClock && <Text style={s.clock}>{label(period)}　{clock(remaining)}　{awayScore} – {homeScore}</Text>}
    </View>
    <View style={s.row}>
      <Text style={[s.team, { color: awayColor }]}>{away}  {(1000 - homePct) / 10}%</Text>
      <Text style={[s.team, { color: homeColor }]}>{home}  {homePct / 10}%</Text>
    </View>
    <View style={[s.plot, touchStyle]} onLayout={e => setWidth(e.nativeEvent.layout.width)}
      onStartShouldSetResponder={() => true}
      onResponderGrant={e => setCursor(e.nativeEvent.locationX)}
      onResponderMove={e => setCursor(e.nativeEvent.locationX)}
      onResponderRelease={() => setCursor(null)}
      onResponderTerminate={() => setCursor(null)}>
      {width > 10 && <View pointerEvents="none">
        <Svg width={width} height={112}>
          <Defs>
            <LinearGradient id={'line'+id} x1="0" x2="0" y1="6" y2="106" gradientUnits="userSpaceOnUse">
              <Stop offset="0.499" stopColor={awayColor} />
              <Stop offset="0.501" stopColor={homeColor} />
            </LinearGradient>
            <LinearGradient id={'area'+id} x1="0" x2="0" y1="6" y2="106" gradientUnits="userSpaceOnUse">
              <Stop offset="0" stopColor={awayColor} stopOpacity={0.36} />
              <Stop offset="0.5" stopColor={awayColor} stopOpacity={0.04} />
              <Stop offset="0.5" stopColor={homeColor} stopOpacity={0.04} />
              <Stop offset="1" stopColor={homeColor} stopOpacity={0.36} />
            </LinearGradient>
          </Defs>
          {quarters.slice(0,-1).map(q => <Line key={q} x1={x(elapsed(q))} x2={x(elapsed(q))}
            y1={6} y2={106} stroke={COLORS.divider} strokeDasharray="3 4" />)}
          <Line x1={0} x2={width} y1={56} y2={56} stroke="#53565D" />
          <Path d={line + 'L' + px(last) + ' 56L' + px(points[0]) + ' 56Z'} fill={`url(#area${id})`} />
          <Path d={line} stroke={`url(#line${id})`} strokeWidth={2} strokeLinejoin="round" fill="none" />
          {cursor != null && <Line x1={px(selected)} x2={px(selected)} y1={2} y2={110} stroke={COLORS.muted} />}
          <Circle cx={px(selected)} cy={y(probability)} r={4} stroke={COLORS.bg} strokeWidth={1.5}
            fill={probability > 0.5 ? homeColor : awayColor} />
        </Svg>
        <View style={s.axis}>
          {quarters.map(q => <Text key={q} style={[s.tick, { flex: q > 4 ? 5 : 12 }]}>{label(q)}</Text>)}
        </View>
      </View>}
    </View>
  </View>;
}

const s = StyleSheet.create({
  section: { marginBottom: 16, gap: 7 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 18, fontWeight: '700', color: COLORS.textMain },
  clock: { fontSize: 13, color: COLORS.textMain, fontWeight: '600', fontVariant: ['tabular-nums'] },
  team: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  plot: { minHeight: 128 },
  axis: { flexDirection: 'row', paddingHorizontal: 5 },
  tick: { textAlign: 'center', fontSize: 11, color: COLORS.muted, fontWeight: '600' },
});
