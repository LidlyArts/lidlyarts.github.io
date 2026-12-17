import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING } from '../data/constants';
import { calculateCommissionQuote, formatQuoteForDm } from './calculator';
import {
  blogExcerpt,
  formatMoney,
  isSequentialNumberedBatch,
  mergePricingSafely,
  titleFromFilename,
} from './format';

describe('format helpers', () => {
  it('formats money cleanly', () => {
    expect(formatMoney(50)).toBe('$50');
    expect(formatMoney(12.5)).toBe('$12.50');
  });

  it('creates excerpts within word and char limits', () => {
    expect(blogExcerpt('one two three four five', 3, 100)).toBe('one two three…');
    expect(blogExcerpt('hello', 10, 3)).toBe('hel…');
  });

  it('parses filenames and sequential batches', () => {
    expect(titleFromFilename('cool_comic-01.png')).toBe('cool comic 01');
    const f1 = new File(['a'], '1.png', { type: 'image/png' });
    const f2 = new File(['b'], '2.png', { type: 'image/png' });
    const f3 = new File(['c'], 'cover.png', { type: 'image/png' });
    expect(isSequentialNumberedBatch([f1, f2])).toBe(true);
    expect(isSequentialNumberedBatch([f1, f3])).toBe(false);
  });

  it('merges pricing safely without prototype pollution or invalid numbers', () => {
    const malicious = JSON.parse(
      '{"__proto__":{"polluted":true},"ongezellig":{"fullColor":{"full":99,"hips":-5,"bust":"NaN"},"simpleBg":12}}'
    );
    const merged = mergePricingSafely(DEFAULT_PRICING, malicious);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(merged.ongezellig.fullColor.full).toBe(99);
    expect(merged.ongezellig.fullColor.hips).toBe(DEFAULT_PRICING.ongezellig.fullColor.hips);
    expect(merged.ongezellig.fullColor.bust).toBe(DEFAULT_PRICING.ongezellig.fullColor.bust);
    expect(merged.ongezellig.simpleBg).toBe(12);
  });
});

describe('commission calculator', () => {
  it('computes totals and disables detailed backgrounds for line art', () => {
    const full = calculateCommissionQuote(
      DEFAULT_PRICING,
      'own',
      'fullColor',
      'hips',
      'complex',
      [{ coverage: 'full' }]
    );
    expect(full.total).toBe(70 + 80 / 2 + 10);
    expect(full.isLineArt).toBe(false);

    const line = calculateCommissionQuote(
      DEFAULT_PRICING,
      'own',
      'lineArt',
      'full',
      'complex',
      []
    );
    expect(line.effectiveBg).toBe('none');
    expect(line.total).toBe(50);

    const dm = formatQuoteForDm(DEFAULT_PRICING, 'ongezellig', 'fullColor', 'full', 'simple', []);
    expect(dm).toContain('Estimated total: $55');
  });
});
