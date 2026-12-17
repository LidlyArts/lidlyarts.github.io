import DOMPurify from 'dompurify';

const ALLOWED_BLOG_TAGS = [
  'b', 'strong', 'i', 'em', 'u', 's', 'strike',
  'h1', 'h2', 'h3', 'hr', 'code', 'pre',
  'span', 'p', 'div', 'br', 'ul', 'ol', 'li', 'a', 'blockquote',
  'figure', 'figcaption', 'img',
];

const ALLOWED_BLOG_ATTRS = ['style', 'href', 'target', 'rel', 'src', 'alt', 'class'];

const ALLOWED_BLOG_CLASSES = new Set([
  'blog-figure',
  'blog-inline-img',
  'blog-img-left',
  'blog-img-center',
  'blog-img-right',
  'blog-img-full',
  'blog-img-sm',
  'blog-img-md',
  'blog-img-lg',
]);

const ALLOWED_STYLE_PROPS = new Set([
  'color',
  'background-color',
  'font-size',
  'font-family',
  'text-align',
  'font-weight',
  'font-style',
  'text-decoration',
]);

const COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)|transparent|inherit|[a-zA-Z]{3,20})$/;
const FONT_SIZE_RE = /^\d{1,2}(?:\.\d+)?px$/;
const TEXT_ALIGN_RE = /^(left|center|right)$/;
const FONT_WEIGHT_RE = /^(normal|bold|bolder|lighter|[1-9]00)$/;
const FONT_STYLE_RE = /^(normal|italic)$/;
const TEXT_DECORATION_RE = /^(none|underline|line-through|underline line-through|line-through underline)$/;
const FONT_FAMILY_RE = /^[a-zA-Z0-9\s,'"-]{1,120}$/;

function isSafeStyleValue(prop: string, val: string): boolean {
  if (!val || /url\s*\(|expression\s*\(|javascript:|@import|\\|\/\*/i.test(val)) {
    return false;
  }
  switch (prop) {
    case 'color':
    case 'background-color':
      return COLOR_RE.test(val);
    case 'font-size':
      return FONT_SIZE_RE.test(val);
    case 'text-align':
      return TEXT_ALIGN_RE.test(val.toLowerCase());
    case 'font-weight':
      return FONT_WEIGHT_RE.test(val.toLowerCase());
    case 'font-style':
      return FONT_STYLE_RE.test(val.toLowerCase());
    case 'text-decoration':
      return TEXT_DECORATION_RE.test(val.toLowerCase());
    case 'font-family':
      return FONT_FAMILY_RE.test(val);
    default:
      return false;
  }
}

export function sanitizeBlogStyle(styleText: string): string {
  const out: string[] = [];
  for (const rule of (styleText || '').split(';')) {
    const idx = rule.indexOf(':');
    if (idx === -1) continue;
    const prop = rule.slice(0, idx).trim().toLowerCase();
    const val = rule.slice(idx + 1).trim();
    if (!ALLOWED_STYLE_PROPS.has(prop)) continue;
    if (!isSafeStyleValue(prop, val)) continue;
    out.push(`${prop}:${val}`);
  }
  return out.join(';');
}

export function sanitizeHref(raw: string | null | undefined): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:' || parsed.protocol === 'mailto:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeMediaUrl(
  raw: string | null | undefined,
  opts: { allowDataImage?: boolean; allowBlob?: boolean } = {}
): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;

  if (opts.allowDataImage && /^data:image\/(?:png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return trimmed;
  }

  if (opts.allowBlob && trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Relative same-origin asset path (e.g., /images/foo.png, songs/bar.mp3)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.toString();
    }
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeHexColor(color: string | null | undefined): string | undefined {
  if (!color) return undefined;
  const trimmed = color.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : undefined;
}

const blogPurifier = DOMPurify;
let hookInstalled = false;
let currentAllowBlobImages = false;

function filterAllowedBlogClasses(rawClass: string | null): string {
  if (!rawClass) return '';
  return rawClass
    .split(/\s+/)
    .map((c) => c.trim())
    .filter((c) => ALLOWED_BLOG_CLASSES.has(c))
    .join(' ');
}

function ensurePurifyHook(): void {
  if (hookInstalled) return;
  hookInstalled = true;
  blogPurifier.addHook('afterSanitizeAttributes', (node) => {
    if (!(node instanceof Element)) return;

    if (node.hasAttribute('style')) {
      const cleaned = sanitizeBlogStyle(node.getAttribute('style') || '');
      if (cleaned) {
        node.setAttribute('style', cleaned);
      } else {
        node.removeAttribute('style');
      }
    }

    if (node.tagName === 'IMG') {
      const safeSrc = sanitizeMediaUrl(node.getAttribute('src'), {
        allowDataImage: true,
        allowBlob: currentAllowBlobImages,
      });
      if (!safeSrc) {
        const parent = node.parentElement;
        node.remove();
        if (parent?.tagName === 'FIGURE' && !parent.querySelector('img')) {
          parent.remove();
        }
        return;
      }
      node.setAttribute('src', safeSrc);
      const filteredClass = filterAllowedBlogClasses(node.getAttribute('class'));
      if (filteredClass) {
        node.setAttribute('class', filteredClass);
      } else {
        node.removeAttribute('class');
      }
      node.removeAttribute('href');
      node.removeAttribute('target');
      node.removeAttribute('rel');
      return;
    }

    if (node.tagName === 'FIGURE') {
      const filteredClass = filterAllowedBlogClasses(node.getAttribute('class'));
      if (filteredClass) {
        node.setAttribute('class', filteredClass);
      } else {
        node.removeAttribute('class');
      }
      node.removeAttribute('src');
      node.removeAttribute('alt');
      node.removeAttribute('href');
      node.removeAttribute('target');
      node.removeAttribute('rel');
      return;
    }

    node.removeAttribute('src');
    node.removeAttribute('alt');
    node.removeAttribute('class');

    if (node.tagName === 'A') {
      const safeHref = sanitizeHref(node.getAttribute('href'));
      if (safeHref) {
        node.setAttribute('href', safeHref);
        node.setAttribute('target', '_blank');
        node.setAttribute('rel', 'noopener noreferrer');
      } else {
        node.removeAttribute('href');
        node.removeAttribute('target');
        node.removeAttribute('rel');
      }
    } else {
      node.removeAttribute('href');
      node.removeAttribute('target');
      node.removeAttribute('rel');
    }
  });
}

export function sanitizeBlogHtml(
  html: string,
  opts: { allowBlobImages?: boolean } = {}
): string {
  ensurePurifyHook();
  currentAllowBlobImages = Boolean(opts.allowBlobImages);
  try {
    return blogPurifier.sanitize(html || '', {
      ALLOWED_TAGS: ALLOWED_BLOG_TAGS,
      ALLOWED_ATTR: ALLOWED_BLOG_ATTRS,
      ALLOW_DATA_ATTR: false,
      ALLOW_UNKNOWN_PROTOCOLS: false,
      ...(opts.allowBlobImages
        ? {
            ALLOWED_URI_REGEXP:
              /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|sms|cid|xmpp|blob|data):|[^a-z]|[a-z+.-]+(?:[^a-z+.-:]|$))/i,
          }
        : {}),
    });
  } finally {
    currentAllowBlobImages = false;
  }
}

export function extractInlineImageUrls(html: string): string[] {
  const safe = sanitizeBlogHtml(html || '');
  if (!safe || !safe.includes('<img')) return [];
  const doc = new DOMParser().parseFromString(safe, 'text/html');
  const seen = new Set<string>();
  const urls: string[] = [];
  doc.querySelectorAll('img[src]').forEach((img) => {
    const safeUrl = sanitizeMediaUrl(img.getAttribute('src'), { allowDataImage: true });
    if (safeUrl && !seen.has(safeUrl)) {
      seen.add(safeUrl);
      urls.push(safeUrl);
    }
  });
  return urls;
}

function escapePlainText(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function blogBodyToSafeHtml(body: string): string {
  const raw = body || '';
  if (!/<[a-z][^>]*>/i.test(raw)) {
    return escapePlainText(raw).replace(/\n/g, '<br>');
  }
  return sanitizeBlogHtml(raw);
}

export function blogBodyToPlainText(body: string): string {
  const safe = blogBodyToSafeHtml(body);
  const withBreaks = safe
    .replace(/<\/(p|div|li|blockquote|h1|h2|h3|figure|figcaption|pre)>/gi, ' ')
    .replace(/<br\s*\/?>/gi, ' ');
  const doc = new DOMParser().parseFromString(withBreaks, 'text/html');
  const text = doc.body.textContent || '';
  return text.replace(/\s+/g, ' ').trim();
}
