import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ART_PLACEHOLDER_COLORS,
  DEMO_ART_PIECES,
  HELPER_LINES,
} from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { useHelper } from '../context/HelperContext';
import { useSiteData } from '../context/SiteDataContext';
import { assetUrl } from '../lib/format';
import { sanitizeMediaUrl } from '../lib/sanitize';
import { isValidImageFile, makeThumbnailAtUrl, resizeFileToStorageUrl } from '../lib/storage';
import type { ArtPiece } from '../types';
import { LoadingBar } from '../components/common/LoadingBar';
import { ArtModal } from '../components/modals/ArtModal';

export function HomePage({ isActive }: { isActive: boolean }) {
  const { isAdminAuthed } = useAuth();
  const { showAlert } = useDialog();
  const { openHelper, isOpen: helperOpen } = useHelper();
  const {
    artPieces,
    artPiecesLoading,
    ensureArtLoaded,
    saveArtPiece,
    reorderArtPieces,
    ensureFullArtPieceImage,
  } = useSiteData();
  const [searchParams, setSearchParams] = useSearchParams();

  const composerRef = useRef<HTMLDivElement>(null);
  const blobUrlRef = useRef<string | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [pieceDate, setPieceDate] = useState('');
  const [description, setDescription] = useState('');
  const [altText, setAltText] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [thumbData, setThumbData] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    ensureArtLoaded();
  }, [ensureArtLoaded]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, []);

  const isDemo = artPieces.length === 0;
  const sortedPieces = useMemo(() => {
    const src = isDemo ? DEMO_ART_PIECES : artPieces;
    return src.slice().sort((a, b) => {
      const aOrd = a.sort_order ?? Number.POSITIVE_INFINITY;
      const bOrd = b.sort_order ?? Number.POSITIVE_INFINITY;
      if (aOrd !== bOrd) return aOrd - bOrd;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [isDemo, artPieces]);

  const artParam = searchParams.get('art');
  const modalPieceId = artParam != null && artParam !== '' ? Number(artParam) : null;
  const modalPiece =
    modalPieceId != null && !Number.isNaN(modalPieceId)
      ? sortedPieces.find((p) => p.id === modalPieceId) || null
      : null;

  const setModalPieceId = (id: number | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id == null) next.delete('art');
      else next.set('art', String(id));
      return next;
    });
  };

  const clearPendingBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  const resetComposer = () => {
    clearPendingBlob();
    setTitle('');
    setPieceDate('');
    setDescription('');
    setAltText('');
    setPendingFile(null);
    setPreviewSrc(null);
    setImageData(null);
    setImageName('');
    setThumbData(null);
    setEditingId(null);
  };

  const handleFileChange = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    if (!isValidImageFile(file)) {
      await showAlert('Please choose a valid PNG, JPG, WebP, or GIF image (max 25MB).');
      return;
    }
    clearPendingBlob();
    const preview = URL.createObjectURL(file);
    blobUrlRef.current = preview;
    setPendingFile(file);
    setPreviewSrc(preview);
    setImageName(file.name);
  };

  const handleSave = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      await showAlert('Give the piece a title before saving, auntie!!!');
      return;
    }
    setSaving(true);

    let finalImageData = imageData;
    let finalThumb = thumbData;
    if (pendingFile) {
      finalImageData = await resizeFileToStorageUrl(pendingFile, 800, 'art');
      finalThumb = await resizeFileToStorageUrl(pendingFile, 320, 'art');
    } else if (!finalThumb && finalImageData) {
      finalThumb = await makeThumbnailAtUrl(finalImageData, 320, 'art');
    }

    const ok = await saveArtPiece(
      {
        title: trimmedTitle,
        piece_date: pieceDate.trim(),
        description: description.trim(),
        alt_text: altText.trim(),
        image_data: finalImageData,
        image_name: imageName,
        thumbnail_data: finalThumb,
      },
      editingId
    );
    setSaving(false);
    if (!ok) {
      await showAlert(editingId != null ? 'Saving changes failed' : 'Saving failed, sorry auntie :< try');
      return;
    }
    resetComposer();
  };

  const startEdit = async (piece: ArtPiece) => {
    clearPendingBlob();
    setPendingFile(null);
    setEditingId(piece.id);
    setTitle(piece.title || '');
    setPieceDate(piece.piece_date || '');
    setDescription(piece.description || '');
    setAltText(piece.alt_text || '');
    setImageName(piece.image_name || '');
    setThumbData(piece.thumbnail_data || null);
    const initialSrc = piece.image_data || piece.thumbnail_data || null;
    setImageData(initialSrc);
    setPreviewSrc(initialSrc);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (!piece.image_data) {
      const fullUrl = await ensureFullArtPieceImage(piece);
      if (fullUrl) {
        setImageData(fullUrl);
        setPreviewSrc(fullUrl);
      }
    }
  };

  const movePiece = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sortedPieces.length) return;
    const next = sortedPieces.slice();
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await reorderArtPieces(next);
  };

  const navigateModal = (direction: -1 | 1) => {
    if (sortedPieces.length < 2 || modalPieceId == null) return;
    const idx = sortedPieces.findIndex((p) => p.id === modalPieceId);
    if (idx === -1) return;
    const nextIdx = (idx + direction + sortedPieces.length) % sortedPieces.length;
    setModalPieceId(sortedPieces[nextIdx].id);
  };

  const safePreview = sanitizeMediaUrl(previewSrc, {
    allowDataImage: true,
    allowBlob: true,
  });

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-home">
      <h1 className="hero-title">LidlyArts Portfolio</h1>
      <p className="tagline">
        A compilation of my favorite works!
        <br />
        <br />
        <b>NOTE:</b> The thumbnails are blurry to help the page load faster. Click on an artwork to see it in HD.
      </p>

      {isAdminAuthed && (
        <div className="art-composer" id="artComposer" ref={composerRef} style={{ display: 'block' }}>
          <label className="field-label" htmlFor="artTitleInput">
            add art piece
          </label>
          <input
            type="text"
            id="artTitleInput"
            placeholder="Piece title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <label className="field-label" htmlFor="artDateInput" style={{ marginTop: 14 }}>
            date created
          </label>
          <input
            type="text"
            id="artDateInput"
            placeholder="e.g. 2001, or March 2020"
            value={pieceDate}
            onChange={(e) => setPieceDate(e.target.value)}
          />

          <label className="field-label" htmlFor="artAltInput" style={{ marginTop: 14 }}>
            alt text (optional, for screen readers)
          </label>
          <input
            type="text"
            id="artAltInput"
            placeholder="Short description of what is in the image"
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
          />

          <label className="field-label" htmlFor="artImageInput" style={{ marginTop: 14 }}>
            image
          </label>
          <input
            type="file"
            id="artImageInput"
            accept="image/*"
            onChange={(e) => {
              handleFileChange(e.target.files);
              e.target.value = '';
            }}
          />
          {safePreview && (
            <div id="artImagePreviewWrap" style={{ display: 'block' }}>
              <img id="artImagePreview" className="blog-image-preview" src={safePreview} alt="Preview" />
              <button
                type="button"
                className="btn btn-ghost"
                id="removeArtImage"
                onClick={() => {
                  clearPendingBlob();
                  setPendingFile(null);
                  setPreviewSrc(null);
                  setImageData(null);
                  setImageName('');
                  setThumbData(null);
                }}
              >
                Remove image
              </button>
            </div>
          )}

          <label className="field-label" htmlFor="artDescInput" style={{ marginTop: 14 }}>
            description
          </label>
          <textarea
            id="artDescInput"
            rows={4}
            placeholder="What's the story behind this piece?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <button
            type="button"
            className="btn btn-primary"
            id="publishArtBtn"
            style={{ marginTop: 14 }}
            disabled={saving}
            onClick={handleSave}
          >
            {saving ? 'Saving...' : editingId != null ? 'Save changes' : 'Add piece'}
          </button>
          {editingId != null && (
            <button
              type="button"
              className="btn btn-ghost"
              id="cancelEditArtBtn"
              style={{ marginTop: 14, display: 'inline-block' }}
              onClick={resetComposer}
            >
              Cancel edit
            </button>
          )}
        </div>
      )}

      <div className="thumb-grid" id="artGallery">
        {!artPieces.length && artPiecesLoading ? (
          <LoadingBar label="Loading the gallery..." />
        ) : (
          sortedPieces.map((piece, i) => {
            const safeThumb = sanitizeMediaUrl(piece.thumbnail_data, {
              allowDataImage: true,
              allowBlob: true,
            });
            return (
              <div key={piece.id} className="art-card-wrap">
                {isAdminAuthed && !isDemo && sortedPieces.length > 1 && (
                  <div className="art-reorder-controls">
                    <button
                      type="button"
                      className="art-reorder-btn"
                      aria-label="Move piece earlier"
                      disabled={i === 0}
                      onClick={() => movePiece(i, -1)}
                    >
                      &larr;
                    </button>
                    <button
                      type="button"
                      className="art-reorder-btn"
                      aria-label="Move piece later"
                      disabled={i === sortedPieces.length - 1}
                      onClick={() => movePiece(i, 1)}
                    >
                      &rarr;
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  className="art-card"
                  onClick={() => setModalPieceId(piece.id)}
                >
                  {safeThumb ? (
                    <img
                      className="art-card-image"
                      src={safeThumb}
                      alt={piece.alt_text || ''}
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div
                      className="art-card-placeholder"
                      style={{
                        background: ART_PLACEHOLDER_COLORS[i % ART_PLACEHOLDER_COLORS.length],
                      }}
                    >
                      no image yet
                    </div>
                  )}
                  <p className="art-card-title">{piece.title || 'Untitled'}</p>
                  {piece.piece_date && <p className="art-card-date">{piece.piece_date}</p>}
                </button>
              </div>
            );
          })
        )}
      </div>

      <button
        type="button"
        className={`help-btn${helperOpen ? ' hidden' : ''}`}
        id="helpBtn"
        onClick={() => openHelper(HELPER_LINES, null)}
      >
        Need help?
      </button>

      <div className="about-section">
        <div className="about-image">
          <img
            src={assetUrl('images/about-wanted-poster.png')}
            alt="Wanted poster of the artist, dead or alive, bounty 42.69 million euros"
          />
        </div>
        <div className="about-text">
          <p className="field-label">about the artist</p>
          <h2 className="about-title">LidlyArts (aka &quot;Lidly&quot;)</h2>
          <ul className="about-facts">
            <p className="about-bio">
              <i>
                Hi, who are we looking for? Oh shit&mdash;is that me?? Fuck. Uhm, I mean, idk who this individual is. I&apos;ve never seen them before in my life.
              </i>
            </p>
            <li>
              <strong>Date of birth:</strong>11-02-2000 (superior date notation){' '}
            </li>
            <li>
              <strong>Height:</strong>1.73 m{' '}
            </li>
            <li>
              <strong>Eye colour:</strong>...is this relevant?
            </li>
            <li>
              <strong>Species:</strong>Okay, now we&apos;re just taking the piss.{' '}
            </li>
            <li>
              <strong>Known weaknesses:</strong>Wouldn&apos;t you like to know? Just kidding; it&apos;s consumerism.
            </li>
            <li>
              <strong>Fun fact:</strong>I&mdash;Uh, I mean&mdash;<i>she</i> can perfectly imitate the sound of a fly, lying on its back and trying to get up. Ironically, this phenomenon also perfectly sums up how she feels most of the time.
            </li>
            <li>
              <strong>Last seen:</strong>Tomorrow.{' '}
            </li>
          </ul>
          <p className="about-bio">
            <strong>WARNING:</strong> if you happen to see this individual, you can try luring her by offering her a matcha latte. Alternatively, you could ask her to explain ENA or Miku lore. Approach with caution!
          </p>
        </div>
      </div>

      <ArtModal
        piece={modalPiece}
        isDemo={isDemo}
        canNavigate={sortedPieces.length >= 2}
        onClose={() => setModalPieceId(null)}
        onNavigate={navigateModal}
        onEdit={startEdit}
      />
    </div>
  );
}
