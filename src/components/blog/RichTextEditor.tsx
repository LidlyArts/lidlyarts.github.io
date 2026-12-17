import { useCallback, useEffect, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TextAlign from '@tiptap/extension-text-align';
import {
  BackgroundColor,
  Color,
  FontFamily,
  FontSize,
  TextStyle,
} from '@tiptap/extension-text-style';
import { Placeholder } from '@tiptap/extensions';
import {
  BLOG_HIGHLIGHT_COLORS,
  BLOG_RTE_EMOJI,
  BLOG_RTE_FONTS,
  BLOG_RTE_SIZES,
  BLOG_TEXT_COLORS,
} from '../../data/constants';
import { sanitizeBlogHtml, sanitizeHref } from '../../lib/sanitize';
import { isValidImageFile } from '../../lib/storage';
import {
  BlogImage,
  type BlogImageAlign,
  type BlogImageSize,
} from './blogImageExtension';

export interface InsertImageRequest {
  id: number;
  src: string;
  alt?: string;
}

interface RichTextEditorProps {
  initialHtml: string;
  resetSignal: number;
  onChange: (html: string, plainText: string, hasInlineImages: boolean) => void;
  onStageInlineFile: (blobUrl: string, file: File) => void;
  insertImageRequest?: InsertImageRequest | null;
  expanded?: boolean;
}

export function RichTextEditor({
  initialHtml,
  resetSignal,
  onChange,
  onStageInlineFile,
  insertImageRequest,
  expanded = false,
}: RichTextEditorProps) {
  const [openPopover, setOpenPopover] = useState<'fore' | 'hilite' | 'emoji' | null>(null);
  const [foreColor, setForeColor] = useState('#2B2620');
  const [hiliteColor, setHiliteColor] = useState('transparent');
  const [wordCount, setWordCount] = useState(0);
  const [charCount, setCharCount] = useState(0);
  const [isDragOver, setIsDragOver] = useState(false);
  const [, setTick] = useState(0);

  const [linkDialogOpen, setLinkDialogOpen] = useState(false);
  const [linkUrlInput, setLinkUrlInput] = useState('https://');
  const [linkTextInput, setLinkTextInput] = useState('');
  const [linkNeedsText, setLinkNeedsText] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const lastInsertReqIdRef = useRef<number>(0);

  const onStageInlineFileRef = useRef(onStageInlineFile);
  const onChangeRef = useRef(onChange);
  const openLinkPromptRef = useRef<() => void>(() => {});
  const insertImageFilesRef = useRef<(files: FileList | File[], dropPos?: number) => void>(() => {});

  useEffect(() => {
    onStageInlineFileRef.current = onStageInlineFile;
    onChangeRef.current = onChange;
  }, [onStageInlineFile, onChange]);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        link: {
          openOnClick: false,
          autolink: true,
          HTMLAttributes: {
            target: '_blank',
            rel: 'noopener noreferrer',
          },
        },
      }),
      TextStyle,
      Color,
      FontFamily,
      FontSize,
      BackgroundColor,
      TextAlign.configure({
        types: ['heading', 'paragraph'],
      }),
      Placeholder.configure({
        placeholder: "What's going on? Write your story, drop in pictures, and format away...",
      }),
      BlogImage,
    ],
    content: initialHtml ? sanitizeBlogHtml(initialHtml, { allowBlobImages: true }) : '',
    editorProps: {
      attributes: {
        class: 'rte-editor rte-content',
        id: 'blogBodyInput',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'Post body',
      },
      handleKeyDown: (_view, event) => {
        if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
          event.preventDefault();
          openLinkPromptRef.current();
          return true;
        }
        return false;
      },
      handleDrop: (view, event) => {
        const files = event.dataTransfer?.files;
        if (!files?.length) return false;
        const hasImage = Array.from(files).some((f) => f.type.startsWith('image/'));
        if (!hasImage) return false;
        event.preventDefault();
        setIsDragOver(false);
        const coords = view.posAtCoords({ left: event.clientX, top: event.clientY });
        insertImageFilesRef.current(files, coords?.pos);
        return true;
      },
      handlePaste: (_view, event) => {
        const files = event.clipboardData?.files;
        if (!files?.length) return false;
        const hasImage = Array.from(files).some((f) => f.type.startsWith('image/'));
        if (!hasImage) return false;
        event.preventDefault();
        insertImageFilesRef.current(files);
        return true;
      },
    },
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText();
      const trimmed = text.trim();
      const html = ed.isEmpty ? '' : ed.getHTML();
      const hasInlineImages = html.includes('<img');
      setWordCount(trimmed ? trimmed.split(/\s+/).length : 0);
      setCharCount(text.length);
      onChangeRef.current(html, trimmed, hasInlineImages);
      setTick((t) => t + 1);
    },
    onSelectionUpdate: () => {
      setTick((t) => t + 1);
    },
  });

  const openLinkPrompt = useCallback(() => {
    if (!editor) return;
    const existingHref = (editor.getAttributes('link').href as string) || '';
    const { from, to } = editor.state.selection;
    setLinkUrlInput(existingHref || 'https://');
    setLinkTextInput('');
    setLinkNeedsText(from === to);
    setLinkDialogOpen(true);
  }, [editor]);

  const insertImageFiles = useCallback(
    (files: FileList | File[], dropPos?: number) => {
      if (!editor) return;
      const validFiles = Array.from(files).filter(isValidImageFile);
      if (!validFiles.length) return;

      if (typeof dropPos === 'number') {
        editor.chain().focus().setTextSelection(dropPos).run();
      } else {
        editor.chain().focus().run();
      }

      for (const file of validFiles) {
        const blobUrl = URL.createObjectURL(file);
        onStageInlineFileRef.current(blobUrl, file);
        editor.commands.insertBlogImage({
          src: blobUrl,
          alt: '',
          caption: '',
          align: 'center',
          size: 'lg',
        });
      }
    },
    [editor]
  );

  useEffect(() => {
    openLinkPromptRef.current = openLinkPrompt;
    insertImageFilesRef.current = insertImageFiles;
  }, [openLinkPrompt, insertImageFiles]);

  useEffect(() => {
    if (!editor) return;
    const clean = initialHtml ? sanitizeBlogHtml(initialHtml, { allowBlobImages: true }) : '';
    editor.commands.setContent(clean, { emitUpdate: false });
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      const text = editor.getText();
      const trimmed = text.trim();
      const html = editor.isEmpty ? '' : editor.getHTML();
      const hasInlineImages = html.includes('<img');
      setWordCount(trimmed ? trimmed.split(/\s+/).length : 0);
      setCharCount(text.length);
      onChangeRef.current(html, trimmed, hasInlineImages);
    });
    return () => {
      cancelled = true;
    };
  }, [editor, resetSignal, initialHtml]);

  useEffect(() => {
    if (!editor || !insertImageRequest) return;
    if (insertImageRequest.id === lastInsertReqIdRef.current) return;
    lastInsertReqIdRef.current = insertImageRequest.id;
    editor
      .chain()
      .focus()
      .insertBlogImage({
        src: insertImageRequest.src,
        alt: insertImageRequest.alt || '',
        caption: '',
        align: 'center',
        size: 'lg',
      })
      .run();
  }, [editor, insertImageRequest]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!(e.target instanceof Element) || !e.target.closest('.rte-group')) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  const applyLink = () => {
    setLinkDialogOpen(false);
    if (!editor) return;
    let url = linkUrlInput.trim();
    if (!url) {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      return;
    }
    if (!/^(https?:|mailto:)/i.test(url)) {
      url = `https://${url}`;
    }
    const safeUrl = sanitizeHref(url);
    if (!safeUrl) return;

    const { from, to } = editor.state.selection;
    if (from === to) {
      const label = linkTextInput.trim() || safeUrl;
      editor
        .chain()
        .focus()
        .insertContent({
          type: 'text',
          text: label,
          marks: [{ type: 'link', attrs: { href: safeUrl, target: '_blank', rel: 'noopener noreferrer' } }],
        })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: safeUrl }).run();
    }
  };

  const activeHeadingValue = editor?.isActive('heading', { level: 1 })
    ? '1'
    : editor?.isActive('heading', { level: 2 })
      ? '2'
      : editor?.isActive('heading', { level: 3 })
        ? '3'
        : 'p';

  const isBlogImageActive = Boolean(editor?.isActive('blogImage'));
  const imgAttrs = isBlogImageActive ? editor?.getAttributes('blogImage') || {} : {};
  const imgAlign: BlogImageAlign = (imgAttrs.align as BlogImageAlign) || 'center';
  const imgSize: BlogImageSize = (imgAttrs.size as BlogImageSize) || 'lg';
  const imgCaption = String(imgAttrs.caption || '');
  const imgAlt = String(imgAttrs.alt || '');
  const readMinutes = Math.max(1, Math.ceil(wordCount / 200));

  return (
    <>
      <div
        className={`rte-wrap${expanded ? ' rte-wrap-expanded' : ''}${isDragOver ? ' rte-wrap-dragover' : ''}`}
        onDragOver={(e) => {
          if (e.dataTransfer?.types?.includes('Files')) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={(e) => {
          if (e.currentTarget === e.target || !e.currentTarget.contains(e.relatedTarget as Node | null)) {
            setIsDragOver(false);
          }
        }}
        onDrop={() => setIsDragOver(false)}
      >
        <div
          className="rte-toolbar"
          id="blogRteToolbar"
          onMouseDown={(e) => {
            if ((e.target as Element).closest('button')) {
              e.preventDefault();
            }
          }}
        >
          <div className="rte-group">
            <button
              type="button"
              className="rte-btn"
              id="rteUndoBtn"
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              disabled={!editor?.can().undo()}
              onClick={() => editor?.chain().focus().undo().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14 4 9l5-5" /><path d="M20 20v-7a4 4 0 0 0-4-4H4" /></svg>
            </button>
            <button
              type="button"
              className="rte-btn"
              id="rteRedoBtn"
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              disabled={!editor?.can().redo()}
              onClick={() => editor?.chain().focus().redo().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 14 20 9l-5-5" /><path d="M4 20v-7a4 4 0 0 1 4-4h12" /></svg>
            </button>
          </div>

          <div className="rte-group">
            <select
              className="rte-select"
              id="rteBlockStyle"
              title="Text style"
              aria-label="Text style"
              value={activeHeadingValue}
              onChange={(e) => {
                if (!editor) return;
                const val = e.target.value;
                if (val === 'p') {
                  editor.chain().focus().setParagraph().run();
                } else {
                  const lvl = Number(val) as 1 | 2 | 3;
                  editor.chain().focus().toggleHeading({ level: lvl }).run();
                }
              }}
            >
              <option value="p">Paragraph</option>
              <option value="1">Heading 1</option>
              <option value="2">Heading 2</option>
              <option value="3">Heading 3</option>
            </select>
            <select
              className="rte-select rte-font-select"
              id="rteFontFamily"
              title="Font family"
              aria-label="Font family"
              value=""
              onChange={(e) => {
                if (!e.target.value || !editor) return;
                editor.chain().focus().setFontFamily(e.target.value).run();
              }}
            >
              <option value="">Font</option>
              {BLOG_RTE_FONTS.map(([val, label]) => (
                <option key={label} value={val}>
                  {label}
                </option>
              ))}
            </select>
            <select
              className="rte-select"
              id="rteFontSize"
              title="Font size"
              aria-label="Font size"
              value=""
              onChange={(e) => {
                if (!e.target.value || !editor) return;
                editor.chain().focus().setFontSize(`${e.target.value}px`).run();
              }}
            >
              <option value="">Size</option>
              {BLOG_RTE_SIZES.map(([px, label]) => (
                <option key={px} value={px}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="rte-group">
            <button
              type="button"
              className={`rte-btn${editor?.isActive('bold') ? ' active' : ''}`}
              title="Bold (Ctrl+B)"
              aria-label="Bold"
              onClick={() => editor?.chain().focus().toggleBold().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4h6a4 4 0 0 1 0 8H6z" /><path d="M6 12h7a4 4 0 0 1 0 8H6z" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('italic') ? ' active' : ''}`}
              title="Italic (Ctrl+I)"
              aria-label="Italic"
              onClick={() => editor?.chain().focus().toggleItalic().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="19" y1="4" x2="10" y2="4" /><line x1="14" y1="20" x2="5" y2="20" /><line x1="15" y1="4" x2="9" y2="20" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('underline') ? ' active' : ''}`}
              title="Underline (Ctrl+U)"
              aria-label="Underline"
              onClick={() => editor?.chain().focus().toggleUnderline().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 4v6a6 6 0 0 0 12 0V4" /><line x1="4" y1="20" x2="20" y2="20" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('strike') ? ' active' : ''}`}
              title="Strikethrough"
              aria-label="Strikethrough"
              onClick={() => editor?.chain().focus().toggleStrike().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16" /><path d="M8 7c0-1.7 1.8-3 4-3s4 1.1 4 2.6c0 1.1-.8 1.9-1.9 2.3" /><path d="M8.6 15c-.4.5-.6 1.1-.6 1.7 0 1.7 1.8 3 4 3s4-1.2 4-3" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('code') ? ' active' : ''}`}
              title="Inline code"
              aria-label="Inline code"
              onClick={() => editor?.chain().focus().toggleCode().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" /></svg>
            </button>
          </div>

          <div className="rte-group">
            <button
              type="button"
              className="rte-btn"
              id="rteForeColorBtn"
              title="Text color"
              aria-label="Text color"
              onClick={() => setOpenPopover((p) => (p === 'fore' ? null : 'fore'))}
            >
              <span className="rte-color-letter">A</span>
              <span className="rte-color-bar" id="rteForeColorBar" style={{ background: foreColor }} />
            </button>
            <div className="rte-popover" id="rteForeColorPopover" style={{ display: openPopover === 'fore' ? 'block' : 'none' }}>
              <div className="rte-swatch-grid" id="rteForeColorSwatches">
                {BLOG_TEXT_COLORS.map(([hex, label]) => (
                  <button
                    key={hex}
                    type="button"
                    className="rte-swatch"
                    style={{ background: hex }}
                    title={label}
                    aria-label={label}
                    onClick={() => {
                      setForeColor(hex);
                      editor?.chain().focus().setColor(hex).run();
                      setOpenPopover(null);
                    }}
                  />
                ))}
              </div>
              <div className="rte-custom-color-row">
                custom
                <input
                  type="color"
                  id="rteForeColorCustom"
                  value={foreColor}
                  onChange={(e) => {
                    setForeColor(e.target.value);
                    editor?.chain().focus().setColor(e.target.value).run();
                  }}
                  onBlur={() => setOpenPopover(null)}
                />
              </div>
            </div>

            <button
              type="button"
              className="rte-btn"
              id="rteHiliteColorBtn"
              title="Highlight color"
              aria-label="Highlight color"
              onClick={() => setOpenPopover((p) => (p === 'hilite' ? null : 'hilite'))}
            >
              <span className="rte-emoji-icon">🖍️</span>
              <span className="rte-color-bar" id="rteHiliteColorBar" style={{ background: hiliteColor }} />
            </button>
            <div className="rte-popover" id="rteHiliteColorPopover" style={{ display: openPopover === 'hilite' ? 'block' : 'none' }}>
              <div className="rte-swatch-grid" id="rteHiliteColorSwatches">
                {BLOG_HIGHLIGHT_COLORS.map(([hex, label]) => (
                  <button
                    key={hex}
                    type="button"
                    className="rte-swatch"
                    style={{ background: hex }}
                    title={label}
                    aria-label={label}
                    onClick={() => {
                      setHiliteColor(hex);
                      editor?.chain().focus().setBackgroundColor(hex).run();
                      setOpenPopover(null);
                    }}
                  />
                ))}
                <button
                  type="button"
                  className="rte-swatch rte-swatch-none"
                  title="No highlight"
                  aria-label="No highlight"
                  onClick={() => {
                    setHiliteColor('transparent');
                    editor?.chain().focus().unsetBackgroundColor().run();
                    setOpenPopover(null);
                  }}
                />
              </div>
              <div className="rte-custom-color-row">
                custom
                <input
                  type="color"
                  id="rteHiliteColorCustom"
                  defaultValue="#FDE9A8"
                  onChange={(e) => {
                    setHiliteColor(e.target.value);
                    editor?.chain().focus().setBackgroundColor(e.target.value).run();
                  }}
                  onBlur={() => setOpenPopover(null)}
                />
              </div>
            </div>
          </div>

          <div className="rte-group">
            <button
              type="button"
              className={`rte-btn${editor?.isActive({ textAlign: 'left' }) ? ' active' : ''}`}
              title="Align left"
              aria-label="Align left"
              onClick={() => editor?.chain().focus().setTextAlign('left').run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="14" y2="12" /><line x1="4" y1="18" x2="17" y2="18" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive({ textAlign: 'center' }) ? ' active' : ''}`}
              title="Align center"
              aria-label="Align center"
              onClick={() => editor?.chain().focus().setTextAlign('center').run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6" /><line x1="7" y1="12" x2="17" y2="12" /><line x1="5.5" y1="18" x2="18.5" y2="18" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive({ textAlign: 'right' }) ? ' active' : ''}`}
              title="Align right"
              aria-label="Align right"
              onClick={() => editor?.chain().focus().setTextAlign('right').run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6" /><line x1="10" y1="12" x2="20" y2="12" /><line x1="7" y1="18" x2="20" y2="18" /></svg>
            </button>
          </div>

          <div className="rte-group">
            <button
              type="button"
              className={`rte-btn${editor?.isActive('bulletList') ? ' active' : ''}`}
              title="Bullet list"
              aria-label="Bullet list"
              onClick={() => editor?.chain().focus().toggleBulletList().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="5" cy="6" r="1.4" fill="currentColor" /><line x1="10" y1="6" x2="20" y2="6" /><circle cx="5" cy="12" r="1.4" fill="currentColor" /><line x1="10" y1="12" x2="20" y2="12" /><circle cx="5" cy="18" r="1.4" fill="currentColor" /><line x1="10" y1="18" x2="20" y2="18" /></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('orderedList') ? ' active' : ''}`}
              title="Numbered list"
              aria-label="Numbered list"
              onClick={() => editor?.chain().focus().toggleOrderedList().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="10" y1="6" x2="20" y2="6" /><line x1="10" y1="12" x2="20" y2="12" /><line x1="10" y1="18" x2="20" y2="18" /><text x="2" y="8.5" fontSize="7" fontFamily="'JetBrains Mono', monospace" fill="currentColor" stroke="none">1</text><text x="2" y="14.5" fontSize="7" fontFamily="'JetBrains Mono', monospace" fill="currentColor" stroke="none">2</text><text x="2" y="20.5" fontSize="7" fontFamily="'JetBrains Mono', monospace" fill="currentColor" stroke="none">3</text></svg>
            </button>
            <button
              type="button"
              className={`rte-btn${editor?.isActive('blockquote') ? ' active' : ''}`}
              id="rteQuoteBtn"
              title="Quote block"
              aria-label="Quote block"
              onClick={() => editor?.chain().focus().toggleBlockquote().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 7c-2.5 0-4 2-4 4.5S4.5 16 7 16c.3 2-1 4-3 5" /><path d="M17 7c-2.5 0-4 2-4 4.5s1.5 4.5 4 4.5c.3 2-1 4-3 5" /></svg>
            </button>
            <button
              type="button"
              className="rte-btn"
              id="rteDividerBtn"
              title="Horizontal divider"
              aria-label="Insert divider"
              onClick={() => editor?.chain().focus().setHorizontalRule().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="3" y1="12" x2="21" y2="12" /></svg>
            </button>
          </div>

          <div className="rte-group">
            <button
              type="button"
              className="rte-btn rte-btn-picture"
              id="rteInsertImageBtn"
              title="Insert picture in post"
              aria-label="Insert picture in post"
              onClick={() => fileInputRef.current?.click()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2" ry="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></svg>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              style={{ display: 'none' }}
              onChange={(e) => {
                if (e.target.files) {
                  insertImageFiles(e.target.files);
                }
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className={`rte-btn${editor?.isActive('link') ? ' active' : ''}`}
              id="rteLinkBtn"
              title="Insert link (Ctrl+K)"
              aria-label="Insert link"
              onClick={openLinkPrompt}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 15 15 9" /><path d="M11 6l1.5-1.5a4 4 0 0 1 5.7 5.7L16.7 11.7" /><path d="M13 18l-1.5 1.5a4 4 0 0 1-5.7-5.7L7.3 12.3" /></svg>
            </button>
            <button
              type="button"
              className="rte-btn"
              id="rteUnlinkBtn"
              title="Remove link"
              aria-label="Remove link"
              onClick={() => editor?.chain().focus().unsetLink().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 15 15 9" /><path d="M11 6l1-1a4 4 0 0 1 5.7 5.7l-1 1" /><path d="M13 18l-1 1a4 4 0 0 1-5.7-5.7l1-1" /><line x1="4" y1="4" x2="20" y2="20" /></svg>
            </button>
            <button
              type="button"
              className="rte-btn"
              id="rteEmojiBtn"
              title="Insert emoji"
              aria-label="Insert emoji"
              onClick={() => setOpenPopover((p) => (p === 'emoji' ? null : 'emoji'))}
            >
              <span className="rte-emoji-icon">😊</span>
            </button>
            <div className="rte-popover rte-emoji-popover" id="rteEmojiPopover" style={{ display: openPopover === 'emoji' ? 'grid' : 'none' }}>
              {BLOG_RTE_EMOJI.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => {
                    editor?.chain().focus().insertContent(em).run();
                    setOpenPopover(null);
                  }}
                >
                  {em}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="rte-btn"
              id="rteClearFormatBtn"
              title="Clear formatting"
              aria-label="Clear formatting"
              onClick={() => editor?.chain().focus().unsetAllMarks().clearNodes().run()}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 7h11" /><path d="M10 7 6 19" /><path d="m14 14 6 6" /><path d="m20 14-6 6" /></svg>
            </button>
          </div>
        </div>

        {isBlogImageActive && (
          <div className="rte-image-bar" id="rteImageBar" role="region" aria-label="Selected picture settings">
            <div className="rte-image-bar-group">
              <span className="rte-image-bar-label">Layout</span>
              {(['left', 'center', 'right', 'full'] as BlogImageAlign[]).map((alignOpt) => (
                <button
                  key={alignOpt}
                  type="button"
                  className={`rte-image-pill${imgAlign === alignOpt ? ' active' : ''}`}
                  onClick={() => editor?.commands.updateBlogImage({ align: alignOpt })}
                >
                  {alignOpt === 'left'
                    ? 'Left (wrap)'
                    : alignOpt === 'right'
                      ? 'Right (wrap)'
                      : alignOpt === 'full'
                        ? 'Full'
                        : 'Center'}
                </button>
              ))}
            </div>

            {imgAlign !== 'full' && (
              <div className="rte-image-bar-group">
                <span className="rte-image-bar-label">Size</span>
                {(['sm', 'md', 'lg'] as BlogImageSize[]).map((sizeOpt) => (
                  <button
                    key={sizeOpt}
                    type="button"
                    className={`rte-image-pill${imgSize === sizeOpt ? ' active' : ''}`}
                    onClick={() => editor?.commands.updateBlogImage({ size: sizeOpt })}
                  >
                    {sizeOpt.toUpperCase()}
                  </button>
                ))}
              </div>
            )}

            <div className="rte-image-bar-inputs">
              <input
                type="text"
                className="rte-image-meta-input"
                placeholder="Add a caption..."
                aria-label="Picture caption"
                value={imgCaption}
                onChange={(e) => editor?.commands.updateBlogImage({ caption: e.target.value })}
              />
              <input
                type="text"
                className="rte-image-meta-input"
                placeholder="Alt text (accessibility)"
                aria-label="Picture alt text"
                value={imgAlt}
                onChange={(e) => editor?.commands.updateBlogImage({ alt: e.target.value })}
              />
              <button
                type="button"
                className="rte-image-remove-btn"
                onClick={() => editor?.chain().focus().deleteSelection().run()}
              >
                Remove
              </button>
            </div>
          </div>
        )}

        <EditorContent editor={editor} />
      </div>

      <div className="rte-footer-row">
        <p className="rte-tip">
          Tip: Drop or paste pictures anywhere in your post &mdash; click any picture to wrap text, resize, or add a caption.
        </p>
        <p className="rte-count" id="blogRteCount">
          {wordCount} {wordCount === 1 ? 'word' : 'words'} &middot; {charCount}{' '}
          {charCount === 1 ? 'char' : 'chars'} &middot; ~{readMinutes} min read
        </p>
      </div>

      {linkDialogOpen && (
        <div
          className="dialog-overlay open"
          role="dialog"
          aria-modal="true"
          aria-label="Insert link"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLinkDialogOpen(false);
          }}
        >
          <div className="dialog-card">
            <label className="field-label" htmlFor="rteLinkUrlField">
              link URL
            </label>
            <input
              id="rteLinkUrlField"
              type="text"
              value={linkUrlInput}
              onChange={(e) => setLinkUrlInput(e.target.value)}
              placeholder="https://"
              autoFocus
            />
            {linkNeedsText && (
              <>
                <label className="field-label" htmlFor="rteLinkTextField">
                  link text
                </label>
                <input
                  id="rteLinkTextField"
                  type="text"
                  value={linkTextInput}
                  onChange={(e) => setLinkTextInput(e.target.value)}
                  placeholder="Optional display text"
                />
              </>
            )}
            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setLinkDialogOpen(false)}
              >
                Cancel
              </button>
              <button type="button" className="btn btn-primary" onClick={applyLink}>
                Apply
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
