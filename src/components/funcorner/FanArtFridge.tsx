import { useEffect, useRef, useState } from 'react';
import {
  FRIDGE_LIFTS,
  FRIDGE_MAGNET_COLORS,
  FRIDGE_ROTATIONS,
} from '../../data/constants';
import { useAuth } from '../../context/AuthContext';
import { useDialog } from '../../context/DialogContext';
import { useSiteData } from '../../context/SiteDataContext';
import { sanitizeMediaUrl } from '../../lib/sanitize';
import { isValidImageFile, resizeFileToStorageUrl } from '../../lib/storage';
import type { FanArtPiece } from '../../types';

export function FanArtFridge() {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const { fanArt, fanArtLoading, ensureFanArtLoaded, saveFanArt, deleteFanArt } = useSiteData();
  const composerRef = useRef<HTMLDivElement>(null);
  const blobUrlRef = useRef<string | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [credit, setCredit] = useState('');
  const [altText, setAltText] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ensureFanArtLoaded();
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, [ensureFanArtLoaded]);

  const clearBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  const resetComposer = () => {
    clearBlob();
    setCredit('');
    setAltText('');
    setPendingFile(null);
    setImageUrl(null);
    setEditingId(null);
  };

  const handleFileChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isValidImageFile(file)) {
      await showAlert('Please choose a valid PNG, JPG, WebP, or GIF image (max 25MB).');
      return;
    }
    clearBlob();
    const preview = URL.createObjectURL(file);
    blobUrlRef.current = preview;
    setPendingFile(file);
    setImageUrl(preview);
  };

  const handlePublish = async () => {
    if (!imageUrl && !pendingFile) {
      await showAlert('Add an image before pinning it up, auntie!!!');
      return;
    }
    setSaving(true);
    let finalUrl = imageUrl;
    if (pendingFile) {
      finalUrl = await resizeFileToStorageUrl(pendingFile, 700, 'fan-art');
    }
    if (!finalUrl) {
      setSaving(false);
      await showAlert('Image upload failed, sorry auntie :< try again');
      return;
    }
    const ok = await saveFanArt(
      { image_url: finalUrl, credit: credit.trim(), alt_text: altText.trim() },
      editingId
    );
    setSaving(false);
    if (!ok) {
      await showAlert(editingId != null ? 'Saving changes failed' : 'Saving failed, sorry auntie :< try again');
      return;
    }
    resetComposer();
  };

  const startEdit = (piece: FanArtPiece) => {
    clearBlob();
    setPendingFile(null);
    setEditingId(piece.id);
    setCredit(piece.credit || '');
    setAltText(piece.alt_text || '');
    setImageUrl(piece.image_url || null);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleDelete = async (id: number) => {
    if (!(await showConfirm('Take this down off the fridge?'))) return;
    const ok = await deleteFanArt(id);
    if (!ok) {
      await showAlert('Delete failed, sorry auntie :< try again');
      return;
    }
    if (editingId === id) resetComposer();
  };

  const safePreview = sanitizeMediaUrl(imageUrl, { allowDataImage: true, allowBlob: true });

  return (
    <>
      <h2 className="fanart-heading" aria-label="Fan Art" style={{ marginTop: 48 }}>
        <span className="fa-letter fa-c1" aria-hidden="true">F</span>
        <span className="fa-letter fa-c2" aria-hidden="true">A</span>
        <span className="fa-letter fa-c3" aria-hidden="true">N</span>
        <span className="fa-letter fa-gap" aria-hidden="true" />
        <span className="fa-letter fa-c4" aria-hidden="true">A</span>
        <span className="fa-letter fa-c5" aria-hidden="true">R</span>
        <span className="fa-letter fa-c6" aria-hidden="true">T</span>
      </h2>
      <p className="tagline" style={{ marginBottom: 20 }}>
        OC artworks! Put up on the fridge of infinity, where I can see it every day.
      </p>

      {isAdminAuthed && (
        <div className="fanart-composer" id="fanartComposer" ref={composerRef} style={{ display: 'block' }}>
          <label className="field-label" htmlFor="fanartImageInput">
            add fan art
          </label>
          <input
            type="file"
            id="fanartImageInput"
            accept="image/*"
            onChange={(e) => {
              handleFileChange(e.target.files);
              e.target.value = '';
            }}
          />
          {safePreview && (
            <div id="fanartImagePreviewWrap" style={{ display: 'block' }}>
              <img id="fanartImagePreview" className="blog-image-preview" src={safePreview} alt="Preview" />
              <button
                type="button"
                className="btn btn-ghost"
                id="removeFanartImage"
                onClick={() => {
                  clearBlob();
                  setPendingFile(null);
                  setImageUrl(null);
                }}
              >
                Remove image
              </button>
            </div>
          )}
          <label className="field-label" htmlFor="fanartCreditInput" style={{ marginTop: 14 }}>
            credit (optional)
          </label>
          <input
            type="text"
            id="fanartCreditInput"
            placeholder="Artist name or @handle"
            value={credit}
            onChange={(e) => setCredit(e.target.value)}
          />
          <label className="field-label" htmlFor="fanartAltInput" style={{ marginTop: 14 }}>
            alt text (optional)
          </label>
          <input
            type="text"
            id="fanartAltInput"
            placeholder="Short description of what is in the fan art"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
          />
          <button
            type="button"
            className="btn btn-primary"
            id="publishFanartBtn"
            style={{ marginTop: 14 }}
            disabled={saving}
            onClick={handlePublish}
          >
            {saving ? 'Saving...' : editingId != null ? 'Save changes' : 'Pin to fridge'}
          </button>
          {editingId != null && (
            <button
              type="button"
              className="btn btn-ghost"
              id="cancelEditFanartBtn"
              style={{ marginTop: 14, display: 'inline-block' }}
              onClick={resetComposer}
            >
              Cancel edit
            </button>
          )}
        </div>
      )}

      <div className="fridge">
        <div className="fridge-handle" />
        <div className="fridge-photos" id="fanartGallery">
          {!fanArt.length && fanArtLoading ? (
            <div className="loading-bar-wrap">
              <p className="loading-bar-label">Loading the fridge...</p>
              <div className="loading-bar-track">
                <div className="loading-bar-fill" />
              </div>
            </div>
          ) : !fanArt.length ? (
            <p className="fridge-empty">Nothing pinned up yet, check back soon!</p>
          ) : (
            fanArt.map((piece, i) => {
              const rot = FRIDGE_ROTATIONS[i % FRIDGE_ROTATIONS.length];
              const lift = FRIDGE_LIFTS[i % FRIDGE_LIFTS.length];
              const magnetColor = FRIDGE_MAGNET_COLORS[i % FRIDGE_MAGNET_COLORS.length];
              const safeImg = sanitizeMediaUrl(piece.image_url, { allowDataImage: true, allowBlob: true });
              const alt = piece.alt_text || (piece.credit ? `Fan art by ${piece.credit}` : 'Fan art');
              return (
                <div
                  key={piece.id}
                  className="fridge-photo"
                  style={{ '--rot': `${rot}deg`, '--ty': `${lift}px` } as React.CSSProperties}
                >
                  <div
                    className="fridge-magnet"
                    style={{ '--magnet-color': magnetColor } as React.CSSProperties}
                  />
                  {isAdminAuthed && (
                    <>
                      <button
                        type="button"
                        className="fridge-photo-edit"
                        title="Edit"
                        aria-label="Edit"
                        onClick={() => startEdit(piece)}
                      >
                        &#9998;
                      </button>
                      <button
                        type="button"
                        className="fridge-photo-delete"
                        title="Delete"
                        aria-label="Delete"
                        onClick={() => handleDelete(piece.id)}
                      >
                        &times;
                      </button>
                    </>
                  )}
                  {safeImg && (
                    <img
                      src={safeImg}
                      alt={alt}
                      loading="lazy"
                      decoding="async"
                    />
                  )}
                  {piece.credit && <p className="fridge-photo-credit">by {piece.credit}</p>}
                </div>
              );
            })
          )}
        </div>
      </div>
    </>
  );
}
