import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useSiteData } from '../../context/SiteDataContext';
import { useBodyScrollLock } from '../../hooks/useBodyScrollLock';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { formatBlogDate } from '../../lib/format';
import { sanitizeMediaUrl } from '../../lib/sanitize';
import type { ArchiveVideo } from '../../types';
import { ChevronLeftIcon, ChevronRightIcon, EditIcon } from '../common/Icons';

interface ArchiveVideoModalProps {
  video: ArchiveVideo | null;
  isDemo: boolean;
  canNavigate: boolean;
  onClose: () => void;
  onNavigate: (direction: -1 | 1) => void;
  onEdit: (video: ArchiveVideo) => void;
}

export function ArchiveVideoModal({
  video,
  isDemo,
  canNavigate,
  onClose,
  onNavigate,
  onEdit,
}: ArchiveVideoModalProps) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const { deleteArchiveVideo } = useSiteData();
  const overlayRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [copied, setCopied] = useState(false);
  const isOpen = Boolean(video);

  const handleClose = () => {
    if (videoRef.current) {
      videoRef.current.pause();
    }
    onClose();
  };

  useBodyScrollLock(isOpen);
  useFocusTrap(overlayRef, isOpen, handleClose);

  useEffect(() => {
    if (!isOpen || !canNavigate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onNavigate(-1);
      else if (e.key === 'ArrowRight') onNavigate(1);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [isOpen, canNavigate, onNavigate]);

  const safeVideoUrl = video ? sanitizeMediaUrl(video.video_url) : null;
  const tags = (video?.archive_video_tags || []).map((t) => t.archive_tags.name);

  const handleDelete = async () => {
    if (!video) return;
    if (!(await showConfirm('Delete this video?'))) return;
    const ok = await deleteArchiveVideo(video.id);
    if (!ok) {
      await showAlert('Delete failed, sorry auntie :< try again');
      return;
    }
    handleClose();
  };

  return (
    <div
      ref={overlayRef}
      className={`art-modal-overlay${isOpen ? ' open' : ''}`}
      id="archiveVideoModalOverlay"
      role="dialog"
      aria-modal="true"
      aria-labelledby="archiveVideoModalTitle"
      tabIndex={-1}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <button
        type="button"
        className="art-modal-nav art-modal-nav-prev"
        id="archiveVideoModalPrevBtn"
        aria-label="Previous video"
        onClick={() => onNavigate(-1)}
      >
        <ChevronLeftIcon />
      </button>
      <button
        type="button"
        className="art-modal-nav art-modal-nav-next"
        id="archiveVideoModalNextBtn"
        aria-label="Next video"
        onClick={() => onNavigate(1)}
      >
        <ChevronRightIcon />
      </button>
      <div className="art-modal">
        <button
          type="button"
          className="art-modal-close"
          id="archiveVideoModalClose"
          aria-label="Close"
          onClick={handleClose}
        >
          &times;
        </button>
        <div className="art-modal-media" id="archiveVideoModalMediaWrap">
          {safeVideoUrl ? (
            <video
              ref={videoRef}
              key={safeVideoUrl}
              className="archive-video-player"
              src={safeVideoUrl}
              controls
              preload="metadata"
            />
          ) : (
            <div className="art-modal-placeholder">no video yet</div>
          )}
        </div>
        <div className="art-modal-body">
          <h2 className="art-modal-title" id="archiveVideoModalTitle">
            {video?.title || 'Untitled'}
          </h2>
          <p className="art-modal-meta" id="archiveVideoModalMeta">
            {video ? `Uploaded ${formatBlogDate(video.created_at)}` : ''}
          </p>
          <div className="blog-post-tags" id="archiveVideoModalTags">
            {tags.map((t) => (
              <span key={t} className="blog-post-tag">
                {t}
              </span>
            ))}
          </div>
          <p className="art-modal-text" id="archiveVideoModalText">
            {video?.description || ''}
          </p>
          {!isDemo && video && (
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
          {isAdminAuthed && !isDemo && video && (
            <div
              className="blog-admin-actions"
              id="archiveVideoModalAdminActions"
              style={{ display: 'flex', marginTop: 14 }}
            >
              <button
                type="button"
                className="blog-edit-btn blog-icon-btn"
                id="archiveVideoModalEditBtn"
                title="Edit"
                aria-label="Edit"
                onClick={() => {
                  handleClose();
                  onEdit(video);
                }}
              >
                <EditIcon />
              </button>
              <button
                type="button"
                className="blog-delete-btn"
                id="archiveVideoModalDeleteBtn"
                onClick={handleDelete}
              >
                Delete video
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
