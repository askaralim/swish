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

export function FavoriteButton(item: Favorite) {
  const client = useQueryClient();
  const { data } = useFavorites();
  const matches = (x: Favorite) => x.kind === item.kind && x.id === item.id;
  const selected = data?.some(matches);
  function toggle() {
    writes = writes.then(async () => {
      const current = client.getQueryData<Favorite[]>(queryKey) || [];
      const next = current.some(matches) ? current.filter(x => !matches(x)) : [...current, item];
      await AsyncStorage.setItem(key, JSON.stringify(next));
      client.setQueryData(queryKey, next);
    }).catch(() => Alert.alert('无法保存关注，请重试'));
  }
  return (
    <TouchableOpacity accessibilityRole="button" disabled={!data} onPress={toggle}
      accessibilityLabel={`${selected ? '取消关注' : '关注'}${item.name}`}
      style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={selected ? 'star' : 'star-outline'} color={selected ? COLORS.accent : COLORS.textSecondary} size={20} />
    </TouchableOpacity>
  );
}
