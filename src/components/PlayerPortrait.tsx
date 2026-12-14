import { useState } from 'react';
import { Image, type ImageProps } from 'react-native';

// Favorites and local search results only have the ESPN athlete ID.
export function PlayerPortrait({ id, uri, style }: {
  id?: string | number;
  uri?: string | null;
  style: ImageProps['style'];
}) {
  const [failed, setFailed] = useState<string>();
  const fallback = id && /^\d+$/.test(String(id))
    ? `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png` : undefined;
  const url = uri && uri !== failed ? uri : fallback;
  return <Image style={style} source={url ? { uri: url } : undefined}
    onError={url && url !== fallback ? () => setFailed(url) : undefined} />;
}
