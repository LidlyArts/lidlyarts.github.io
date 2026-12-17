import { describe, expect, it } from 'vitest';
import { DEFAULT_PRICING } from '../data/constants';
import { calculateCommissionQuote, formatQuoteForDm } from './calculator';

describe('calculateCommissionQuote', () => {
  it('computes full-color quote with simple background', () => {
    const result = calculateCommissionQuote(
      DEFAULT_PRICING,
      'own',
      'fullColor',
      'full',
      'simple',
      []
    );
    expect(result.isLineArt).toBe(false);
    expect(result.effectiveBg).toBe('simple');
    expect(result.rows).toEqual([
      { label: 'Own style, full color, full body', amount: 80 },
      { label: 'Simple background', amount: 5 },
    ]);
    expect(result.total).toBe(85);
  });

  it('forces effectiveBg to none when lineArt is selected', () => {
    const result = calculateCommissionQuote(
      DEFAULT_PRICING,
      'ongezellig',
      'lineArt',
      'hips',
      'complex',
      []
    );
    expect(result.isLineArt).toBe(true);
    expect(result.effectiveBg).toBe('none');
    expect(result.rows).toEqual([
      { label: '"Ongezellig" style, line art, head to hips', amount: 25 },
    ]);
    expect(result.total).toBe(25);
  });

  it('adds multiple extra characters at 50% of base price', () => {
    const result = calculateCommissionQuote(
      DEFAULT_PRICING,
      'pixel',
      'fullColor',
      'bust',
      'complex',
      [{ coverage: 'full' }, { coverage: 'hips' }]
    );
    expect(result.rows).toEqual([
      { label: 'Pixel art (sort of), full color, head & bust', amount: 45 },
      { label: 'Extra character 2 (full body)', amount: 30 },
      { label: 'Extra character 3 (head to hips)', amount: 25 },
      { label: 'Complex background', amount: 20 },
    ]);
    expect(result.total).toBe(120);
  });
});

describe('formatQuoteForDm', () => {
  it('formats header, itemized rows, and total', () => {
    const text = formatQuoteForDm(
      DEFAULT_PRICING,
      'own',
      'fullColor',
      'bust',
      'none',
      [{ coverage: 'bust' }]
    );
    expect(text).toBe(
      [
        'Hi Lidly! Here is my commission estimate:',
        '- Own style, full color, head & bust: $65',
        '- Extra character 2 (head & bust): $32.50',
        'Estimated total: $97.50',
      ].join('\n')
    );
  });
});
