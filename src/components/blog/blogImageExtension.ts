import { Node } from '@tiptap/react';

export type BlogImageAlign = 'left' | 'center' | 'right' | 'full';
export type BlogImageSize = 'sm' | 'md' | 'lg' | 'full';

export interface BlogImageAttrs {
  src: string;
  alt?: string;
  caption?: string;
  align?: BlogImageAlign;
  size?: BlogImageSize;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    blogImage: {
      insertBlogImage: (attrs: BlogImageAttrs) => ReturnType;
      updateBlogImage: (attrs: Partial<BlogImageAttrs>) => ReturnType;
    };
  }
}

function parseAlign(el: HTMLElement): BlogImageAlign {
  if (el.classList.contains('blog-img-left')) return 'left';
  if (el.classList.contains('blog-img-right')) return 'right';
  if (el.classList.contains('blog-img-full')) return 'full';
  return 'center';
}

function parseSize(el: HTMLElement): BlogImageSize {
  if (el.classList.contains('blog-img-sm')) return 'sm';
  if (el.classList.contains('blog-img-md')) return 'md';
  if (el.classList.contains('blog-img-full')) return 'full';
  return 'lg';
}

export const BlogImage = Node.create({
  name: 'blogImage',
  group: 'block',
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: '' },
      alt: { default: '' },
      caption: { default: '' },
      align: { default: 'center' as BlogImageAlign },
      size: { default: 'lg' as BlogImageSize },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'figure.blog-figure',
        getAttrs: (dom) => {
          if (!(dom instanceof HTMLElement)) return false;
          const img = dom.querySelector('img');
          const src = img?.getAttribute('src') || '';
          if (!src) return false;
          const alt = img?.getAttribute('alt') || '';
          const caption = dom.querySelector('figcaption')?.textContent || '';
          return {
            src,
            alt,
            caption,
            align: parseAlign(dom),
            size: parseSize(dom),
          };
        },
      },
      {
        tag: 'img[src]',
        getAttrs: (dom) => {
          if (!(dom instanceof HTMLElement)) return false;
          if (dom.closest('figure.blog-figure')) return false;
          const src = dom.getAttribute('src') || '';
          if (!src) return false;
          return {
            src,
            alt: dom.getAttribute('alt') || '',
            caption: '',
            align: 'center' as BlogImageAlign,
            size: 'lg' as BlogImageSize,
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const src = String(HTMLAttributes.src || '');
    const alt = String(HTMLAttributes.alt || '');
    const caption = String(HTMLAttributes.caption || '').trim();
    const align: BlogImageAlign = HTMLAttributes.align || 'center';
    const size: BlogImageSize = align === 'full' ? 'full' : HTMLAttributes.size || 'lg';
    const figureClass = `blog-figure blog-img-${align} blog-img-${size}`;

    if (caption) {
      return [
        'figure',
        { class: figureClass },
        ['img', { src, alt, class: 'blog-inline-img' }],
        ['figcaption', {}, caption],
      ];
    }

    return [
      'figure',
      { class: figureClass },
      ['img', { src, alt, class: 'blog-inline-img' }],
    ];
  },

  addCommands() {
    return {
      insertBlogImage:
        (attrs: BlogImageAttrs) =>
        ({ commands }) => {
          return commands.insertContent([
            {
              type: this.name,
              attrs: {
                src: attrs.src,
                alt: attrs.alt || '',
                caption: attrs.caption || '',
                align: attrs.align || 'center',
                size: attrs.size || 'lg',
              },
            },
            { type: 'paragraph' },
          ]);
        },
      updateBlogImage:
        (attrs: Partial<BlogImageAttrs>) =>
        ({ commands }) => {
          return commands.updateAttributes(this.name, attrs);
        },
    };
  },
});
