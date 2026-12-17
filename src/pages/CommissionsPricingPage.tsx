import { useEffect } from 'react';
import { useSiteData } from '../context/SiteDataContext';
import { formatMoney } from '../lib/format';
import type { PageId, PricingStyleKey } from '../types';

const STYLE_KEYS: PricingStyleKey[] = ['ongezellig', 'own', 'pixel'];

export function CommissionsPricingPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const { pricing, ensurePricingLoaded } = useSiteData();

  useEffect(() => {
    ensurePricingLoaded();
  }, [ensurePricingLoaded]);

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-commissions-pricing">
      <button
        type="button"
        className="archive-back-link"
        onClick={() => onNavigate('commissions')}
      >
        &larr; Back to Commissions
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Pricing
      </h1>
      <p className="tagline">
        Every style comes in full color or line art, priced by how much of the character is shown.
      </p>
      <div className="price-sheet-grid" id="priceSheetGrid">
        {STYLE_KEYS.map((styleKey) => {
          const style = pricing[styleKey];
          return (
            <div key={styleKey} className="price-sheet-card">
              <h3 className="price-sheet-title">{style.label}</h3>
              {style.aside && <p className="price-sheet-aside">{style.aside}</p>}
              <div className="price-sheet-tier">
                <p className="price-sheet-tier-label">
                  Full color <span className="price-sheet-order">(1st character)</span>
                </p>
                <ul className="price-sheet-list">
                  <li>
                    <span>Full body</span>
                    <span>{formatMoney(style.fullColor.full)}</span>
                  </li>
                  <li>
                    <span>Head to hips</span>
                    <span>{formatMoney(style.fullColor.hips)}</span>
                  </li>
                  <li>
                    <span>Head &amp; bust</span>
                    <span>{formatMoney(style.fullColor.bust)}</span>
                  </li>
                </ul>
              </div>
              <div className="price-sheet-tier">
                <p className="price-sheet-tier-label">
                  Line art <span className="price-sheet-order">(2nd character)</span>
                </p>
                <ul className="price-sheet-list">
                  <li>
                    <span>Full body</span>
                    <span>{formatMoney(style.lineArt.full)}</span>
                  </li>
                  <li>
                    <span>Head to hips</span>
                    <span>{formatMoney(style.lineArt.hips)}</span>
                  </li>
                  <li>
                    <span>Head &amp; bust</span>
                    <span>{formatMoney(style.lineArt.bust)}</span>
                  </li>
                </ul>
              </div>
              <div className="price-sheet-tier">
                <p className="price-sheet-tier-label">
                  Extra details <span className="price-sheet-order">(full color only)</span>
                </p>
                <ul className="price-sheet-list">
                  <li>
                    <span>Single color / gradient / polka dot background (incl. overlapped)</span>
                    <span>+$0</span>
                  </li>
                  <li>
                    <span>Simple drawn background (grass, sky with clouds, trees, etc.)</span>
                    <span>+{formatMoney(style.simpleBg)}</span>
                  </li>
                  <li>
                    <span>Complex background (room with furniture, etc.)</span>
                    <span>+{formatMoney(style.complexBg)}</span>
                  </li>
                </ul>
              </div>
              <p className="price-sheet-extra-char">
                + Extra character: half the price of the original character (so +
                {formatMoney(style.fullColor.full / 2)} full body, +
                {formatMoney(style.fullColor.hips / 2)} head to hips, +
                {formatMoney(style.fullColor.bust / 2)} head &amp; bust)
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
