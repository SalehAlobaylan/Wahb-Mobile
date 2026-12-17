import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import React from 'react';

import type { ArticleContent } from '@/core/api';
import { setArticleCoverageContext } from '../article-coverage-context';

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
        'article.perspectivesTitle': `Perspectives (${params?.count ?? 0})`,
        'article.perspectivesSharedAudio': 'Shared audio',
        'article.perspectivesOpenOriginal': 'Open clip',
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

function makeLeadArticle(): ArticleContent {
  return {
    id: '44444444-4444-4444-8444-444444444444',
    type: 'NEWS',
    format: 'ARTICLE',
    source: 'RSS',
    title: 'Central Bank Cuts Policy Rate by 25 bps',
    body_text: 'Full editorial reporting on the central bank rate decision.',
    excerpt: 'Policy rate reduced to support credit growth.',
    author: 'Markets Desk',
    source_name: 'Financial Daily',
    original_url: buildTestUrl('news.local.test', 'central-bank-cut'),
    published_at: '2026-12-16T09:00:00Z',
    is_bookmarked: false,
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

describe('ArticleReaderScreen Story Perspectives Layer', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders collapsed Perspectives (2) drawer and expands to show creator reactions', async () => {
    const article = makeLeadArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);

    setArticleCoverageContext(article.id, {
      storyId: '55555555-5555-4555-8555-555555555555',
      members: [],
      perspectives: [
        {
          id: '66666666-6666-4666-8666-666666666666',
          platform: 'INSTAGRAM',
          creator_handle: 'macro_watch',
          creator_display_name: 'Macro Watch',
          stance_summary: 'Mortgage refinancing demand should pick up next quarter.',
          shared_audio_id: 'aud_991',
          original_url: buildTestUrl('social.local.test', 'reel/1'),
          published_at: '2026-12-16T09:30:00Z',
        },
        {
          id: '77777777-7777-4777-8777-777777777777',
          platform: 'TIKTOK',
          creator_handle: 'sme_founder',
          creator_display_name: 'SME Founder',
          stance_summary: 'Working capital costs remain tight for small exporters.',
          published_at: '2026-12-16T09:45:00Z',
        },
      ],
    });

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByTestId('story-perspectives-section')).toBeTruthy();
    });

    expect(screen.getByText('Perspectives (2)')).toBeTruthy();
    expect(screen.queryByTestId('story-perspectives-list')).toBeNull();

    fireEvent.press(screen.getByTestId('story-perspectives-toggle'));

    await waitFor(() => {
      expect(screen.getByTestId('story-perspectives-list')).toBeTruthy();
    });
    expect(screen.getByText('Macro Watch')).toBeTruthy();
    expect(screen.getByText('Instagram')).toBeTruthy();
    expect(screen.getByText('Shared audio')).toBeTruthy();
    expect(
      screen.getByText('Mortgage refinancing demand should pick up next quarter.'),
    ).toBeTruthy();
    expect(screen.getByText('SME Founder')).toBeTruthy();
    expect(screen.getByText('TikTok')).toBeTruthy();
  });

  it('omits Perspectives drawer when no perspectives are attached', async () => {
    const article = makeLeadArticle();
    mockGetArticleContent.mockResolvedValueOnce(article);
    setArticleCoverageContext(article.id, {
      storyId: '55555555-5555-4555-8555-555555555555',
      members: [],
      perspectives: [],
    });

    const screen = await renderReader(article.id);

    await waitFor(() => {
      expect(screen.getByText('Central Bank Cuts Policy Rate by 25 bps')).toBeTruthy();
    });
    expect(screen.queryByTestId('story-perspectives-section')).toBeNull();
  });
});
