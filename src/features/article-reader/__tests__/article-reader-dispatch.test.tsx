import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import type { ArticleContent } from '@/core/api';

const mockCompanionPlay = jest.fn();
const mockCompanionPause = jest.fn();
const mockGlobalPause = jest.fn();
const mockGlobalPlay = jest.fn();
const mockGetArticleContent = jest.fn<() => Promise<ArticleContent>>();

let mockCompanionPlaying = false;
let mockGlobalPhase: 'idle' | 'playing' | 'paused' = 'playing';

jest.mock('expo-audio', () => ({
  useAudioPlayer: () => ({
    play: mockCompanionPlay,
    pause: mockCompanionPause,
  }),
  useAudioPlayerStatus: () => ({
    playing: mockCompanionPlaying,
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
        'article.dispatchLabel': 'Spoken Dispatch',
        'article.dispatchSummary': 'Editorial brief',
        'article.dispatchVerifiedOfficial': 'Verified official',
        'article.dispatchPullQuote': 'Verified quote',
        'article.dispatchListenClip': 'Listen to original clip',
        'article.dispatchPauseClip': 'Pause original clip',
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
    i18n: { language: 'en' },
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
    item: {
      id: 'pod-1',
      title: 'Active Podcast Episode',
    },
    phase: mockGlobalPhase,
    currentTimeSeconds: 12,
    durationSeconds: 300,
    isBuffering: false,
    pause: mockGlobalPause,
    play: mockGlobalPlay,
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
    isRTL: false,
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

function makeDispatchArticle(
  overrides: Partial<ArticleContent> = {},
): ArticleContent {
  return {
    id: '11111111-1111-4111-8111-111111111111',
    type: 'NEWS',
    format: 'DISPATCH',
    source: 'TIKTOK',
    title: 'Central Bank Interest Rate Update',
    body_text:
      'The central bank held benchmark rates steady while signaling measured liquidity support.',
    excerpt: 'Benchmark rates held steady.',
    author: 'Economy Today',
    source_name: 'Economy Today',
    original_url: buildTestUrl('example.test', 'arabic_econ/video/123'),
    companion_audio_url: buildTestUrl('media.local.test', 'clips/dispatch-1.m4a'),
    companion_audio_duration_sec: 78,
    is_verified_official_source: true,
    source_provenance: {
      platform: 'TIKTOK',
      creator_handle: 'arabic_econ',
      creator_display_name: 'Economy Today',
      original_url: buildTestUrl('example.test', 'arabic_econ/video/123'),
      is_verbatim_transcript: false,
      is_verified_official: true,
      summary_bullets: ['Rates remain unchanged this quarter.'],
      verbatim_pull_quote: 'We remain committed to price stability.',
      quote_verified: true,
    },
    published_at: '2026-12-15T10:00:00Z',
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

describe('ArticleReaderScreen Spoken Dispatch', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCompanionPlaying = false;
    mockGlobalPhase = 'playing';
  });

  it('renders dispatch attribution pill, verified badge, summary bullets, and verified quote', async () => {
    const article = makeDispatchArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByTestId('dispatch-attribution-pill')).toBeTruthy();
    });

    expect(screen.getByText('TikTok · @arabic_econ')).toBeTruthy();
    expect(screen.getByTestId('dispatch-verified-badge')).toBeTruthy();
    expect(screen.getByTestId('dispatch-summary-bullets')).toBeTruthy();
    expect(
      screen.getByText('• Rates remain unchanged this quarter.'),
    ).toBeTruthy();
    expect(screen.getByTestId('dispatch-verified-pull-quote')).toBeTruthy();
    expect(
      screen.getByText('“We remain committed to price stability.”'),
    ).toBeTruthy();
    expect(screen.getByText('Listen to original clip (1:18)')).toBeTruthy();
  });

  it('hides pull-quote callout when quote_verified is false', async () => {
    const article = makeDispatchArticle({
      source_provenance: {
        platform: 'INSTAGRAM',
        creator_handle: 'tech_brief',
        is_verbatim_transcript: false,
        verbatim_pull_quote: 'Unverified hallucinated quote',
        quote_verified: false,
      },
      is_verified_official_source: false,
    });
    mockGetArticleContent.mockResolvedValueOnce(article);

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByTestId('dispatch-attribution-pill')).toBeTruthy();
    });

    expect(screen.getByText('Instagram · @tech_brief')).toBeTruthy();
    expect(screen.queryByTestId('dispatch-verified-pull-quote')).toBeNull();
    expect(screen.queryByTestId('dispatch-verified-badge')).toBeNull();
  });

  it('pauses active global Pods NowPlaying audio before playing companion audio clip', async () => {
    const article = makeDispatchArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);

    const screen = await renderReader(article.id);

    const button = await screen.findByTestId('dispatch-companion-audio-button');
    fireEvent.press(button);

    expect(mockGlobalPause).toHaveBeenCalledTimes(1);
    expect(mockCompanionPlay).toHaveBeenCalledTimes(1);
    expect(mockGlobalPause.mock.invocationCallOrder[0]).toBeLessThan(
      mockCompanionPlay.mock.invocationCallOrder[0]!,
    );
  });
});
