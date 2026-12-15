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
let pending = Promise.resolve();

export function useSavedCards() {
  const client = useQueryClient();
  const cards = useQuery<SavedCard[]>({
    queryKey, staleTime: Infinity, gcTime: Infinity,
    queryFn: async () => JSON.parse(await AsyncStorage.getItem(key) ?? '[]'),
  });
  function toggle(card: SavedCard) {
    if (!cards.data) return;
    pending = pending.then(async () => {
      const current = client.getQueryData<SavedCard[]>(queryKey) ?? [];
      const rest = current.filter(c => c.gameId !== card.gameId || c.player.athleteId !== card.player.athleteId);
      const next = rest.length === current.length ? [card, ...rest] : rest;
      await AsyncStorage.setItem(key, JSON.stringify(next));
      client.setQueryData(queryKey, next);
    }).catch(() => Alert.alert('收藏未更新，请重试'));
  }
  return { cards, toggle };
}
