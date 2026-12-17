import { useEffect, useState } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { calculateCommissionQuote, formatQuoteForDm, type BackgroundOption } from '../lib/calculator';
import { formatMoney } from '../lib/format';
import type { ColorTypeKey, CoverageKey, PageId, PricingStyleKey } from '../types';

export function CommissionsCalculatorPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const { pricing, ensurePricingLoaded } = useSiteData();
  const [styleKey, setStyleKey] = useState<PricingStyleKey>('ongezellig');
  const [colorType, setColorType] = useState<ColorTypeKey>('fullColor');
  const [coverage, setCoverage] = useState<CoverageKey>('full');
  const [background, setBackground] = useState<BackgroundOption>('none');
  const [extraChars, setExtraChars] = useState<Array<{ coverage: CoverageKey }>>([]);
  const [copiedQuote, setCopiedQuote] = useState(false);

  useEffect(() => {
    ensurePricingLoaded();
  }, [ensurePricingLoaded]);

  const { rows, total, effectiveBg, isLineArt } = calculateCommissionQuote(
    pricing,
    styleKey,
    colorType,
    coverage,
    background,
    extraChars
  );

  const handleCopyQuote = async () => {
    const text = formatQuoteForDm(
      pricing,
      styleKey,
      colorType,
      coverage,
      background,
      extraChars
    );
    try {
      await navigator.clipboard.writeText(text);
      setCopiedQuote(true);
      window.setTimeout(() => setCopiedQuote(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-commissions-calculator">
      <button
        type="button"
        className="archive-back-link"
        onClick={() => onNavigate('commissions')}
      >
        &larr; Back to Commissions
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Calculate your commission price
      </h1>
      <p className="tagline">
        A rough, just-for-fun estimate, not a formal quote.{' '}
        <a href="https://x.com/LidlyArts" target="_blank" rel="noopener noreferrer">
          Message me
        </a>{' '}
        to confirm the real price!
      </p>
      <div className="calc-card">
        <div className="calc-row">
          <label className="field-label" htmlFor="calcStyle">
            Style
          </label>
          <select
            id="calcStyle"
            className="blog-filter-select calc-select"
            value={styleKey}
            onChange={(e) => setStyleKey(e.target.value as PricingStyleKey)}
          >
            <option value="ongezellig">&quot;Ongezellig&quot; style</option>
            <option value="own">Own style</option>
            <option value="pixel">Pixel art (sort of)</option>
          </select>
        </div>

        <div className="calc-row">
          <label className="field-label" htmlFor="calcColorType">
            Color type
          </label>
          <select
            id="calcColorType"
            className="blog-filter-select calc-select"
            value={colorType}
            onChange={(e) => {
              const next = e.target.value as ColorTypeKey;
              setColorType(next);
              if (next === 'lineArt') setBackground('none');
            }}
          >
            <option value="fullColor">Full color</option>
            <option value="lineArt">Line art</option>
          </select>
        </div>

        <div className="calc-row">
          <label className="field-label" htmlFor="calcCoverage">
            Coverage
          </label>
          <select
            id="calcCoverage"
            className="blog-filter-select calc-select"
            value={coverage}
            onChange={(e) => setCoverage(e.target.value as CoverageKey)}
          >
            <option value="full">Full body</option>
            <option value="hips">Head to hips</option>
            <option value="bust">Head &amp; bust</option>
          </select>
        </div>

        <div className="calc-row">
          <label className="field-label" htmlFor="calcBackground">
            Background
          </label>
          <select
            id="calcBackground"
            className="blog-filter-select calc-select"
            value={effectiveBg}
            onChange={(e) => setBackground(e.target.value as BackgroundOption)}
          >
            <option value="none">Single color / gradient / polka dot (+$0)</option>
            <option value="simple" disabled={isLineArt}>
              Simple drawn background
            </option>
            <option value="complex" disabled={isLineArt}>
              Complex background
            </option>
          </select>
          {isLineArt && (
            <p className="calc-hint" id="calcBackgroundHint" style={{ display: 'block' }}>
              Detailed backgrounds are a full color only service &mdash; line art pieces can still get a flat/gradient/pattern backdrop at no extra cost.
            </p>
          )}
        </div>

        <div className="calc-extra-characters" id="calcExtraCharacters">
          {extraChars.map((ch, i) => (
            <div key={i} className="calc-extra-character-row">
              <span className="calc-extra-character-label">Character {i + 2}</span>
              <select
                className="blog-filter-select calc-extra-coverage"
                value={ch.coverage}
                onChange={(e) =>
                  setExtraChars((prev) =>
                    prev.map((row, idx) =>
                      idx === i ? { coverage: e.target.value as CoverageKey } : row
                    )
                  )
                }
              >
                <option value="full">Full body</option>
                <option value="hips">Head to hips</option>
                <option value="bust">Head &amp; bust</option>
              </select>
              <button
                type="button"
                className="calc-remove-character-btn"
                aria-label="Remove character"
                onClick={() => setExtraChars((prev) => prev.filter((_, idx) => idx !== i))}
              >
                &times;
              </button>
            </div>
          ))}
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          id="calcAddCharacterBtn"
          onClick={() => setExtraChars((prev) => [...prev, { coverage: 'full' }])}
        >
          + Add another character
        </button>

        <div className="calc-total-strip">
          <div className="calc-breakdown" id="calcBreakdown">
            {rows.map((row, i) => (
              <div key={i} className="calc-breakdown-row">
                <span>{row.label}</span>
                <span>{formatMoney(row.amount)}</span>
              </div>
            ))}
          </div>
          <div className="calc-total">
            <span>Estimated total</span>
            <span className="calc-total-num" id="calcTotalNum">
              {formatMoney(total)}
            </span>
          </div>
          <div className="calc-copy-row">
            <button
              type="button"
              className="btn btn-primary"
              id="calcCopyQuoteBtn"
              onClick={handleCopyQuote}
            >
              {copiedQuote ? 'Copied!' : 'Copy quote for DM'}
            </button>
          </div>
        </div>
        <p className="calc-disclaimer">
          Estimate only! Prices can be a little negotiable (see the FAQ above) and anything unusual I haven&apos;t accounted for here may change the final price.
        </p>
      </div>
    </div>
  );
}
