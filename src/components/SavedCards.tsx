import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert } from 'react-native';
import type { PlayerPerformanceCardData } from './PlayerPerformanceCard';

export type SavedCard = {
  gameId: string;
  player: PlayerPerformanceCardData;
  status: string;
};

const key = 'swish.performance.v1';
const queryKey = [key];
let pending = Promise.resolve(false);

export function useSavedCards() {
  const client = useQueryClient();
  const cards = useQuery<SavedCard[]>({
    queryKey, networkMode: 'always', staleTime: Infinity, gcTime: Infinity,
    queryFn: async () => JSON.parse(await AsyncStorage.getItem(key) ?? '[]'),
  });
  function setSaved(card: SavedCard, selected: boolean, position = 0) {
    if (!cards.data) return Promise.resolve(false);
    pending = pending.then(async () => {
      const current = client.getQueryData<SavedCard[]>(queryKey) ?? [];
      const next = current.filter(c => c.gameId !== card.gameId || c.player.athleteId !== card.player.athleteId);
      const saved = next.length !== current.length;
      if (selected === saved) return false;
      if (selected) next.splice(position, 0, card);
      await AsyncStorage.setItem(key, JSON.stringify(next));
      client.setQueryData(queryKey, next);
      return true;
    }).catch(() => {
      Alert.alert('收藏未更新，请重试');
      return false;
    });
    return pending;
  }
  return { cards, setSaved };
}
