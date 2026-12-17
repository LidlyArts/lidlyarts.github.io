import { useCallback, useEffect, useRef, useState } from 'react';
import { BLOG_DRAFT_KEY, BLOG_TAGS } from '../../data/constants';
import { useDialog } from '../../context/DialogContext';
import { useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { blogTagColor, formatBlogDate } from '../../lib/format';
import { sanitizeBlogHtml, sanitizeMediaUrl } from '../../lib/sanitize';
import {
  isValidImageFile,
  makeThumbnailAtUrl,
  resizeFileToStorageUrl,
  uploadBlogInlineImage,
} from '../../lib/storage';
import type { BlogPost } from '../../types';
import { RichTextEditor, type InsertImageRequest } from './RichTextEditor';

interface StagedImage {
  previewUrl: string;
  file?: File;
  remoteUrl?: string;
}

interface BlogComposerProps {
  isAdminAuthed: boolean;
  editingPost: BlogPost | null;
  onDoneEditing: () => void;
}

export function BlogComposer({ isAdminAuthed, editingPost, onDoneEditing }: BlogComposerProps) {
  const { showAlert } = useDialog();
  const { saveBlogPost, ensureFullBlogPostImages } = useSiteData();
  const composerRef = useRef<HTMLDivElement>(null);

  const [title, setTitle] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [stagedImages, setStagedImages] = useState<StagedImage[]>([]);
  const [pinned, setPinned] = useState(false);
  const [initialEditorHtml, setInitialEditorHtml] = useState('');
  const [editorResetSignal, setEditorResetSignal] = useState(0);
  const [draftBannerVisible, setDraftBannerVisible] = useState(false);
  const [draftSavedLabel, setDraftSavedLabel] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveStatusText, setSaveStatusText] = useState('');
  const [mode, setMode] = useState<'write' | 'preview'>('write');
  const [expanded, setExpanded] = useState(false);
  const [hasInlineImages, setHasInlineImages] = useState(false);
  const [previewHtml, setPreviewHtml] = useState('');
  const [insertImageRequest, setInsertImageRequest] = useState<InsertImageRequest | null>(null);

  const bodyHtmlRef = useRef('');
  const bodyPlainRef = useRef('');
  const stagedRef = useRef<StagedImage[]>([]);
  const inlineFilesRef = useRef<Map<string, File>>(new Map());
  const insertReqIdRef = useRef(1);

  useBodyScrollLock(expanded);

  useEffect(() => {
    stagedRef.current = stagedImages;
  }, [stagedImages]);

  useEffect(() => {
    if (!expanded) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.dialog-overlay.open')) {
        setExpanded(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  const revokeStagedBlobs = useCallback((list: StagedImage[]) => {
    list.forEach((item) => {
      if (item.file && item.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(item.previewUrl);
      }
    });
  }, []);

  const revokeInlineBlobs = useCallback(() => {
    inlineFilesRef.current.forEach((_, blobUrl) => {
      if (blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrl);
      }
    });
    inlineFilesRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      revokeStagedBlobs(stagedRef.current);
      revokeInlineBlobs();
    };
  }, [revokeStagedBlobs, revokeInlineBlobs]);

  const clearDraft = useCallback(() => {
    try {
      localStorage.removeItem(BLOG_DRAFT_KEY);
    } catch {
      // Ignore
    }
    setDraftBannerVisible(false);
    setDraftSavedLabel(false);
  }, []);

  const saveDraft = useCallback(
    (nextTitle: string, nextBodyHtml: string, nextTags: string[], nextPinned: boolean) => {
      if (editingPost != null) return;
      try {
        const cleanDraftBody = sanitizeBlogHtml(nextBodyHtml);
        if (!nextTitle.trim() && !cleanDraftBody) {
          localStorage.removeItem(BLOG_DRAFT_KEY);
          setDraftSavedLabel(false);
          return;
        }
        localStorage.setItem(
          BLOG_DRAFT_KEY,
          JSON.stringify({
            title: nextTitle,
            body: cleanDraftBody,
            tags: nextTags.slice(),
            pinned: nextPinned,
          })
        );
        setDraftSavedLabel(true);
      } catch {
        // Ignore
      }
    },
    [editingPost]
  );

  const resetComposer = useCallback(() => {
    revokeStagedBlobs(stagedRef.current);
    revokeInlineBlobs();
    setTitle('');
    setSelectedTags([]);
    setStagedImages([]);
    setPinned(false);
    setInitialEditorHtml('');
    bodyHtmlRef.current = '';
    bodyPlainRef.current = '';
    setPreviewHtml('');
    setHasInlineImages(false);
    setMode('write');
    setExpanded(false);
    setEditorResetSignal((n) => n + 1);
    setDraftBannerVisible(false);
    setDraftSavedLabel(false);
    onDoneEditing();
  }, [onDoneEditing, revokeStagedBlobs, revokeInlineBlobs]);

  useEffect(() => {
    if (!isAdminAuthed || editingPost != null) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      try {
        const raw = localStorage.getItem(BLOG_DRAFT_KEY);
        if (!raw) return;
        const draft = JSON.parse(raw) as {
          title?: string;
          body?: string;
          tags?: string[];
          pinned?: boolean;
        };
        if (!draft || (!draft.title && !draft.body)) return;
        setTitle(draft.title || '');
        const cleanBody = sanitizeBlogHtml(draft.body || '');
        setInitialEditorHtml(cleanBody);
        bodyHtmlRef.current = cleanBody;
        setPreviewHtml(cleanBody);
        setHasInlineImages(cleanBody.includes('<img'));
        setPinned(!!draft.pinned);
        setSelectedTags((draft.tags || []).slice());
        setEditorResetSignal((n) => n + 1);
        setDraftBannerVisible(true);
      } catch {
        // Ignore invalid draft
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isAdminAuthed, editingPost]);

  useEffect(() => {
    if (!editingPost) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      revokeStagedBlobs(stagedRef.current);
      revokeInlineBlobs();
      setDraftBannerVisible(false);
      setDraftSavedLabel(false);
      setMode('write');
      setTitle(editingPost.title || '');
      const cleanBody = sanitizeBlogHtml(editingPost.body || '');
      setInitialEditorHtml(cleanBody);
      bodyHtmlRef.current = cleanBody;
      setPreviewHtml(cleanBody);
      setHasInlineImages(cleanBody.includes('<img'));
      setPinned(!!editingPost.pinned);
      setSelectedTags((editingPost.tags || []).slice());
      const existing = editingPost.images || editingPost.thumbnails || [];
      setStagedImages(existing.map((url) => ({ previewUrl: url, remoteUrl: url })));
      setEditorResetSignal((n) => n + 1);
      composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

      if (!editingPost.images) {
        ensureFullBlogPostImages(editingPost).then((fullImgs) => {
          if (!cancelled && fullImgs) {
            setStagedImages(fullImgs.map((url) => ({ previewUrl: url, remoteUrl: url })));
          }
        });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [editingPost, ensureFullBlogPostImages, revokeStagedBlobs, revokeInlineBlobs]);

  const handleStageInlineFile = useCallback((blobUrl: string, file: File) => {
    inlineFilesRef.current.set(blobUrl, file);
  }, []);

  const handleEditorChange = useCallback(
    (html: string, plain: string, inlineImgs: boolean) => {
      bodyHtmlRef.current = html;
      bodyPlainRef.current = plain;
      setHasInlineImages(inlineImgs);
      saveDraft(title, html, selectedTags, pinned);
    },
    [title, selectedTags, pinned, saveDraft]
  );

  if (!isAdminAuthed) return null;

  const toggleTag = (tag: string) => {
    const next = selectedTags.includes(tag)
      ? selectedTags.filter((t) => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(next);
    saveDraft(title, bodyHtmlRef.current, next, pinned);
  };

  const handleImageSelect = (files: FileList | null) => {
    if (!files?.length) return;
    const additions: StagedImage[] = [];
    for (const file of Array.from(files)) {
      if (!isValidImageFile(file)) continue;
      additions.push({ previewUrl: URL.createObjectURL(file), file });
    }
    if (additions.length) {
      setStagedImages((prev) => [...prev, ...additions]);
    }
  };

  const removeStaged = (idx: number) => {
    setStagedImages((prev) => {
      const target = prev[idx];
      if (target?.file && target.previewUrl.startsWith('blob:')) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== idx);
    });
  };

  const moveStaged = (idx: number, delta: -1 | 1) => {
    setStagedImages((prev) => {
      const target = idx + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = prev.slice();
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const handleInsertGalleryIntoPost = (item: StagedImage) => {
    const src = item.remoteUrl || item.previewUrl;
    if (!src) return;
    if (item.file && src.startsWith('blob:') && !inlineFilesRef.current.has(src)) {
      const clonedFile = item.file;
      inlineFilesRef.current.set(src, clonedFile);
    }
    setMode('write');
    setInsertImageRequest({ id: insertReqIdRef.current++, src, alt: '' });
  };

  const switchMode = (nextMode: 'write' | 'preview') => {
    if (nextMode === 'preview') {
      setPreviewHtml(sanitizeBlogHtml(bodyHtmlRef.current, { allowBlobImages: true }));
    }
    setMode(nextMode);
  };

  const handlePublish = async () => {
    const trimmedTitle = title.trim();
    const bodyPlain = bodyPlainRef.current.trim();
    const rawHtml = bodyHtmlRef.current;

    if (!trimmedTitle || (!bodyPlain && !hasInlineImages && stagedImages.length === 0)) {
      await showAlert('Give the post a title and some text or pictures before publishing, Auntie!!!!');
      return;
    }

    setSaving(true);
    setSaveStatusText('Uploading images...');

    // Upload any staged inline blob: images inside the post body first
    let finalBodyHtml = rawHtml;
    if (rawHtml.includes('blob:')) {
      const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
      const imgs = Array.from(doc.querySelectorAll('img[src^="blob:"]'));
      const blobToRemote = new Map<string, string>();

      for (const img of imgs) {
        const blobSrc = img.getAttribute('src') || '';
        if (!blobSrc) continue;
        let uploaded = blobToRemote.get(blobSrc);
        if (!uploaded) {
          const file =
            inlineFilesRef.current.get(blobSrc) ||
            stagedImages.find((s) => s.previewUrl === blobSrc)?.file;
          if (!file) {
            setSaving(false);
            setSaveStatusText('');
            await showAlert('One of the inline pictures could not be read — please re-insert it and try again :<');
            return;
          }
          const url = await uploadBlogInlineImage(file);
          if (!url) {
            setSaving(false);
            setSaveStatusText('');
            await showAlert('Uploading an inline picture failed, sorry auntie — please try again :<');
            return;
          }
          blobToRemote.set(blobSrc, url);
          uploaded = url;
        }
        img.setAttribute('src', uploaded);
      }
      finalBodyHtml = doc.body.innerHTML;
    }

    const body = sanitizeBlogHtml(finalBodyHtml);

    const uploadedImages: string[] = [];
    const thumbnails: string[] = [];

    for (const item of stagedImages) {
      if (item.file) {
        const fullUrl = await resizeFileToStorageUrl(item.file, 900, 'blog');
        const thumbUrl = await resizeFileToStorageUrl(item.file, 320, 'blog');
        if (fullUrl) {
          uploadedImages.push(fullUrl);
          if (thumbUrl) thumbnails.push(thumbUrl);
        }
      } else if (item.remoteUrl) {
        uploadedImages.push(item.remoteUrl);
        const thumbUrl = await makeThumbnailAtUrl(item.remoteUrl, 320, 'blog');
        if (thumbUrl) thumbnails.push(thumbUrl);
      }
    }

    setSaveStatusText(editingPost ? 'Saving...' : 'Publishing...');
    const ok = await saveBlogPost(
      {
        title: trimmedTitle,
        body,
        tags: selectedTags.slice(),
        images: uploadedImages,
        thumbnails,
        pinned,
      },
      editingPost ? editingPost.id : null
    );
    setSaving(false);
    setSaveStatusText('');

    if (!ok) {
      await showAlert(
        editingPost ? 'Saving changes failed, sorry auntie try again :<' : 'Publishing failed, sorry try again auntie :<'
      );
      return;
    }

    if (!editingPost) {
      clearDraft();
    }
    resetComposer();
  };

  const previewCoverImages = stagedImages
    .map((item) => sanitizeMediaUrl(item.previewUrl, { allowDataImage: true, allowBlob: true }))
    .filter((u): u is string => Boolean(u));

  return (
    <>
      {expanded && (
        <div
          className="blog-composer-backdrop"
          aria-hidden="true"
          onClick={() => setExpanded(false)}
        />
      )}
      <div
        className={`blog-composer${expanded ? ' blog-composer-expanded' : ''}`}
        id="blogComposer"
        ref={composerRef}
        style={{ display: 'block' }}
      >
        <div className="blog-composer-header">
          <div className="blog-composer-header-left">
            <span className="blog-composer-heading">
              {editingPost ? 'Edit blog post' : 'Write a new post'}
            </span>
            {draftSavedLabel && !editingPost && (
              <span className="blog-draft-saved-pill">Draft autosaved</span>
            )}
          </div>
          <div className="blog-composer-header-actions">
            <div className="blog-composer-mode-tabs" role="tablist" aria-label="Composer mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'write'}
                className={`blog-mode-tab${mode === 'write' ? ' active' : ''}`}
                onClick={() => switchMode('write')}
              >
                Write
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'preview'}
                className={`blog-mode-tab${mode === 'preview' ? ' active' : ''}`}
                onClick={() => switchMode('preview')}
              >
                Preview
              </button>
            </div>
            <button
              type="button"
              className="btn btn-ghost blog-expand-btn"
              onClick={() => setExpanded((e) => !e)}
              title={expanded ? 'Exit fullscreen (Esc)' : 'Expand editor'}
            >
              {expanded ? 'Exit fullscreen' : 'Expand'}
            </button>
          </div>
        </div>

        <div style={{ display: mode === 'write' ? 'block' : 'none' }}>
          <label className="field-label" htmlFor="blogTitleInput">
            title
          </label>
          <input
            type="text"
            className="blog-title-input"
            id="blogTitleInput"
            placeholder="Give your post a title..."
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              saveDraft(e.target.value, bodyHtmlRef.current, selectedTags, pinned);
            }}
          />

          <p className="field-label" id="blogTagsLabel" style={{ marginTop: 14 }}>
            tags
          </p>
          <div className="tag-chip-row" id="tagChipRow" role="group" aria-labelledby="blogTagsLabel">
            {BLOG_TAGS.map((tag) => {
              const selected = selectedTags.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  className={`tag-chip${selected ? ' selected' : ''}`}
                  style={{ '--chip-color': blogTagColor(tag).color } as React.CSSProperties}
                  onClick={() => toggleTag(tag)}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          <p className="field-label" style={{ marginTop: 16 }}>
            post (write &amp; add pictures right in the text)
          </p>
          {draftBannerVisible && (
            <div className="rte-draft-banner" id="blogDraftBanner" style={{ display: 'flex' }}>
              <span>What&apos;s going on Auntie? (restored your saved draft)</span>
              <button
                type="button"
                id="blogDraftDiscardBtn"
                onClick={() => {
                  clearDraft();
                  resetComposer();
                }}
              >
                Discard
              </button>
            </div>
          )}

          <RichTextEditor
            initialHtml={initialEditorHtml}
            resetSignal={editorResetSignal}
            onChange={handleEditorChange}
            onStageInlineFile={handleStageInlineFile}
            insertImageRequest={insertImageRequest}
            expanded={expanded}
          />

          <label className="field-label" htmlFor="blogImageInput" style={{ marginTop: 16 }}>
            cover / gallery images (optional &mdash; shown on the feed card &amp; side gallery)
          </label>
          <input
            type="file"
            id="blogImageInput"
            accept="image/*"
            multiple
            onChange={(e) => {
              handleImageSelect(e.target.files);
              e.target.value = '';
            }}
          />
          <div className="blog-image-preview-grid" id="blogImagePreviewGrid">
            {stagedImages.map((item, i) => {
              const safe = sanitizeMediaUrl(item.previewUrl, { allowDataImage: true, allowBlob: true });
              if (!safe) return null;
              return (
                <div key={`${item.previewUrl}-${i}`} className="blog-image-preview-item">
                  <img src={safe} alt="" />
                  {stagedImages.length > 1 && (
                    <div className="preview-reorder-btns">
                      <button
                        type="button"
                        aria-label="Move image left"
                        disabled={i === 0}
                        onClick={() => moveStaged(i, -1)}
                      >
                        &larr;
                      </button>
                      <button
                        type="button"
                        aria-label="Move image right"
                        disabled={i === stagedImages.length - 1}
                        onClick={() => moveStaged(i, 1)}
                      >
                        &rarr;
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="blog-preview-insert-btn"
                    title="Insert this image into the post text"
                    onClick={() => handleInsertGalleryIntoPost(item)}
                  >
                    + text
                  </button>
                  <button
                    type="button"
                    className="blog-image-preview-remove"
                    aria-label="Remove image"
                    onClick={() => removeStaged(i)}
                  >
                    &times;
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {mode === 'preview' && (
          <div className="blog-preview-pane" aria-label="Live post preview">
            {pinned && <p className="blog-post-pin-label">PINNED</p>}
            <h2 className="art-modal-title">{title.trim() || 'Untitled post'}</h2>
            <p className="art-modal-meta">
              {formatBlogDate(editingPost?.created_at || new Date().toISOString())}
            </p>
            {selectedTags.length > 0 && (
              <div className="blog-post-tags">
                {selectedTags.map((t) => {
                  const tc = blogTagColor(t);
                  return (
                    <span
                      key={t}
                      className="blog-post-tag"
                      style={{ background: tc.light, color: tc.color }}
                    >
                      {t}
                    </span>
                  );
                })}
              </div>
            )}
            {previewCoverImages.length > 0 && (
              <div className="blog-preview-cover-strip">
                {previewCoverImages.map((src, idx) => (
                  <img key={idx} src={src} alt="" />
                ))}
              </div>
            )}
            {previewHtml ? (
              <div
                className="art-modal-text rte-content"
                dangerouslySetInnerHTML={{ __html: previewHtml }}
              />
            ) : (
              <p className="tagline" style={{ marginTop: 12 }}>
                Nothing written yet — switch to Write to start composing!
              </p>
            )}
          </div>
        )}

        <div className="blog-composer-footer">
          <label className="pin-checkbox">
            <input
              type="checkbox"
              id="blogPinnedInput"
              checked={pinned}
              onChange={(e) => {
                setPinned(e.target.checked);
                saveDraft(title, bodyHtmlRef.current, selectedTags, e.target.checked);
              }}
            />{' '}
            Pin this post to the top
          </label>

          <div className="blog-composer-submit-row">
            <button
              type="button"
              className="btn btn-primary"
              id="publishBlogBtn"
              disabled={saving}
              onClick={handlePublish}
            >
              {saving
                ? saveStatusText || (editingPost ? 'Saving...' : 'Publishing...')
                : editingPost
                  ? 'Save changes'
                  : 'Publish post'}
            </button>
            {editingPost && (
              <button
                type="button"
                className="btn btn-ghost"
                id="cancelEditBlogBtn"
                onClick={resetComposer}
              >
                Cancel editing
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
