import { describe, expect, it } from 'vitest';
import {
  blogBodyToPlainText,
  blogBodyToSafeHtml,
  extractInlineImageUrls,
  sanitizeBlogHtml,
  sanitizeBlogStyle,
  sanitizeHexColor,
  sanitizeHref,
  sanitizeMediaUrl,
} from './sanitize';

describe('sanitizeBlogHtml & style sanitization', () => {
  it('strips script, svg, iframe, and event handler attributes', () => {
    const dirty =
      '<p>Hello</p><script>alert(1)</script><svg onload="alert(2)"></svg><img src="x" onerror="alert(3)"><b onclick="evil()">bold</b>';
    const clean = sanitizeBlogHtml(dirty);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('<svg');
    expect(clean).not.toContain('<img');
    expect(clean).not.toContain('onclick');
    expect(clean).not.toContain('onerror');
    expect(clean).toContain('<p>Hello</p>');
    expect(clean).toContain('<b>bold</b>');
  });

  it('strips dangerous links and enforces target/rel on safe links', () => {
    const dirty =
      '<a href="javascript:alert(1)">bad</a> <a href="https://lidlyarts.com">good</a>';
    const clean = sanitizeBlogHtml(dirty);
    expect(clean).not.toContain('javascript:');
    expect(clean).toContain('href="https://lidlyarts.com/"');
    expect(clean).toContain('target="_blank"');
    expect(clean).toContain('rel="noopener noreferrer"');
  });

  it('filters CSS style properties and blocks url()/expression()/escapes', () => {
    expect(sanitizeBlogStyle('color:#A3402F; font-size:18px; position:fixed')).toBe(
      'color:#A3402F;font-size:18px'
    );
    expect(sanitizeBlogStyle('background-color:url(https://evil.com/x.png)')).toBe('');
    expect(sanitizeBlogStyle('color:red /* comment */')).toBe('');
    expect(sanitizeBlogStyle('color:\\72ed')).toBe('');
  });

  it('converts plain text newlines to <br> and escapes HTML in blogBodyToSafeHtml', () => {
    expect(blogBodyToSafeHtml('Line 1\nLine 2 & <3')).toBe('Line 1<br>Line 2 &amp; &lt;3');
    expect(blogBodyToPlainText('<p>Hello <b>world</b></p><p>Next</p>')).toBe('Hello world Next');
    expect(
      blogBodyToPlainText('<h2>Sketchbook</h2><figure class="blog-figure"><figcaption>WIP</figcaption></figure><p>Notes</p>')
    ).toBe('Sketchbook WIP Notes');
  });

  it('preserves headings, hr, code, pre, and safe inline blog figures with whitelisted classes', () => {
    const html =
      '<h1>Title</h1><hr><code>x</code><pre>y</pre><figure class="blog-figure blog-img-left blog-img-md evil-class"><img src="https://kqoohzdzuckaixmbknti.supabase.co/storage/v1/object/public/site-images/blog-inline/a.webp" alt="sketch" class="blog-inline-img bad-cls"><figcaption>Caption</figcaption></figure>';
    const clean = sanitizeBlogHtml(html);
    expect(clean).toContain('<h1>Title</h1>');
    expect(clean).toContain('<hr>');
    expect(clean).toContain('<code>x</code>');
    expect(clean).toContain('<pre>y</pre>');
    expect(clean).toContain('class="blog-figure blog-img-left blog-img-md"');
    expect(clean).not.toContain('evil-class');
    expect(clean).toContain('class="blog-inline-img"');
    expect(clean).not.toContain('bad-cls');
    expect(clean).toContain('<figcaption>Caption</figcaption>');
  });

  it('strips unsafe images, empty figure wrappers, and gates blob: URLs on allowBlobImages', () => {
    const unsafe =
      '<figure class="blog-figure"><img src="http://evil.com/x.png"><figcaption>Bad</figcaption></figure><figure class="blog-figure"><img src="data:image/svg+xml;base64,PHN2Zz4="></figure>';
    const cleanUnsafe = sanitizeBlogHtml(unsafe);
    expect(cleanUnsafe).not.toContain('<img');
    expect(cleanUnsafe).not.toContain('<figure');

    const withBlob = '<figure class="blog-figure"><img src="blob:http://localhost:4173/123" class="blog-inline-img"></figure>';
    expect(sanitizeBlogHtml(withBlob)).not.toContain('blob:');
    expect(sanitizeBlogHtml(withBlob, { allowBlobImages: true })).toContain('blob:http://localhost:4173/123');
  });

  it('extracts deduplicated safe inline image URLs from blog HTML', () => {
    const html =
      '<p>Hi</p><img src="https://kqoohzdzuckaixmbknti.supabase.co/a.webp"><img src="https://kqoohzdzuckaixmbknti.supabase.co/a.webp"><img src="http://evil.com/b.png">';
    expect(extractInlineImageUrls(html)).toEqual([
      'https://kqoohzdzuckaixmbknti.supabase.co/a.webp',
    ]);
  });
});

describe('URL and hex color validators', () => {
  it('validates href protocols', () => {
    expect(sanitizeHref('https://example.com')).toBe('https://example.com/');
    expect(sanitizeHref('mailto:test@example.com')).toBe('mailto:test@example.com');
    expect(sanitizeHref('javascript:alert(1)')).toBeNull();
    expect(sanitizeHref('data:text/html,<script>alert(1)</script>')).toBeNull();
  });

  it('blocks SVG data URIs and javascript in sanitizeMediaUrl', () => {
    expect(sanitizeMediaUrl('https://kqoohzdzuckaixmbknti.supabase.co/storage/v1/x.png')).toBe(
      'https://kqoohzdzuckaixmbknti.supabase.co/storage/v1/x.png'
    );
    expect(sanitizeMediaUrl('/images/fish-1.png')).toBe('/images/fish-1.png');
    expect(sanitizeMediaUrl('data:image/svg+xml;base64,PHN2Zz4=', { allowDataImage: true })).toBeNull();
    expect(sanitizeMediaUrl('data:image/png;base64,iVBORw0KGgo=', { allowDataImage: true })).toBe(
      'data:image/png;base64,iVBORw0KGgo='
    );
    expect(sanitizeMediaUrl('javascript:alert(1)')).toBeNull();
  });

  it('validates 6-digit hex colors', () => {
    expect(sanitizeHexColor('#faf6ec')).toBe('#faf6ec');
    expect(sanitizeHexColor('#fff; background:url(x)')).toBeUndefined();
    expect(sanitizeHexColor('red')).toBeUndefined();
  });
});
