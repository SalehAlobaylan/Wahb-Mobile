import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import Storage from 'expo-sqlite/kv-store';

import { useAuth } from '@/features/auth/auth-provider';
import type { SearchTrendingItem } from '@/core/api/schemas';

const CACHE_PREFIX = 'search-trending-cache-v1:';

export const FALLBACK_TRENDING_AR: SearchTrendingItem[] = [
  { id: 'fallback-ar-1', query: 'الذكاء الاصطناعي', label_ar: 'الذكاء الاصطناعي', label_en: 'AI', origin_badge: 'topic', momentum_score: 0.9 },
  { id: 'fallback-ar-2', query: 'السعودية', label_ar: 'السعودية', label_en: 'Saudi Arabia', origin_badge: 'topic', momentum_score: 0.85 },
  { id: 'fallback-ar-3', query: 'بودكاست', label_ar: 'بودكاست', label_en: 'Podcasts', origin_badge: 'topic', momentum_score: 0.8 },
  { id: 'fallback-ar-4', query: 'العلوم', label_ar: 'العلوم', label_en: 'Science', origin_badge: 'topic', momentum_score: 0.75 },
];

export const FALLBACK_TRENDING_EN: SearchTrendingItem[] = [
  { id: 'fallback-en-1', query: 'AI', label_ar: 'الذكاء الاصطناعي', label_en: 'AI', origin_badge: 'topic', momentum_score: 0.9 },
  { id: 'fallback-en-2', query: 'Saudi Arabia', label_ar: 'السعودية', label_en: 'Saudi Arabia', origin_badge: 'topic', momentum_score: 0.85 },
  { id: 'fallback-en-3', query: 'Podcasts', label_ar: 'بودكاست', label_en: 'Podcasts', origin_badge: 'topic', momentum_score: 0.8 },
  { id: 'fallback-en-4', query: 'Science', label_ar: 'العلوم', label_en: 'Science', origin_badge: 'topic', momentum_score: 0.75 },
];

export function selectTrendingLabel(item: SearchTrendingItem, locale: 'ar' | 'en'): string {
  if (locale === 'ar') {
    return item.label_ar?.trim() || item.query;
  }
  return item.label_en?.trim() || item.query;
}

export function resolveTrendingItems(
  liveItems: SearchTrendingItem[] | undefined,
  cachedItems: SearchTrendingItem[],
  locale: 'ar' | 'en',
): SearchTrendingItem[] {
  if (liveItems && liveItems.length > 0) return liveItems;
  if (cachedItems.length > 0) return cachedItems;
  return locale === 'ar' ? FALLBACK_TRENDING_AR : FALLBACK_TRENDING_EN;
}

export function useSearchTrending(rawLocale: string) {
  const locale: 'ar' | 'en' = rawLocale.startsWith('en') ? 'en' : 'ar';
  const { clients } = useAuth();
  const [cached, setCached] = useState<SearchTrendingItem[]>([]);

  useEffect(() => {
    let active = true;
    void Storage.getItem(`${CACHE_PREFIX}${locale}`)
      .then((value) => {
        if (!active || !value) return;
        const parsed = JSON.parse(value) as SearchTrendingItem[];
        if (Array.isArray(parsed)) setCached(parsed);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [locale]);

  const query = useQuery({
    queryKey: ['search-trending', locale],
    queryFn: async ({ signal }) => {
      const res = await clients.cms.getSearchTrending(locale, signal);
      if (res.items.length > 0) {
        void Storage.setItem(`${CACHE_PREFIX}${locale}`, JSON.stringify(res.items)).catch(() => undefined);
      }
      return res;
    },
    staleTime: 5 * 60_000,
    retry: 1,
  });

  const items = resolveTrendingItems(query.data?.items, cached, locale);
  return {
    items,
    locale,
    isLive: Boolean(query.data?.items?.length),
    isLoading: query.isLoading,
  };
}
