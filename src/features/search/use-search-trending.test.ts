import { describe, expect, it } from '@jest/globals';
import { searchTrendingResponseSchema } from '@/core/api/schemas';
import {
  FALLBACK_TRENDING_AR,
  FALLBACK_TRENDING_EN,
  resolveTrendingItems,
  selectTrendingLabel,
} from './use-search-trending';

describe('use-search-trending (Plan 05 mobile dynamic trending)', () => {
  it('parses GET /api/v1/search/trending response schema cleanly', () => {
    const parsed = searchTrendingResponseSchema.parse({
      as_of: '2026-12-13T10:00:00Z',
      locale: 'ar',
      items: [
        {
          id: '11111111-1111-1111-1111-111111111111',
          query: 'الذكاء الاصطناعي',
          label_ar: 'الذكاء الاصطناعي',
          label_en: 'Artificial Intelligence',
          origin_badge: 'social_pulse',
          topic_slug: 'ai',
          story_id: null,
          momentum_score: 0.89,
        },
      ],
    });
    expect(parsed.items).toHaveLength(1);
    expect(selectTrendingLabel(parsed.items[0]!, 'ar')).toBe('الذكاء الاصطناعي');
    expect(selectTrendingLabel(parsed.items[0]!, 'en')).toBe('Artificial Intelligence');
  });

  it('prefers live items, falls back to offline cache, then localized defaults', () => {
    const cached = [
      {
        id: 'c1',
        query: 'قمة الرياض',
        label_ar: 'قمة الرياض',
        label_en: 'Riyadh Summit',
        origin_badge: 'story' as const,
        momentum_score: 0.82,
      },
    ];
    expect(resolveTrendingItems(undefined, cached, 'ar')).toEqual(cached);
    expect(resolveTrendingItems([], [], 'ar')).toEqual(FALLBACK_TRENDING_AR);
    expect(resolveTrendingItems([], [], 'en')).toEqual(FALLBACK_TRENDING_EN);
  });
});
