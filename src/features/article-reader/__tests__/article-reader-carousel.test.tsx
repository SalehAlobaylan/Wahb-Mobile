import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import type { ArticleContent } from '@/core/api';

const mockGetArticleContent = jest.fn<() => Promise<ArticleContent>>();

jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({
    play: jest.fn(),
    pause: jest.fn(),
  }),
  useAudioPlayerStatus: () => ({
    playing: false,
    duration: 0,
    currentTime: 0,
    isLoaded: true,
    isBuffering: false,
    didJustFinish: false,
  }),
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-web-browser', () => ({
  openBrowserAsync: jest.fn(),
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

jest.mock('expo-sqlite', () => ({
  useSQLiteContext: () => ({}),
}));

jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: Record<string, unknown>) => {
      const map: Record<string, string> = {
        'article.carouselLabel': 'Slide Explainer',
        'article.carouselSlides': 'Original slides',
        'article.carouselSlideOf': `${params?.current ?? 1} / ${params?.total ?? 1}`,
        'article.carouselPrevSlide': 'Previous slide',
        'article.carouselNextSlide': 'Next slide',
        'article.carouselZoomOpen': 'Zoom slide',
        'article.carouselZoomClose': 'Close zoom',
        'article.dispatchVerifiedOfficial': 'Verified official',
        'article.originalSource': 'Original source',
        'article.readTime': `${params?.count ?? 1} min read`,
        'article.back': 'Back',
        'article.close': 'Close',
        'pods.bookmark': 'Save',
        'pods.removeBookmark': 'Remove from Saved',
        'pods.share': 'Share',
        'moderation.report': 'Report',
      };
      return map[key] ?? key;
    },
    i18n: { language: 'ar' },
  }),
}));

jest.mock('@/core/identity/installation-id', () => ({
  getInstallationId: jest.fn(async () => 'install-test-id'),
}));

jest.mock('@/core/outbox/outbox-provider', () => ({
  useOutbox: () => ({ enqueue: jest.fn() }),
}));

jest.mock('@/features/auth/auth-provider', () => ({
  useAuth: () => ({
    clients: {
      cms: {
        getArticleContent: mockGetArticleContent,
      },
    },
    subject: null,
  }),
}));

jest.mock('@/features/playback/playback-provider', () => ({
  usePlaybackController: () => ({
    item: null,
    phase: 'idle',
    currentTimeSeconds: 0,
    durationSeconds: 0,
    isBuffering: false,
    pause: jest.fn(),
    play: jest.fn(),
  }),
}));

jest.mock('@/features/news/news-now-playing-tile', () => ({
  NewsNowPlayingTile: () => null,
}));

jest.mock('@/features/moderation/report-sheet', () => ({
  ReportSheet: () => null,
}));

jest.mock('@/design/theme', () => ({
  useWahbTheme: () => ({
    theme: {
      background: '#ffffff',
      foreground: '#111111',
      muted: '#f3f4f6',
      mutedForeground: '#6b7280',
      border: '#e5e7eb',
      card: '#f9fafb',
      accent: '#dc2626',
      inverse: '#ffffff',
    },
  }),
}));

jest.mock('@/design/typography', () => ({
  fontForText: () => 'System',
  useWahbTypography: () => ({
    font: () => 'System',
    isRTL: true,
  }),
}));

jest.mock('../article-reader-repository', () => ({
  loadArticleSnapshot: jest.fn(async () => null),
  deleteArticleSnapshot: jest.fn(async () => undefined),
  loadReaderPosition: jest.fn(async () => 0),
  saveArticleSnapshot: jest.fn(async () => undefined),
  saveReaderPosition: jest.fn(async () => undefined),
}));

import { ArticleReaderScreen } from '../article-reader-screen';

function buildTestUrl(host: string, path: string): string {
  return ['https:', '', host, path].join('/');
}

function makeCarouselArticle(
  overrides: Partial<ArticleContent> = {},
): ArticleContent {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    type: 'NEWS',
    format: 'CAROUSEL',
    source: 'INSTAGRAM',
    title: 'Q3 Saudi Tech Funding Breakdown',
    body_text: 'Fallback body text.',
    excerpt: 'Funding rose 12.5% year-over-year.',
    author: 'Riyadh Brief',
    source_name: 'Riyadh Brief',
    original_url: buildTestUrl('example.test', 'p/carousel123'),
    is_verified_official_source: true,
    slide_gallery: [
      {
        index: 0,
        image_url: buildTestUrl('media.local.test', 'slides/s0.jpg'),
        alt_text: 'Slide 1: Total funding reached $4.2B in Q3.',
        ocr_confidence: 0.94,
      },
      {
        index: 1,
        image_url: buildTestUrl('media.local.test', 'slides/s1.jpg'),
        alt_text: 'Slide 2: Fintech led with 12.5% growth.',
        ocr_confidence: 0.91,
      },
    ],
    source_provenance: {
      platform: 'INSTAGRAM',
      creator_handle: 'riyadh_brief',
      creator_display_name: 'Riyadh Brief',
      original_url: buildTestUrl('example.test', 'p/carousel123'),
      is_verified_official: true,
      numeric_fidelity_passed: true,
      ocr_engine: 'paddleocr',
      mean_ocr_confidence: 0.925,
      total_word_count: 68,
      sections: [
        {
          heading: 'Headline Numbers',
          body: 'Total funding reached $4.2B in Q3 across 42 deals.',
          source_slide_indices: [0],
        },
        {
          heading: 'Sector Leaders',
          body: 'Fintech led the quarter with 12.5% growth.',
          source_slide_indices: [1],
        },
      ],
    },
    published_at: '2026-12-16T08:00:00Z',
    is_bookmarked: false,
    ...overrides,
  };
}

async function renderReader(id: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ArticleReaderScreen id={id} />
    </QueryClientProvider>,
  );
}

describe('ArticleReaderScreen Carousel Explainer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders RTL slide gallery, attribution pill, verified badge, and structured sections', async () => {
    const article = makeCarouselArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByTestId('carousel-slide-gallery')).toBeTruthy();
    });

    expect(screen.getByTestId('carousel-attribution-pill')).toBeTruthy();
    expect(screen.getByText('Instagram · @riyadh_brief')).toBeTruthy();
    expect(screen.getByTestId('dispatch-verified-badge')).toBeTruthy();
    expect(screen.getByTestId('carousel-slide-counter')).toHaveTextContent(
      '1 / 2',
    );
    expect(screen.getByTestId('carousel-slide-alt-text')).toHaveTextContent(
      'Slide 1: Total funding reached $4.2B in Q3.',
    );

    expect(screen.getByTestId('carousel-structured-sections')).toBeTruthy();
    expect(screen.getByText('Headline Numbers')).toBeTruthy();
    expect(
      screen.getByText('Total funding reached $4.2B in Q3 across 42 deals.'),
    ).toBeTruthy();
    expect(screen.getByText('Sector Leaders')).toBeTruthy();
    expect(
      screen.getByText('Fintech led the quarter with 12.5% growth.'),
    ).toBeTruthy();
  });

  it('navigates between slides and opens/closes the full-screen zoom modal', async () => {
    const article = makeCarouselArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByTestId('carousel-next-slide')).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId('carousel-next-slide'));

    await waitFor(() => {
      expect(screen.getByTestId('carousel-slide-counter')).toHaveTextContent(
        '2 / 2',
      );
    });
    expect(screen.getByTestId('carousel-slide-alt-text')).toHaveTextContent(
      'Slide 2: Fintech led with 12.5% growth.',
    );

    fireEvent.press(screen.getByTestId('carousel-active-slide'));
    await waitFor(() => {
      expect(screen.getByTestId('carousel-zoom-modal')).toBeTruthy();
    });

    fireEvent.press(screen.getByTestId('carousel-zoom-close'));
    await waitFor(() => {
      expect(screen.queryByTestId('carousel-zoom-close')).toBeNull();
    });
  });
});
