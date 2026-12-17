import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { formatBlogDate } from '../../lib/format';
import { sanitizeMediaUrl } from '../../lib/sanitize';
import type { ArchiveArtwork } from '../../types';
import { ChevronLeftIcon, ChevronRightIcon, EditIcon } from '../common/Icons';

interface ArchiveArtworkModalProps {
  artwork: ArchiveArtwork | null;
  isDemo: boolean;
  canNavigate: boolean;
  onClose: () => void;
  onNavigate: (direction: -1 | 1) => void;
  onEdit: (art: ArchiveArtwork) => void;
}

export function ArchiveArtworkModal({
  artwork,
  isDemo,
  canNavigate,
  onClose,
  onNavigate,
  onEdit,
}: ArchiveArtworkModalProps) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const { ensureFullArchiveArtworkImage, deleteArchiveArtwork } = useSiteData();
  const overlayRef = useRef<HTMLDivElement>(null);
  const [zoomedId, setZoomedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const isOpen = Boolean(artwork);
  const zoomed = Boolean(artwork && zoomedId === artwork.id);
  const copied = Boolean(artwork && copiedId === artwork.id);

  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, onClose);

  useEffect(() => {
    if (!artwork || isDemo || artwork.image_data) return;
    ensureFullArchiveArtworkImage(artwork);
  }, [artwork, isDemo, ensureFullArchiveArtworkImage]);

  useEffect(() => {
    if (!isOpen || !canNavigate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onNavigate(-1);
      else if (e.key === 'ArrowRight') onNavigate(1);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, canNavigate, onNavigate]);

  const rawSrc = artwork ? artwork.image_data || artwork.thumbnail_data : null;
  const safeSrc = sanitizeMediaUrl(rawSrc, { allowDataImage: true, allowBlob: true });
  const safeHdSrc = artwork?.image_data
    ? sanitizeMediaUrl(artwork.image_data, { allowDataImage: true, allowBlob: true })
    : null;
  const tags = artwork?.tags || (artwork?.archive_artwork_tags || []).map((t) => t.archive_tags.name);

  const handleDelete = async () => {
    if (!artwork) return;
    if (!(await showConfirm('Delete this artwork?'))) return;
    const ok = await deleteArchiveArtwork(artwork.id);
    if (!ok) {
      await showAlert('Delete failed, sorry auntie :< try again');
      return;
    }
    onClose();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      if (artwork) {
        const targetId = artwork.id;
        setCopiedId(targetId);
        window.setTimeout(() => setCopiedId((prev) => (prev === targetId ? null : prev)), 1600);
      }
    } catch {
      // Ignore
    }
  };

  return (
    <div
      ref={overlayRef}
      className={`art-modal-overlay${isOpen ? ' open' : ''}`}
      id="archiveArtworkModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archiveArtworkModalTitle"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        className="art-modal-nav art-modal-nav-prev"
        id="archiveArtworkModalPrevBtn"
        aria-label="Previous piece"
        onClick={() => onNavigate(-1)}
      >
        <ChevronLeftIcon />
      </button>
      <button
        type="button"
        className="art-modal-nav art-modal-nav-next"
        id="archiveArtworkModalNextBtn"
        aria-label="Next piece"
        onClick={() => onNavigate(1)}
      >
        <ChevronRightIcon />
      </button>
      <div className="art-modal">
        <button
          type="button"
          className="art-modal-close"
          id="archiveArtworkModalClose"
          aria-label="Close"
          onClick={onClose}
        >
          &times;
        </button>
        <div
          className={`art-modal-media${zoomed ? ' zoomed' : ''}`}
          id="archiveArtworkModalImageWrap"
          onClick={() => {
            if (safeSrc && artwork) {
              setZoomedId((prev) => (prev === artwork.id ? null : artwork.id));
            }
          }}
          title={safeSrc ? (zoomed ? 'Click to reset zoom' : 'Click to zoom') : undefined}
        >
          {safeSrc ? (
            <img className="art-modal-image" src={safeSrc} alt={artwork?.alt_text || ''} />
          ) : (
            <div className="art-modal-placeholder">no image yet</div>
          )}
        </div>
        <div className="art-modal-body">
          <h2 className="art-modal-title" id="archiveArtworkModalTitle">
            {artwork?.title || 'Untitled'}
          </h2>
          <p className="art-modal-meta" id="archiveArtworkModalMeta">
            {artwork ? `Uploaded ${formatBlogDate(artwork.created_at)}` : ''}
          </p>
          <div className="blog-post-tags" id="archiveArtworkModalTags">
            {tags.map((t) => (
              <span key={t} className="blog-post-tag">
                {t}
              </span>
            ))}
          </div>
          <p className="art-modal-text" id="archiveArtworkModalText">
            {artwork?.description || ''}
          </p>
          <div className="modal-utility-actions">
            {safeSrc && (
              <button
                type="button"
                className="btn btn-ghost modal-utility-btn"
                onClick={() => {
                  if (artwork) setZoomedId((prev) => (prev === artwork.id ? null : artwork.id));
                }}
              >
                {zoomed ? 'Reset zoom' : 'Zoom'}
              </button>
            )}
            {safeHdSrc && (
              <a
                className="btn btn-ghost modal-utility-btn"
                href={safeHdSrc}
                target="_blank"
                rel="noopener noreferrer"
              >
                Open HD
              </a>
            )}
            {!isDemo && artwork && (
              <button
                type="button"
                className="btn btn-ghost modal-utility-btn"
                onClick={handleCopyLink}
              >
                {copied ? 'Copied!' : 'Copy link'}
              </button>
            )}
          </div>
          {isAdminAuthed && !isDemo && artwork && (
            <div
              className="blog-admin-actions"
              id="archiveArtworkModalAdminActions"
              style={{ display: 'flex', marginTop: 14 }}
            >
              <button
                type="button"
                className="blog-edit-btn blog-icon-btn"
                id="archiveArtworkModalEditBtn"
                title="Edit"
                aria-label="Edit"
                onClick={() => {
                  onClose();
                  onEdit(artwork);
                }}
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className="blog-delete-btn"
                id="archiveArtworkModalDeleteBtn"
                onClick={handleDelete}
              >
                Delete artwork
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
