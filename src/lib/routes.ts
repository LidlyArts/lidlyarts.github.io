import type { PageId } from '../types';

export const PAGE_PATHS: Record<PageId, string> = {
  home: '/',
  commissions: '/commissions',
  'commissions-status': '/commissions/status',
  'commissions-faq': '/commissions/faq',
  'commissions-pricing': '/commissions/pricing',
  'commissions-calculator': '/commissions/calculator',
  funcorner: '/fun-corner',
  blog: '/blog',
  ocs: '/ocs',
  archive: '/archive',
  'archive-videos': '/archive/videos',
  'archive-art': '/archive/art',
  admin: '/admin',
};

export function pageIdFromPath(pathname: string): PageId {
  const clean = (pathname || '/').replace(/\/+$/, '') || '/';
  if (clean === '/funcorner') return 'funcorner';
  for (const [id, path] of Object.entries(PAGE_PATHS) as Array<[PageId, string]>) {
    if (path === clean) return id;
  }
  return 'home';
}
