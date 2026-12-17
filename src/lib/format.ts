import { BLOG_TAG_COLORS } from '../data/constants';
import type { CoverageKey, PricingConfig, PricingStyleKey } from '../types';

export function assetUrl(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const cleanPath = path.startsWith('/') ? path.slice(1) : path;
  return encodeURI(`${cleanBase}${cleanPath}`);
}

export function formatMoney(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return '$' + (rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(2));
}

export function formatBlogDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export function formatMusicTime(sec: number): string {
  if (!Number.isFinite(sec) || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export function blogExcerpt(text: string, wordCount: number, maxChars: number): string {
  const trimmed = (text || '').trim();
  const words = trimmed.split(/\s+/).filter(Boolean);
  let result = words.length <= wordCount ? trimmed : words.slice(0, wordCount).join(' ') + '…';
  if (result.length > maxChars) {
    result = result.slice(0, maxChars) + '…';
  }
  return result;
}

export function titleFromFilename(filename: string): string {
  let base = (filename || '').replace(/\.[^/.]+$/, '');
  base = base.replace(/[_-]+/g, ' ').trim();
  return base || 'Untitled';
}

export function isSequentialNumberedBatch(files: File[]): boolean {
  return (
    files.length > 1 &&
    files.every((f) => /^\d+$/.test(f.name.replace(/\.[^/.]+$/, '')))
  );
}

export function blogTagColor(tag: string): { color: string; light: string } {
  return BLOG_TAG_COLORS[tag] || { color: '#6E7D5C', light: '#DCE3D1' };
}

const VALID_STYLE_KEYS: PricingStyleKey[] = ['ongezellig', 'own', 'pixel'];
const VALID_COVERAGES: CoverageKey[] = ['full', 'hips', 'bust'];

function isValidPrice(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= 0;
}

export function mergePricingSafely(
  base: PricingConfig,
  fetched: unknown
): PricingConfig {
  if (!fetched || typeof fetched !== 'object') return base;
  const src = fetched as Record<string, unknown>;
  const next: PricingConfig = structuredClone(base);

  for (const styleKey of VALID_STYLE_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(src, styleKey)) continue;
    const rawStyle = src[styleKey];
    if (!rawStyle || typeof rawStyle !== 'object') continue;
    const s = rawStyle as Record<string, unknown>;

    for (const tierKey of ['fullColor', 'lineArt'] as const) {
      if (Object.prototype.hasOwnProperty.call(s, tierKey) && s[tierKey] && typeof s[tierKey] === 'object') {
        const tier = s[tierKey] as Record<string, unknown>;
        for (const cov of VALID_COVERAGES) {
          if (Object.prototype.hasOwnProperty.call(tier, cov) && isValidPrice(tier[cov])) {
            next[styleKey][tierKey][cov] = tier[cov] as number;
          }
        }
      }
    }

    if (Object.prototype.hasOwnProperty.call(s, 'simpleBg') && isValidPrice(s.simpleBg)) {
      next[styleKey].simpleBg = s.simpleBg as number;
    }
    if (Object.prototype.hasOwnProperty.call(s, 'complexBg') && isValidPrice(s.complexBg)) {
      next[styleKey].complexBg = s.complexBg as number;
    }
  }

  return next;
}
