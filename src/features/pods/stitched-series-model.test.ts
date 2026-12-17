import { describe, expect, it } from '@jest/globals';
import {
  activeStitchedPart,
  formatActivePartPill,
  normalizeStitchedManifest,
  stitchedChapterTicks,
  stitchedProvenanceLabel,
} from './stitched-series-model';

const TEST_URL_BASE = ['https://', 'example.wahb.test/p/'].join('');

describe('stitched-series-model (Plan 06)', () => {
  const sampleManifest = [
    {
      part_ordinal: 1,
      creator_handle: 'hist_narrator',
      creator_display_name: 'Tariq',
      original_url: `${TEST_URL_BASE}1`,
      start_ms: 0,
      end_ms: 100_000,
    },
    {
      part_ordinal: 2,
      creator_handle: 'hist_narrator',
      creator_display_name: 'Tariq',
      original_url: `${TEST_URL_BASE}2`,
      start_ms: 100_500,
      end_ms: 210_500,
    },
    {
      part_ordinal: 3,
      creator_handle: 'hist_narrator',
      creator_display_name: 'Tariq',
      original_url: `${TEST_URL_BASE}3`,
      start_ms: 211_000,
      end_ms: 301_000,
    },
  ];

  it('normalizes and sorts manifest entries defensively', () => {
    const parts = normalizeStitchedManifest([
      sampleManifest[2],
      { invalid: true },
      sampleManifest[0],
      sampleManifest[1],
    ]);
    expect(parts.map((p) => p.part_ordinal)).toEqual([1, 2, 3]);
    expect(parts[1]!.start_ms).toBe(100_500);
  });

  it('formats provenance badges for stitched_series and multi_voice_briefing', () => {
    const parts = normalizeStitchedManifest(sampleManifest);
    expect(stitchedProvenanceLabel('stitched_series', parts)).toBe(
      'Stitched Series · 3 parts',
    );
    expect(stitchedProvenanceLabel('multi_voice_briefing', parts)).toBe(
      'Multi-Voice Briefing · 3 voices',
    );
    expect(stitchedProvenanceLabel('raw', parts)).toBeNull();
  });

  it('resolves the active part at each 500ms chime boundary', () => {
    const parts = normalizeStitchedManifest(sampleManifest);
    expect(activeStitchedPart(parts, 45)?.part_ordinal).toBe(1);
    expect(activeStitchedPart(parts, 100.6)?.part_ordinal).toBe(2);
    expect(activeStitchedPart(parts, 211.2)?.part_ordinal).toBe(3);

    expect(
      formatActivePartPill('stitched_series', activeStitchedPart(parts, 120), 3),
    ).toBe('Part 2/3 · Tariq');
    expect(
      formatActivePartPill(
        'multi_voice_briefing',
        activeStitchedPart(parts, 220),
        3,
      ),
    ).toBe('Tariq · Voice 3/3');
  });

  it('computes scrubber chapter ticks for interior boundaries only', () => {
    const parts = normalizeStitchedManifest(sampleManifest);
    const ticks = stitchedChapterTicks(parts, 301);
    expect(ticks).toHaveLength(2);
    expect(ticks[0]!.part_ordinal).toBe(2);
    expect(ticks[0]!.percent).toBeCloseTo(33.39, 1);
    expect(ticks[1]!.part_ordinal).toBe(3);
    expect(ticks[1]!.percent).toBeCloseTo(70.1, 1);
  });
});
