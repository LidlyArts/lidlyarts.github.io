import type { PageId } from '../types';

export function CommissionsPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-commissions">
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Commissions
      </h1>
      <p className="tagline">Pick what you want to see.</p>
      <div className="commissions-landing-grid">
        <button
          type="button"
          className="commissions-landing-card"
          onClick={() => onNavigate('commissions-status')}
        >
          <span className="commissions-landing-icon" aria-hidden="true">
            📌
          </span>
          <p className="commissions-landing-label">Status</p>
          <p className="commissions-landing-desc">Current project, backlog &amp; open slots</p>
        </button>
        <button
          type="button"
          className="commissions-landing-card"
          onClick={() => onNavigate('commissions-faq')}
        >
          <span className="commissions-landing-icon" aria-hidden="true">
            ❓
          </span>
          <p className="commissions-landing-label">FAQ</p>
          <p className="commissions-landing-desc">Answers to what I get asked the most</p>
        </button>
        <button
          type="button"
          className="commissions-landing-card"
          onClick={() => onNavigate('commissions-pricing')}
        >
          <span className="commissions-landing-icon" aria-hidden="true">
            🏷️
          </span>
          <p className="commissions-landing-label">Pricing</p>
          <p className="commissions-landing-desc">Every style, full color &amp; line art</p>
        </button>
        <button
          type="button"
          className="commissions-landing-card"
          onClick={() => onNavigate('commissions-calculator')}
        >
          <span className="commissions-landing-icon" aria-hidden="true">
            🧮
          </span>
          <p className="commissions-landing-label">Calculator</p>
          <p className="commissions-landing-desc">Estimate your price</p>
        </button>
      </div>
    </div>
  );
}
