import { useEffect, useMemo, useRef, useState } from 'react';
import { REACTION_TYPES } from '../../data/constants';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { getReactedSet, useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { blogTagColor, formatBlogDate } from '../../lib/format';
import { blogBodyToSafeHtml, sanitizeMediaUrl } from '../../lib/sanitize';
import type { BlogPost, ReactionKey } from '../../types';
import { EditIcon, PinIcon } from '../common/Icons';

interface BlogModalProps {
  post: BlogPost | null;
  isDemo: boolean;
  onClose: () => void;
  onEdit: (post: BlogPost) => void;
}

export function BlogModal({ post, isDemo, onClose, onEdit }: BlogModalProps) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const { ensureFullBlogPostImages, togglePinBlogPost, deleteBlogPost, reactToPost } = useSiteData();
  const [popKey, setPopKey] = useState<ReactionKey | null>(null);
  const [copied, setCopied] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const isOpen = Boolean(post);

  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, () => {
    if (lightboxSrc) setLightboxSrc(null);
    else onClose();
  });

  useEffect(() => {
    if (!post || isDemo || post.images) return;
    ensureFullBlogPostImages(post);
  }, [post, isDemo, ensureFullBlogPostImages]);

  const safeBodyHtml = useMemo(
    () => (post ? blogBodyToSafeHtml(post.body) : ''),
    [post]
  );

  const rawImages = post
    ? post.images && post.images.length
      ? post.images
      : post.thumbnails || []
    : [];
  const safeImages = rawImages
    .map((s) => sanitizeMediaUrl(s, { allowDataImage: true, allowBlob: true }))
    .filter((s): s is string => Boolean(s));

  const reactedSet = post ? getReactedSet(post.id) : new Set<string>();

  const handlePin = async () => {
    if (!post) return;
    onClose();
    const ok = await togglePinBlogPost(post.id);
    if (!ok) {
      await showAlert('Could not update pin state, sorry auntie :<');
    }
  };

  const handleDelete = async () => {
    if (!post) return;
    if (!(await showConfirm('Delete this post?'))) return;
    const ok = await deleteBlogPost(post.id);
    if (!ok) {
      await showAlert('Delete failed, sorry auntie :< try again');
      return;
    }
    onClose();
  };

  const handleReact = async (key: ReactionKey) => {
    if (!post || reactedSet.has(key)) return;
    setPopKey(key);
    window.setTimeout(() => setPopKey((prev) => (prev === key ? null : prev)), 300);
    await reactToPost(post, key);
  };

  return (
    <div
      ref={overlayRef}
      className={`art-modal-overlay${isOpen ? ' open' : ''}`}
      id="blogModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="blogModalTitle"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`art-modal${safeImages.length === 0 ? ' blog-modal-article' : ''}`}>
        <button
          type="button"
          className="art-modal-close"
          id="blogModalClose"
          aria-label="Close"
          onClick={onClose}
        >
          &times;
        </button>
        <div
          className="art-modal-media stacked"
          id="blogModalImageWrap"
          style={{ display: safeImages.length ? '' : 'none' }}
        >
          {safeImages.map((src, i) => (
            <img key={i} className="blog-modal-image-item" src={src} alt="" />
          ))}
        </div>
        <div className="art-modal-body">
          <p
            className="blog-post-pin-label"
            id="blogModalPinLabel"
            style={{ display: post?.pinned ? 'block' : 'none' }}
          >
            PINNED
          </p>
          <h2 className="art-modal-title" id="blogModalTitle">
            {post?.title || 'Untitled'}
          </h2>
          <p className="art-modal-meta" id="blogModalMeta">
            {post ? formatBlogDate(post.created_at) : ''}
          </p>
          <div className="blog-post-tags" id="blogModalTags">
            {(post?.tags || []).map((t) => {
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
          <div
            className="art-modal-text rte-content"
            id="blogModalText"
            onClick={(e) => {
              if (e.target instanceof HTMLImageElement) {
                const safe = sanitizeMediaUrl(e.target.getAttribute('src'), {
                  allowDataImage: true,
                  allowBlob: true,
                });
                if (safe) setLightboxSrc(safe);
              }
            }}
            dangerouslySetInnerHTML={{ __html: safeBodyHtml }}
          />
          <div className="blog-reactions" id="blogModalReactions">
            {post &&
              REACTION_TYPES.map((r) => {
                const count = (post.reactions && post.reactions[r.key]) || 0;
                const active = reactedSet.has(r.key);
                return (
                  <button
                    key={r.key}
                    type="button"
                    className={`blog-reaction-btn${active ? ' active' : ''}${popKey === r.key ? ' pop' : ''}`}
                    disabled={active}
                    aria-label={r.label}
                    onClick={() => handleReact(r.key)}
                  >
                    <span className="blog-reaction-emoji">{r.emoji}</span>
                    <span className="blog-reaction-count">{count}</span>
                  </button>
                );
              })}
          </div>
          {!isDemo && post && (
            <div className="modal-utility-actions">
              <button
                type="button"
                className="btn btn-ghost modal-utility-btn"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                  } catch {
                    // Ignore
                  }
                }}
              >
                {copied ? 'Copied!' : 'Copy link'}
              </button>
            </div>
          )}
          {isAdminAuthed && !isDemo && post && (
            <div
              className="blog-admin-actions"
              id="blogModalAdminActions"
              style={{ display: 'flex', marginTop: 14 }}
            >
              <button
                type="button"
                className="blog-pin-btn blog-icon-btn"
                id="blogModalPinBtn"
                title={post.pinned ? 'Unpin' : 'Pin to top'}
                aria-label={post.pinned ? 'Unpin' : 'Pin to top'}
                onClick={handlePin}
              >
                <PinIcon pinned={!!post.pinned} />
              </button>
              <button
                type="button"
                className="blog-edit-btn blog-icon-btn"
                id="blogModalEditBtn"
                title="Edit"
                aria-label="Edit"
                onClick={() => {
                  onClose();
                  onEdit(post);
                }}
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className="blog-delete-btn"
                id="blogModalDeleteBtn"
                onClick={handleDelete}
              >
                Delete post
              </button>
            </div>
          )}
        </div>
      </div>
      {lightboxSrc && (
        <div
          className="blog-inline-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Expanded picture"
          onClick={() => setLightboxSrc(null)}
        >
          <img src={lightboxSrc} alt="" />
        </div>
      )}
    </div>
  );
}
