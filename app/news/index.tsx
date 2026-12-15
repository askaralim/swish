import React, { useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  RefreshControl,
  FlatList,
} from 'react-native';
import { useInfiniteQuery, type InfiniteData } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { fetchTranslatedNews, RateLimitError } from '../../src/services/api';
import { COLORS } from '../../src/constants/theme';
import { ErrorState } from '../../src/components/ErrorState';
import { DetailScreenHeader } from '../../src/components/DetailScreenHeader';
import { goBackOrReplace } from '../../src/utils/navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface NewsArticle {
  id: string;
  author?: string;
  authorAvatar?: string;
  title: string;
  content: string;
  publishedAt: string;
  publishedTime: string;
  images: string[];
}

interface TranslatedNewsResponse {
  success: boolean;
  data: {
    articles: NewsArticle[];
  };
  meta: {
    version: string;
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
      hasMore: boolean;
      nextPage: number | null;
      prevPage: number | null;
    };
  };
  timestamp: string;
}

export default function NewsScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const {
    data,
    isLoading,
    error,
    refetch,
    isRefetching,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery<
    TranslatedNewsResponse,
    Error,
    InfiniteData<TranslatedNewsResponse>,
    string[],
    number
  >({
    queryKey: ['translatedNews'],
    queryFn: ({ pageParam }) => fetchTranslatedNews({ page: pageParam, limit: 20 }),
    getNextPageParam: (lastPage) => {
      const pagination = lastPage?.meta?.pagination;
      const next = pagination?.nextPage;
      return pagination?.hasMore && typeof next === 'number' ? next : undefined;
    },
    initialPageParam: 1,
    staleTime: 90000,
  });

  const allArticles = useMemo(() => {
    const raw =
      data?.pages.flatMap((page) => (page as TranslatedNewsResponse).data?.articles || []) ?? [];
    const seen = new Set<string>();
    return raw.filter((a) => {
      if (seen.has(a.id)) return false;
      seen.add(a.id);
      return true;
    });
  }, [data]);

  const onRefresh = async () => {
    await refetch();
  };

  const renderNewsArticle = ({ item }: { item: NewsArticle }) => (
    <TouchableOpacity style={styles.newsCard} activeOpacity={0.7} onPress={() => router.push(`/news/${item.id}`)}>
      <View style={styles.authorRow}>
        <Text style={styles.publishedTime}>{item.publishedTime}</Text>
        <Text style={styles.authorName} numberOfLines={1}>{item.author}</Text>
      </View>
      {!!item.title && <Text style={styles.articleTitle}>{item.title}</Text>}
      {!!item.images?.[0] && <Image source={{ uri: item.images[0] }} style={styles.mediaImage} resizeMode="cover" />}
      {!!item.content && item.content !== item.title && <Text style={styles.articleText} numberOfLines={2}>{item.content}</Text>}
    </TouchableOpacity>
  );

  if (isLoading && !data) {
    return (
      <View style={styles.container}>
        <DetailScreenHeader paddingTop={insets.top} onBack={() => goBackOrReplace(router, '/')}
          center={<Text style={styles.navTitle}>NBA 新闻</Text>} />
        <View style={styles.loadingContent}>
          <ActivityIndicator size="large" color={COLORS.accent} />
          <Text style={styles.loadingText}>正在加载新闻...</Text>
        </View>
      </View>
    );
  }

  if (error && !data) {
    return (
      <View style={styles.container}>
        <DetailScreenHeader paddingTop={insets.top} onBack={() => goBackOrReplace(router, '/')}
          center={<Text style={styles.navTitle}>NBA 新闻</Text>} />
        <ErrorState message={error instanceof RateLimitError ? error.message : "无法获取新闻"} onRetry={refetch} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <DetailScreenHeader paddingTop={insets.top} onBack={() => goBackOrReplace(router, '/')}
          center={<Text style={styles.navTitle}>NBA 新闻</Text>} />

      <FlatList
        data={allArticles}
        renderItem={renderNewsArticle}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={onRefresh}
            tintColor={COLORS.accent}
          />
        }
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) {
            fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        ListFooterComponent={() =>
          isFetchingNextPage ? (
            <View style={styles.footerLoader}>
              <ActivityIndicator size="small" color={COLORS.textSecondary} />
            </View>
          ) : (
            <View style={{ height: 40 }} />
          )
        }
        ListEmptyComponent={() =>
          !isLoading && (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyTitle}>暂无新闻</Text>
              <Text style={styles.emptyMessage}>目前没有可显示的新闻。请稍后再试。</Text>
              <TouchableOpacity style={styles.retryButton} onPress={() => refetch()}>
                <Text style={styles.retryText}>刷新</Text>
              </TouchableOpacity>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  navTitle: { color: COLORS.textMain, fontSize: 18, fontWeight: '700' },
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  newsCard: {
    paddingVertical: 16,
    gap: 7,
    borderBottomColor: COLORS.divider,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  publishedTime: { color: COLORS.accent, fontSize: 12, fontWeight: '600' },
  authorName: { flex: 1, color: COLORS.muted, fontSize: 12, fontWeight: '500' },
  mediaImage: {
    height: 180,
    width: '100%',
    borderRadius: 8,
  },
  footerLoader: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  loadingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingBottom: 100,
  },
  loadingText: {
    color: COLORS.textSecondary,
    marginTop: 12,
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  emptyTitle: {
    color: COLORS.textMain,
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  emptyMessage: {
    color: COLORS.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  retryButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: COLORS.accent,
    borderRadius: 12,
  },
  retryText: {
    color: COLORS.textMain,
    fontWeight: '600',
    fontSize: 15,
  },
  articleTitle: {
    fontSize: 17,
    lineHeight: 24,
    fontWeight: '700',
    color: COLORS.textMain,
  },
  articleText: {
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 21,
  },
});
