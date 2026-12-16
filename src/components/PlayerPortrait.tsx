import { useState } from 'react';
import { Image, StyleSheet, Text, View, type ImageProps } from 'react-native';
import names from '../constants/playerNames.json';
import { COLORS } from '../constants/theme';

// Show initials until the ESPN headshot has finished loading, including on reused rows.
export function PlayerPortrait({ id, uri, style, onReady, placeholder }: {
  id?: string | number;
  uri?: string | null;
  style: ImageProps['style'];
  placeholder?: React.ReactNode;
  onReady?: (success: boolean) => void;
}) {
  const [failed, setFailed] = useState<string>();
  const [loaded, setLoaded] = useState<string>();
  const fallback = id && /^\d+$/.test(String(id))
    ? `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png` : undefined;
  const url = uri && uri !== failed ? uri : fallback;
  const name = (names as Record<string, string>)[String(id)];
  const initials = name?.split(' ').slice(0, 2).map(n => n[0]).join('');
  const { resizeMode, ...frame } = StyleSheet.flatten(style) ?? {};
  return <View style={[frame, s.frame]}>
    {(!url || url !== loaded) && (placeholder ?? <Text style={s.initials}>{initials}</Text>)}
    {url && <Image key={url} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: loaded === url ? 1 : 0 }]}
      resizeMode={resizeMode ?? 'cover'} source={{ uri: url }}
      onLoad={() => { setLoaded(url); onReady?.(true); }}
      onError={() => {
        if (url === fallback || !fallback) onReady?.(false);
        else setFailed(url);
      }} />}
  </View>;
}

const s = StyleSheet.create({
  frame: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 11, fontWeight: '700', color: COLORS.muted },
});
