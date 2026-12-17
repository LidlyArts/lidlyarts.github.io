import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ART_PLACEHOLDER_COLORS, DEMO_ARCHIVE_ARTWORK } from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { useSiteData } from '../context/SiteDataContext';
import {
  formatBlogDate,
  isSequentialNumberedBatch,
  titleFromFilename,
} from '../lib/format';
import { sanitizeMediaUrl } from '../lib/sanitize';
import {
  isValidImageFile,
  makeThumbnailAtUrl,
  resizeFileToStorageUrl,
} from '../lib/storage';
import { supabase, supabaseConfigured } from '../lib/supabase';
import type { ArchiveArtwork, PageId } from '../types';
import { LoadingBar } from '../components/common/LoadingBar';
import { TagFilterDropdown } from '../components/common/TagFilterDropdown';
import { ArchiveArtworkModal } from '../components/modals/ArchiveArtworkModal';
import { ArchiveBulkTagModal } from '../components/modals/ArchiveBulkTagModal';

const ARTWORKS_PER_PAGE = 36;

function getArtworkTagNames(art: ArchiveArtwork): string[] {
  if (art.tags) return art.tags;
  return (art.archive_artwork_tags || []).map((t) => t.archive_tags.name);
}

export function ArchiveArtPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const {
    archiveArtwork,
    archiveArtworkLoading,
    ensureArchiveArtworkLoaded,
    loadArchiveArtwork,
    ensureFullArchiveArtworkImage,
    saveArchiveArtwork,
    deleteArchiveArtwork,
    saveItemTags,
  } = useSiteData();
  const [searchParams, setSearchParams] = useSearchParams();

  const composerRef = useRef<HTMLDivElement>(null);
  const blobUrlRef = useRef<string | null>(null);
  const [editingArtworkId, setEditingArtworkId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [altText, setAltText] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageName, setImageName] = useState('');
  const [thumbData, setThumbData] = useState<string | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [batchSequential, setBatchSequential] = useState(false);
  const [publishBtnLabel, setPublishBtnLabel] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedFilterTags, setSelectedFilterTags] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'title_asc' | 'title_desc'>('date_desc');
  const [visibleLimit, setVisibleLimit] = useState(ARTWORKS_PER_PAGE);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkDeleteLabel, setBulkDeleteLabel] = useState<string | null>(null);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);

  useEffect(() => {
    ensureArchiveArtworkLoaded();
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, [ensureArchiveArtworkLoaded]);

  useEffect(() => {
    if (!isAdminAuthed) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        setSelectedIds([]);
        setEditingArtworkId(null);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [isAdminAuthed]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setVisibleLimit(ARTWORKS_PER_PAGE);
    });
    return () => {
      cancelled = true;
    };
  }, [search, selectedFilterTags, sortBy]);

  const isDemo = archiveArtwork.length === 0;
  const items = isDemo ? DEMO_ARCHIVE_ARTWORK : archiveArtwork;

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((a) => getArtworkTagNames(a).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [items]);

  const activeFilterTags = useMemo(
    () => selectedFilterTags.filter((t) => availableTags.includes(t)),
    [selectedFilterTags, availableTags]
  );

  const filtered = useMemo(() => {
    let list = items.slice().sort((a, b) => {
      if (sortBy === 'date_asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      if (sortBy === 'title_asc') return (a.title || '').localeCompare(b.title || '');
      if (sortBy === 'title_desc') return (b.title || '').localeCompare(a.title || '');
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
    if (activeFilterTags.length) {
      list = list.filter((a) => activeFilterTags.some((t) => getArtworkTagNames(a).includes(t)));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (a) =>
          getArtworkTagNames(a).some((t) => t.toLowerCase().includes(q)) ||
          (a.title || '').toLowerCase().includes(q) ||
          (a.description || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, sortBy, activeFilterTags, search]);

  const visibleItems = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const artParam = searchParams.get('art');
  const modalArtworkId = artParam != null && artParam !== '' ? Number(artParam) : null;
  const modalArtwork =
    modalArtworkId != null && !Number.isNaN(modalArtworkId)
      ? filtered.find((a) => a.id === modalArtworkId) ||
        items.find((a) => a.id === modalArtworkId) ||
        null
      : null;

  const setModalArtworkId = (id: number | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id == null) next.delete('art');
      else next.set('art', String(id));
      return next;
    });
  };

  const clearBlob = () => {
    if (blobUrlRef.current) {
      URL.revokeObjectURL(blobUrlRef.current);
      blobUrlRef.current = null;
    }
  };

  const resetComposer = () => {
    clearBlob();
    setTitle('');
    setDescription('');
    setAltText('');
    setTagInput('');
    setTags([]);
    setPendingFile(null);
    setPreviewSrc(null);
    setImageData(null);
    setImageName('');
    setThumbData(null);
    setBatchFiles([]);
    setBatchSequential(false);
    setEditingArtworkId(null);
    setPublishBtnLabel(null);
  };

  const addTag = () => {
    const val = tagInput.trim();
    if (val && !tags.includes(val)) {
      setTags((prev) => [...prev, val]);
    }
    setTagInput('');
  };

  const handleImageFiles = async (filesList: FileList | null) => {
    let files = Array.from(filesList || []);
    if (!files.length) return;
    if (!files.every(isValidImageFile)) {
      await showAlert('Please choose valid PNG, JPG, WebP, or GIF images (max 25MB each).');
      return;
    }

    if (files.length > 1 && editingArtworkId == null) {
      const sequential = isSequentialNumberedBatch(files);
      if (sequential) {
        files = files.slice().sort((a, b) => parseInt(a.name, 10) - parseInt(b.name, 10));
      }
      clearBlob();
      setBatchFiles(files);
      setBatchSequential(sequential);
      setPendingFile(null);
      setPreviewSrc(null);
      setImageData(null);
      setImageName('');
      setThumbData(null);
      setTitle('');
      setDescription('');
      return;
    }

    setBatchFiles([]);
    setBatchSequential(false);
    clearBlob();
    const file = files[0];
    const preview = URL.createObjectURL(file);
    blobUrlRef.current = preview;
    setPendingFile(file);
    setPreviewSrc(preview);
    setImageName(file.name);
  };

  const publishBatch = async () => {
    const seriesTitle = title.trim();
    if (batchSequential && !seriesTitle) {
      await showAlert('Give this series a title before uploading, auntie!!!');
      return;
    }
    const failures: string[] = [];
    for (let i = 0; i < batchFiles.length; i++) {
      const file = batchFiles[i];
      setPublishBtnLabel(`Uploading ${i + 1} of ${batchFiles.length}...`);
      try {
        const dataUrl = await resizeFileToStorageUrl(file, 900, 'archive-art');
        const thumbUrl = await resizeFileToStorageUrl(file, 320, 'archive-art');
        const itemTitle = batchSequential
          ? `${seriesTitle} (${i + 1}/${batchFiles.length})`
          : titleFromFilename(file.name);

        if (supabaseConfigured && supabase) {
          const insertRes = await supabase
            .from('archive_artwork')
            .insert({
              title: itemTitle,
              description: '',
              image_data: dataUrl,
              image_name: file.name,
              thumbnail_data: thumbUrl,
            })
            .select()
            .single();
          if (insertRes.error || !insertRes.data) {
            failures.push(file.name);
            continue;
          }
          await saveItemTags('archive_artwork_tags', 'artwork_id', insertRes.data.id as number, tags);
        } else {
          await saveArchiveArtwork(
            {
              title: itemTitle,
              description: '',
              image_data: dataUrl,
              image_name: file.name,
              thumbnail_data: thumbUrl,
            },
            tags,
            null
          );
        }
      } catch {
        failures.push(file.name);
      }
    }
    resetComposer();
    if (supabaseConfigured) await loadArchiveArtwork();
    if (failures.length) {
      await showAlert(
        `Uploaded ${batchFiles.length - failures.length} of ${batchFiles.length} images. Failed: ${failures.join(', ')}`
      );
    }
  };

  const handlePublish = async () => {
    if (batchFiles.length) {
      await publishBatch();
      return;
    }
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      await showAlert('Give the artwork a title before saving, auntie!!!');
      return;
    }

    setPublishBtnLabel(editingArtworkId != null ? 'Saving...' : 'Publishing...');
    let finalImageData = imageData;
    let finalThumb = thumbData;

    if (pendingFile) {
      finalImageData = await resizeFileToStorageUrl(pendingFile, 900, 'archive-art');
      finalThumb = await resizeFileToStorageUrl(pendingFile, 320, 'archive-art');
    } else if (!finalThumb && finalImageData) {
      finalThumb = await makeThumbnailAtUrl(finalImageData, 320, 'archive-art');
    }

    const ok = await saveArchiveArtwork(
      {
        title: trimmedTitle,
        description: description.trim(),
        alt_text: altText.trim(),
        image_data: finalImageData,
        image_name: imageName,
        thumbnail_data: finalThumb,
      },
      tags,
      editingArtworkId
    );
    setPublishBtnLabel(null);
    if (!ok) {
      await showAlert(
        editingArtworkId != null
          ? 'Saving changes failed, sorry auntie try again :<'
          : 'Publishing failed, sorry auntie try again :<'
      );
      return;
    }
    resetComposer();
  };

  const startEdit = async (art: ArchiveArtwork) => {
    clearBlob();
    setPendingFile(null);
    setBatchFiles([]);
    setBatchSequential(false);
    setEditingArtworkId(art.id);
    setTitle(art.title || '');
    setDescription(art.description || '');
    setAltText(art.alt_text || '');
    setTags(getArtworkTagNames(art).slice());
    setImageName(art.image_name || '');
    setThumbData(art.thumbnail_data || null);
    const initialSrc = art.image_data || art.thumbnail_data || null;
    setImageData(initialSrc);
    setPreviewSrc(initialSrc);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    if (!art.image_data) {
      const fullUrl = await ensureFullArchiveArtworkImage(art);
      if (fullUrl) {
        setImageData(fullUrl);
        setPreviewSrc(fullUrl);
      }
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!(await showConfirm(`Delete ${selectedIds.length} selected artwork piece${selectedIds.length > 1 ? 's' : ''}?`))) {
      return;
    }
    let failures = 0;
    for (let i = 0; i < selectedIds.length; i++) {
      setBulkDeleteLabel(`Deleting ${i + 1} of ${selectedIds.length}...`);
      const ok = await deleteArchiveArtwork(selectedIds[i]);
      if (!ok) failures++;
    }
    setBulkDeleteLabel(null);
    if (editingArtworkId != null && selectedIds.includes(editingArtworkId)) resetComposer();
    setSelectedIds([]);
    if (failures) {
      await showAlert(`${failures} of ${selectedIds.length} piece${selectedIds.length > 1 ? 's' : ''} failed to delete, sorry auntie :<`);
    }
  };

  const bulkExistingTags = useMemo(() => {
    const set = new Set<string>();
    archiveArtwork
      .filter((a) => selectedIds.includes(a.id))
      .forEach((a) => getArtworkTagNames(a).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [archiveArtwork, selectedIds]);

  const navigateModal = (direction: -1 | 1) => {
    if (filtered.length < 2 || modalArtworkId == null) return;
    const idx = filtered.findIndex((a) => a.id === modalArtworkId);
    if (idx === -1) return;
    const nextIdx = (idx + direction + filtered.length) % filtered.length;
    setModalArtworkId(filtered[nextIdx].id);
  };

  const isBatchMode = batchFiles.length > 0;
  const safePreview = sanitizeMediaUrl(previewSrc, {
    allowDataImage: true,
    allowBlob: true,
  });

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-archive-art">
      <button type="button" className="archive-back-link" onClick={() => onNavigate('archive')}>
        &larr; Back to Archive
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Art Archive
      </h1>
      <p className="tagline">Every piece, all in one place.</p>

      {isAdminAuthed && (
        <div
          className="blog-composer"
          id="archiveArtworkComposer"
          ref={composerRef}
          style={{ display: 'block' }}
        >
          <label className="field-label" htmlFor="archiveArtworkTitleInput">
            new artwork
          </label>
          <input
            type="text"
            id="archiveArtworkTitleInput"
            placeholder={
              batchSequential ? 'Series title, e.g. "New Awesome Comic"' : 'Artwork title'
            }
            disabled={isBatchMode && !batchSequential}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <label className="field-label" htmlFor="archiveArtworkDescInput" style={{ marginTop: 14 }}>
            description
          </label>
          <textarea
            id="archiveArtworkDescInput"
            rows={4}
            placeholder="What's the story behind this piece?"
            disabled={isBatchMode}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <label className="field-label" htmlFor="archiveArtworkAltInput" style={{ marginTop: 14 }}>
            alt text (optional)
          </label>
          <input
            type="text"
            id="archiveArtworkAltInput"
            placeholder="Short description of what is in the artwork"
            disabled={isBatchMode}
            value={altText}
            onChange={(e) => setAltText(e.target.value)}
          />

          <label className="field-label" htmlFor="archiveArtworkTagInput" style={{ marginTop: 14 }}>
            tags
          </label>
          <div className="archive-tag-input-row">
            <input
              type="text"
              id="archiveArtworkTagInput"
              placeholder="Type a tag, press Enter"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
            <button type="button" className="btn btn-ghost" id="archiveArtworkTagAddBtn" onClick={addTag}>
              Add
            </button>
          </div>
          <div className="tag-chip-row" id="archiveArtworkTagChips">
            {tags.map((tag, i) => (
              <button
                key={tag}
                type="button"
                className="tag-chip selected"
                onClick={() => setTags((prev) => prev.filter((_, idx) => idx !== i))}
              >
                {tag} &times;
              </button>
            ))}
          </div>

          <label className="field-label" htmlFor="archiveArtworkImageInput" style={{ marginTop: 14 }}>
            image (select more than one to batch-upload)
          </label>
          <input
            type="file"
            id="archiveArtworkImageInput"
            accept="image/*"
            multiple
            onChange={(e) => handleImageFiles(e.target.files)}
          />
          {safePreview && !isBatchMode && (
            <div id="archiveArtworkImagePreviewWrap" style={{ display: 'block' }}>
              <img
                id="archiveArtworkImagePreview"
                className="blog-image-preview"
                src={safePreview}
                alt="Preview"
              />
              <button
                type="button"
                className="btn btn-ghost"
                id="removeArchiveArtworkImage"
                onClick={() => {
                  clearBlob();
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
          {isBatchMode && (
            <p className="login-note" id="archiveArtworkBatchNote" style={{ display: 'block' }}>
              {batchSequential
                ? `Batch upload: ${batchFiles.length} sequentially numbered images detected (1.png, 2.png, ...). Give the series a title below and each image is saved as "(1/${batchFiles.length})" through "(${batchFiles.length}/${batchFiles.length})" in order!!! Any tags you add still apply to all ${batchFiles.length} of them. Dope thing ey auntie?`
                : `Batch upload: ${batchFiles.length} images selected. Title and description are skipped (each image keeps its filename as its title) — but any tags you add below get applied to all ${batchFiles.length} of them.`}
            </p>
          )}

          <button
            type="button"
            className="btn btn-primary"
            id="publishArchiveArtworkBtn"
            style={{ marginTop: 14 }}
            disabled={publishBtnLabel !== null}
            onClick={handlePublish}
          >
            {publishBtnLabel ||
              (isBatchMode
                ? `Upload ${batchFiles.length} images`
                : editingArtworkId != null
                  ? 'Save changes'
                  : 'Add artwork')}
          </button>
          {editingArtworkId != null && (
            <button
              type="button"
              className="btn btn-ghost"
              id="cancelEditArchiveArtworkBtn"
              style={{ marginTop: 14, display: 'inline-block' }}
              onClick={resetComposer}
            >
              Cancel edit
            </button>
          )}
        </div>
      )}

      <div className="archive-toolbar">
        <input
          type="text"
          id="archiveArtworkSearchInput"
          className="archive-search-input"
          placeholder="Search artwork or tags..."
          aria-label="Search artwork or tags"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <TagFilterDropdown
          availableTags={availableTags}
          selectedTags={activeFilterTags}
          onChange={setSelectedFilterTags}
        />
        <select
          id="archiveArtworkSortSelect"
          className="blog-filter-select"
          aria-label="Sort artwork"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
        >
          <option value="date_desc">Newest first</option>
          <option value="date_asc">Oldest first</option>
          <option value="title_asc">Title (A-Z)</option>
          <option value="title_desc">Title (Z-A)</option>
        </select>
      </div>

      {selectedIds.length > 0 && (
        <div className="archive-bulk-bar" id="archiveArtworkBulkBar" style={{ display: 'flex' }}>
          <span id="archiveArtworkBulkCount">{selectedIds.length} selected</span>
          <button
            type="button"
            className="btn btn-ghost"
            id="archiveArtworkBulkClearBtn"
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            id="archiveArtworkBulkEditTagsBtn"
            onClick={() => setBulkTagOpen(true)}
          >
            Edit tags
          </button>
          <button
            type="button"
            className="btn btn-danger"
            id="archiveArtworkBulkDeleteBtn"
            disabled={bulkDeleteLabel !== null}
            onClick={handleBulkDelete}
          >
            {bulkDeleteLabel || 'Delete selected'}
          </button>
        </div>
      )}

      <div className="thumb-grid" id="archiveArtworkGrid">
        {!archiveArtwork.length && archiveArtworkLoading ? (
          <LoadingBar label="Loading artwork..." />
        ) : filtered.length === 0 ? (
          <p className="blog-empty-note">
            {archiveArtwork.length
              ? 'No artwork matches your search/filter.'
              : 'No artwork yet — check back soon.'}
          </p>
        ) : (
          visibleItems.map((a, i) => {
            const safeThumb = sanitizeMediaUrl(a.thumbnail_data, {
              allowDataImage: true,
              allowBlob: true,
            });
            const checked = selectedIds.includes(a.id);
            return (
              <div key={a.id} className="art-card-wrap">
                {isAdminAuthed && !isDemo && (
                  <input
                    type="checkbox"
                    className="archive-select-checkbox"
                    checked={checked}
                    aria-label="Select this artwork"
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds((prev) => [...prev, a.id]);
                      else setSelectedIds((prev) => prev.filter((x) => x !== a.id));
                    }}
                  />
                )}
                <button
                  type="button"
                  className="art-card"
                  onClick={() => setModalArtworkId(a.id)}
                >
                  {safeThumb ? (
                    <img
                      className="art-card-image"
                      src={safeThumb}
                      alt={a.alt_text || ''}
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
                  <p className="art-card-title">{a.title || 'Untitled'}</p>
                  <p className="art-card-date">Uploaded {formatBlogDate(a.created_at)}</p>
                </button>
              </div>
            );
          })
        )}
      </div>

      {filtered.length > visibleItems.length && (
        <div className="archive-pagination">
          <p className="archive-pagination-count">
            Showing {visibleItems.length} of {filtered.length}
          </p>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setVisibleLimit((n) => n + ARTWORKS_PER_PAGE)}
          >
            Load more ({filtered.length - visibleItems.length} remaining)
          </button>
        </div>
      )}

      <ArchiveArtworkModal
        artwork={modalArtwork}
        isDemo={isDemo}
        canNavigate={filtered.length >= 2}
        onClose={() => setModalArtworkId(null)}
        onNavigate={navigateModal}
        onEdit={startEdit}
      />

      <ArchiveBulkTagModal
        isOpen={bulkTagOpen}
        nounPlural="pieces"
        selectedCount={selectedIds.length}
        existingTags={bulkExistingTags}
        onClose={() => setBulkTagOpen(false)}
        onApply={async (addList, removeList, setProgress) => {
          if (!supabaseConfigured) {
            await showAlert("Supabase isn't configured yet, so tags can't be saved — sorry auntie.");
            return;
          }
          let failures = 0;
          for (let i = 0; i < selectedIds.length; i++) {
            setProgress(`Updating ${i + 1} of ${selectedIds.length}...`);
            const art = archiveArtwork.find((a) => a.id === selectedIds[i]);
            if (!art) continue;
            const nextTags = getArtworkTagNames(art).filter((t) => !removeList.includes(t));
            addList.forEach((t) => {
              if (!nextTags.includes(t)) nextTags.push(t);
            });
            try {
              await saveItemTags('archive_artwork_tags', 'artwork_id', art.id, nextTags);
            } catch {
              failures++;
            }
          }
          setBulkTagOpen(false);
          setSelectedIds([]);
          await loadArchiveArtwork();
          if (failures) {
            await showAlert(`${failures} of ${selectedIds.length} piece${selectedIds.length > 1 ? 's' : ''} failed to update, sorry auntie :<`);
          }
        }}
      />
    </div>
  );
}
