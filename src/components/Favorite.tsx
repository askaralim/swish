import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, TouchableOpacity } from 'react-native';
import { COLORS } from '../constants/theme';

export type Favorite = { kind: 'player' | 'team'; id: string; name: string; teamAbbreviation?: string };
const key = 'swish.favorites.v1';
const queryKey = [key];
let writes = Promise.resolve();

export function useFavorites() {
  return useQuery<Favorite[]>({
    queryKey,
    queryFn: async () => JSON.parse((await AsyncStorage.getItem(key)) || '[]'),
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

export function useSetFavorite() {
  const client = useQueryClient();
  return (item: Favorite, selected: boolean) => {
    const matches = (x: Favorite) => x.kind === item.kind && x.id === item.id;
    writes = writes.then(async () => {
      const current = client.getQueryData<Favorite[]>(queryKey);
      if (!current || current.some(matches) === selected) return;
      const next = selected ? [...current, item] : current.filter(x => !matches(x));
      await AsyncStorage.setItem(key, JSON.stringify(next));
      client.setQueryData(queryKey, next);
    }).catch(() => Alert.alert('无法保存关注，请重试'));
  };
}

export function FavoriteButton(item: Favorite) {
  const setFavorite = useSetFavorite();
  const { data } = useFavorites();
  const selected = data?.some(x => x.kind === item.kind && x.id === item.id);
  return (
    <TouchableOpacity accessibilityRole="button" disabled={!data} onPress={() => setFavorite(item, !selected)}
      accessibilityLabel={`${selected ? '取消关注' : '关注'}${item.name}`}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={selected ? 'star' : 'star-outline'} color={selected ? COLORS.accent : COLORS.textSecondary} size={20} />
    </TouchableOpacity>
  );
}
