import { COVERAGE_LABELS } from '../data/constants';
import { formatMoney } from './format';
import type { ColorTypeKey, CoverageKey, PricingConfig, PricingStyleKey } from '../types';

export type BackgroundOption = 'none' | 'simple' | 'complex';

export interface QuoteRow {
  label: string;
  amount: number;
}

export interface CommissionQuoteResult {
  rows: QuoteRow[];
  total: number;
  effectiveBg: BackgroundOption;
  isLineArt: boolean;
}

export function calculateCommissionQuote(
  pricing: PricingConfig,
  styleKey: PricingStyleKey,
  colorType: ColorTypeKey,
  coverage: CoverageKey,
  background: BackgroundOption,
  extraChars: Array<{ coverage: CoverageKey }>
): CommissionQuoteResult {
  const isLineArt = colorType === 'lineArt';
  const effectiveBg: BackgroundOption = isLineArt ? 'none' : background;
  const style = pricing[styleKey];

  const basePrice = (cov: CoverageKey) =>
    isLineArt ? style.lineArt[cov] : style.fullColor[cov];

  const rows: QuoteRow[] = [
    {
      label: `${style.label}, ${isLineArt ? 'line art' : 'full color'}, ${COVERAGE_LABELS[coverage]}`,
      amount: basePrice(coverage),
    },
  ];
  let total = rows[0].amount;

  extraChars.forEach((ch, i) => {
    const amount = basePrice(ch.coverage) / 2;
    rows.push({
      label: `Extra character ${i + 2} (${COVERAGE_LABELS[ch.coverage]})`,
      amount,
    });
    total += amount;
  });

  const bgCost =
    effectiveBg === 'simple'
      ? style.simpleBg
      : effectiveBg === 'complex'
        ? style.complexBg
        : 0;
  if (bgCost > 0) {
    rows.push({
      label: `${effectiveBg === 'simple' ? 'Simple' : 'Complex'} background`,
      amount: bgCost,
    });
    total += bgCost;
  }

  return { rows, total, effectiveBg, isLineArt };
}

export function formatQuoteForDm(
  pricing: PricingConfig,
  styleKey: PricingStyleKey,
  colorType: ColorTypeKey,
  coverage: CoverageKey,
  background: BackgroundOption,
  extraChars: Array<{ coverage: CoverageKey }>
): string {
  const quote = calculateCommissionQuote(
    pricing,
    styleKey,
    colorType,
    coverage,
    background,
    extraChars
  );
  const lines = [
    'Hi Lidly! Here is my commission estimate:',
    ...quote.rows.map((r) => `- ${r.label}: ${formatMoney(r.amount)}`),
    `Estimated total: ${formatMoney(quote.total)}`,
  ];
  return lines.join('\n');
}
