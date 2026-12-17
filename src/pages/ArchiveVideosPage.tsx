import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { DEMO_ARCHIVE_VIDEOS } from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { useSiteData } from '../context/SiteDataContext';
import { formatBlogDate, titleFromFilename } from '../lib/format';
import { sanitizeMediaUrl } from '../lib/sanitize';
import {
  captureVideoFrame,
  isValidImageFile,
  isValidVideoFile,
  resizeFileToStorageUrl,
  sanitizeStorageFilename,
} from '../lib/storage';
import { VIDEO_BUCKET, supabase, supabaseConfigured } from '../lib/supabase';
import type { ArchiveVideo, PageId } from '../types';
import { LoadingBar } from '../components/common/LoadingBar';
import { TagFilterDropdown } from '../components/common/TagFilterDropdown';
import { ArchiveBulkTagModal } from '../components/modals/ArchiveBulkTagModal';
import { ArchiveVideoModal } from '../components/modals/ArchiveVideoModal';

const VIDEOS_PER_PAGE = 24;

function getVideoTagNames(video: ArchiveVideo): string[] {
  return (video.archive_video_tags || []).map((t) => t.archive_tags.name);
}

export function ArchiveVideosPage({
  isActive,
  onNavigate,
}: {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const {
    archiveVideos,
    archiveVideosLoading,
    ensureArchiveVideosLoaded,
    loadArchiveVideos,
    saveArchiveVideo,
    deleteArchiveVideo,
    saveItemTags,
  } = useSiteData();
  const [searchParams, setSearchParams] = useSearchParams();

  const composerRef = useRef<HTMLDivElement>(null);
  const thumbBlobRef = useRef<string | null>(null);
  const [editingVideoId, setEditingVideoId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [batchFiles, setBatchFiles] = useState<File[]>([]);
  const [fileNameLabel, setFileNameLabel] = useState('');
  const [pendingThumbFile, setPendingThumbFile] = useState<File | null>(null);
  const [thumbData, setThumbData] = useState<string | null>(null);
  const [publishBtnLabel, setPublishBtnLabel] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [selectedFilterTags, setSelectedFilterTags] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'date_desc' | 'date_asc' | 'title_asc' | 'title_desc'>('date_desc');
  const [visibleLimit, setVisibleLimit] = useState(VIDEOS_PER_PAGE);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [bulkDeleteLabel, setBulkDeleteLabel] = useState<string | null>(null);
  const [bulkTagOpen, setBulkTagOpen] = useState(false);

  useEffect(() => {
    ensureArchiveVideosLoaded();
    return () => {
      if (thumbBlobRef.current) URL.revokeObjectURL(thumbBlobRef.current);
    };
  }, [ensureArchiveVideosLoaded]);

  useEffect(() => {
    if (!isAdminAuthed) {
      let cancelled = false;
      queueMicrotask(() => {
        if (cancelled) return;
        setSelectedIds([]);
        setEditingVideoId(null);
      });
      return () => {
        cancelled = true;
      };
    }
  }, [isAdminAuthed]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setVisibleLimit(VIDEOS_PER_PAGE);
    });
    return () => {
      cancelled = true;
    };
  }, [search, selectedFilterTags, sortBy]);

  const isDemo = archiveVideos.length === 0;
  const items = isDemo ? DEMO_ARCHIVE_VIDEOS : archiveVideos;

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((v) => getVideoTagNames(v).forEach((t) => set.add(t)));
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
      list = list.filter((v) => activeFilterTags.some((t) => getVideoTagNames(v).includes(t)));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (v) =>
          getVideoTagNames(v).some((t) => t.toLowerCase().includes(q)) ||
          (v.title || '').toLowerCase().includes(q) ||
          (v.description || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, sortBy, activeFilterTags, search]);

  const visibleItems = useMemo(() => filtered.slice(0, visibleLimit), [filtered, visibleLimit]);

  const videoParam = searchParams.get('video');
  const modalVideoId = videoParam != null && videoParam !== '' ? Number(videoParam) : null;
  const modalVideo =
    modalVideoId != null && !Number.isNaN(modalVideoId)
      ? filtered.find((v) => v.id === modalVideoId) || items.find((v) => v.id === modalVideoId) || null
      : null;

  const setModalVideoId = (id: number | null) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id == null) next.delete('video');
      else next.set('video', String(id));
      return next;
    });
  };

  const clearThumbBlob = () => {
    if (thumbBlobRef.current) {
      URL.revokeObjectURL(thumbBlobRef.current);
      thumbBlobRef.current = null;
    }
  };

  const resetComposer = () => {
    clearThumbBlob();
    setTitle('');
    setDescription('');
    setTagInput('');
    setTags([]);
    setVideoFile(null);
    setBatchFiles([]);
    setFileNameLabel('');
    setPendingThumbFile(null);
    setThumbData(null);
    setEditingVideoId(null);
    setPublishBtnLabel(null);
  };

  const addTag = () => {
    const val = tagInput.trim();
    if (val && !tags.includes(val)) {
      setTags((prev) => [...prev, val]);
    }
    setTagInput('');
  };

  const handleVideoFiles = async (filesList: FileList | null) => {
    const files = Array.from(filesList || []);
    if (!files.length) return;
    if (!files.every(isValidVideoFile)) {
      await showAlert('Please choose only MP4, WebM, MOV, or OGG video files (200MB max).');
      return;
    }
    if (files.length > 1 && editingVideoId == null) {
      setBatchFiles(files);
      setVideoFile(null);
      clearThumbBlob();
      setPendingThumbFile(null);
      setThumbData(null);
      setFileNameLabel('');
      setTitle('');
      setDescription('');
      return;
    }
    setBatchFiles([]);
    const file = files[0];
    setVideoFile(file);
    setFileNameLabel(file.name);
  };

  const handleThumbFile = async (filesList: FileList | null) => {
    const file = filesList?.[0];
    if (!file) return;
    if (!isValidImageFile(file)) {
      await showAlert('Please choose a valid PNG, JPG, WebP, or GIF image (max 25MB).');
      return;
    }
    clearThumbBlob();
    const preview = URL.createObjectURL(file);
    thumbBlobRef.current = preview;
    setPendingThumbFile(file);
    setThumbData(preview);
  };

  const publishBatch = async () => {
    if (!supabaseConfigured || !supabase) {
      await showAlert("Supabase isn't configured yet, so videos can't be uploaded — sorry auntie.");
      return;
    }
    const failures: string[] = [];
    for (let i = 0; i < batchFiles.length; i++) {
      const file = batchFiles[i];
      setPublishBtnLabel(`Uploading ${i + 1} of ${batchFiles.length}...`);
      try {
        const path = `${Date.now()}-${i}-${sanitizeStorageFilename(file.name)}`;
        const uploadRes = await supabase.storage.from(VIDEO_BUCKET).upload(path, file);
        if (uploadRes.error) {
          failures.push(file.name);
          continue;
        }
        const videoUrl = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
        const autoThumb = await captureVideoFrame(file);
        const insertRes = await supabase
          .from('archive_videos')
          .insert({
            title: titleFromFilename(file.name),
            description: '',
            video_path: path,
            video_url: videoUrl,
            thumbnail_data: autoThumb,
          })
          .select()
          .single();
        if (insertRes.error || !insertRes.data) {
          failures.push(file.name);
          continue;
        }
        await saveItemTags('archive_video_tags', 'video_id', insertRes.data.id as number, tags);
      } catch {
        failures.push(file.name);
      }
    }
    resetComposer();
    await loadArchiveVideos();
    if (failures.length) {
      await showAlert(
        `Uploaded ${batchFiles.length - failures.length} of ${batchFiles.length} videos. Failed: ${failures.join(', ')}`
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
      await showAlert('Give the video a title before saving, auntie!!!');
      return;
    }
    if (editingVideoId == null && !videoFile) {
      await showAlert('Choose a video file to upload first.');
      return;
    }
    if (!supabaseConfigured || !supabase) {
      await showAlert("Supabase isn't configured yet, so videos can't be uploaded — sorry auntie.");
      return;
    }

    let finalThumb = thumbData;
    if (pendingThumbFile) {
      setPublishBtnLabel('Uploading thumbnail...');
      finalThumb = await resizeFileToStorageUrl(pendingThumbFile, 500, 'archive-video-thumb');
    } else if (!finalThumb && videoFile) {
      setPublishBtnLabel('Generating thumbnail...');
      finalThumb = await captureVideoFrame(videoFile);
    }

    const fields: {
      title: string;
      description: string;
      thumbnail_data: string | null;
      video_path?: string;
      video_url?: string;
    } = {
      title: trimmedTitle,
      description: description.trim(),
      thumbnail_data: finalThumb,
    };

    if (videoFile) {
      setPublishBtnLabel('Uploading video...');
      const path = `${Date.now()}-${sanitizeStorageFilename(videoFile.name)}`;
      const uploadRes = await supabase.storage.from(VIDEO_BUCKET).upload(path, videoFile);
      if (uploadRes.error) {
        setPublishBtnLabel(null);
        console.error('Video upload failed:', uploadRes.error);
        await showAlert('Video upload failed, sorry auntie, try again.');
        return;
      }
      fields.video_path = path;
      fields.video_url = supabase.storage.from(VIDEO_BUCKET).getPublicUrl(path).data.publicUrl;
    }

    setPublishBtnLabel(editingVideoId != null ? 'Saving...' : 'Publishing...');
    const ok = await saveArchiveVideo(fields, tags, editingVideoId);
    setPublishBtnLabel(null);
    if (!ok) {
      await showAlert('Saving failed, sorry auntie try again :<');
      return;
    }
    resetComposer();
  };

  const startEdit = (video: ArchiveVideo) => {
    clearThumbBlob();
    setPendingThumbFile(null);
    setBatchFiles([]);
    setEditingVideoId(video.id);
    setTitle(video.title || '');
    setDescription(video.description || '');
    setTags(getVideoTagNames(video).slice());
    setVideoFile(null);
    setFileNameLabel(video.video_url ? 'Current video file stays unless you choose a new one' : '');
    setThumbData(video.thumbnail_data || null);
    composerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    if (!(await showConfirm(`Delete ${selectedIds.length} selected video${selectedIds.length > 1 ? 's' : ''}?`))) {
      return;
    }
    let failures = 0;
    for (let i = 0; i < selectedIds.length; i++) {
      setBulkDeleteLabel(`Deleting ${i + 1} of ${selectedIds.length}...`);
      const ok = await deleteArchiveVideo(selectedIds[i]);
      if (!ok) failures++;
    }
    setBulkDeleteLabel(null);
    if (editingVideoId != null && selectedIds.includes(editingVideoId)) resetComposer();
    setSelectedIds([]);
    if (failures) {
      await showAlert(`${failures} of ${selectedIds.length} video${selectedIds.length > 1 ? 's' : ''} failed to delete, sorry auntie :<`);
    }
  };

  const bulkExistingTags = useMemo(() => {
    const set = new Set<string>();
    archiveVideos
      .filter((v) => selectedIds.includes(v.id))
      .forEach((v) => getVideoTagNames(v).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [archiveVideos, selectedIds]);

  const navigateModal = (direction: -1 | 1) => {
    if (filtered.length < 2 || modalVideoId == null) return;
    const idx = filtered.findIndex((v) => v.id === modalVideoId);
    if (idx === -1) return;
    const nextIdx = (idx + direction + filtered.length) % filtered.length;
    setModalVideoId(filtered[nextIdx].id);
  };

  const safeThumbPreview = sanitizeMediaUrl(thumbData, { allowDataImage: true, allowBlob: true });
  const isBatchMode = batchFiles.length > 0;

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-archive-videos">
      <button type="button" className="archive-back-link" onClick={() => onNavigate('archive')}>
        &larr; Back to Archive
      </button>
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Video Archive
      </h1>
      <p className="tagline">Every video, all in one place.</p>

      {isAdminAuthed && (
        <div
          className="blog-composer"
          id="archiveVideoComposer"
          ref={composerRef}
          style={{ display: 'block' }}
        >
          <label className="field-label" htmlFor="archiveVideoTitleInput">
            new video
          </label>
          <input
            type="text"
            id="archiveVideoTitleInput"
            placeholder="Video title"
            disabled={isBatchMode}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />

          <label className="field-label" htmlFor="archiveVideoDescInput" style={{ marginTop: 14 }}>
            description
          </label>
          <textarea
            id="archiveVideoDescInput"
            rows={4}
            placeholder="What's this video about?"
            disabled={isBatchMode}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <label className="field-label" htmlFor="archiveVideoTagInput" style={{ marginTop: 14 }}>
            tags
          </label>
          <div className="archive-tag-input-row">
            <input
              type="text"
              id="archiveVideoTagInput"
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
            <button type="button" className="btn btn-ghost" id="archiveVideoTagAddBtn" onClick={addTag}>
              Add
            </button>
          </div>
          <div className="tag-chip-row" id="archiveVideoTagChips">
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

          <label className="field-label" htmlFor="archiveVideoFileInput" style={{ marginTop: 14 }}>
            video file (select more than one to batch-upload)
          </label>
          <input
            type="file"
            id="archiveVideoFileInput"
            accept="video/mp4,video/webm,video/quicktime,video/ogg"
            multiple
            onChange={(e) => handleVideoFiles(e.target.files)}
          />
          <p className="art-modal-filename" id="archiveVideoFileName">
            {fileNameLabel}
          </p>
          {isBatchMode && (
            <p className="login-note" id="archiveVideoBatchNote" style={{ display: 'block' }}>
              Batch upload: {batchFiles.length} videos selected. Title and description are skipped (each video keeps its filename as its title) &mdash; but any tags you add below get applied to all {batchFiles.length} of them.
            </p>
          )}

          <label className="field-label" htmlFor="archiveVideoThumbInput" style={{ marginTop: 14 }}>
            thumbnail (optional &mdash; grabbed from the video automatically if you skip this)
          </label>
          <input
            type="file"
            id="archiveVideoThumbInput"
            accept="image/*"
            disabled={isBatchMode}
            onChange={(e) => handleThumbFile(e.target.files)}
          />
          {safeThumbPreview && (
            <div id="archiveVideoThumbPreviewWrap" style={{ display: 'block' }}>
              <img
                id="archiveVideoThumbPreview"
                className="blog-image-preview"
                src={safeThumbPreview}
                alt="Preview"
              />
              <button
                type="button"
                className="btn btn-ghost"
                id="removeArchiveVideoThumb"
                onClick={() => {
                  clearThumbBlob();
                  setPendingThumbFile(null);
                  setThumbData(null);
                }}
              >
                Remove thumbnail
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary"
            id="publishArchiveVideoBtn"
            style={{ marginTop: 14 }}
            disabled={publishBtnLabel !== null}
            onClick={handlePublish}
          >
            {publishBtnLabel ||
              (isBatchMode
                ? `Upload ${batchFiles.length} videos`
                : editingVideoId != null
                  ? 'Save changes'
                  : 'Add video')}
          </button>
          {editingVideoId != null && (
            <button
              type="button"
              className="btn btn-ghost"
              id="cancelEditArchiveVideoBtn"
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
          id="archiveVideoSearchInput"
          className="archive-search-input"
          placeholder="Search videos or tags..."
          aria-label="Search videos or tags"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <TagFilterDropdown
          availableTags={availableTags}
          selectedTags={activeFilterTags}
          onChange={setSelectedFilterTags}
        />
        <select
          id="archiveVideoSortSelect"
          className="blog-filter-select"
          aria-label="Sort videos"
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
        <div className="archive-bulk-bar" id="archiveVideoBulkBar" style={{ display: 'flex' }}>
          <span id="archiveVideoBulkCount">{selectedIds.length} selected</span>
          <button
            type="button"
            className="btn btn-ghost"
            id="archiveVideoBulkClearBtn"
            onClick={() => setSelectedIds([])}
          >
            Clear selection
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            id="archiveVideoBulkEditTagsBtn"
            onClick={() => setBulkTagOpen(true)}
          >
            Edit tags
          </button>
          <button
            type="button"
            className="btn btn-danger"
            id="archiveVideoBulkDeleteBtn"
            disabled={bulkDeleteLabel !== null}
            onClick={handleBulkDelete}
          >
            {bulkDeleteLabel || 'Delete selected'}
          </button>
        </div>
      )}

      <div className="thumb-grid" id="archiveVideoGrid">
        {!archiveVideos.length && archiveVideosLoading ? (
          <LoadingBar label="Loading videos..." />
        ) : filtered.length === 0 ? (
          <p className="blog-empty-note">
            {archiveVideos.length
              ? 'No videos match your search/filter.'
              : 'No videos yet — check back soon.'}
          </p>
        ) : (
          visibleItems.map((v) => {
            const safeThumb = sanitizeMediaUrl(v.thumbnail_data, {
              allowDataImage: true,
              allowBlob: true,
            });
            const checked = selectedIds.includes(v.id);
            return (
              <div key={v.id} className="art-card-wrap">
                {isAdminAuthed && !isDemo && (
                  <input
                    type="checkbox"
                    className="archive-select-checkbox"
                    checked={checked}
                    aria-label="Select this video"
                    onChange={(e) => {
                      if (e.target.checked) setSelectedIds((prev) => [...prev, v.id]);
                      else setSelectedIds((prev) => prev.filter((x) => x !== v.id));
                    }}
                  />
                )}
                <button
                  type="button"
                  className="art-card"
                  onClick={() => setModalVideoId(v.id)}
                >
                  {safeThumb ? (
                    <img
                      className="art-card-image archive-video-card-image"
                      src={safeThumb}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  ) : (
                    <div className="art-card-placeholder archive-video-card-image">
                      no thumbnail yet
                    </div>
                  )}
                  <p className="art-card-title">{v.title || 'Untitled'}</p>
                  <p className="art-card-date">Uploaded {formatBlogDate(v.created_at)}</p>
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
            onClick={() => setVisibleLimit((n) => n + VIDEOS_PER_PAGE)}
          >
            Load more ({filtered.length - visibleItems.length} remaining)
          </button>
        </div>
      )}

      <ArchiveVideoModal
        video={modalVideo}
        isDemo={isDemo}
        canNavigate={filtered.length >= 2}
        onClose={() => setModalVideoId(null)}
        onNavigate={navigateModal}
        onEdit={startEdit}
      />

      <ArchiveBulkTagModal
        isOpen={bulkTagOpen}
        nounPlural="videos"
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
            const vid = archiveVideos.find((v) => v.id === selectedIds[i]);
            if (!vid) continue;
            const nextTags = getVideoTagNames(vid).filter((t) => !removeList.includes(t));
            addList.forEach((t) => {
              if (!nextTags.includes(t)) nextTags.push(t);
            });
            try {
              await saveItemTags('archive_video_tags', 'video_id', vid.id, nextTags);
            } catch {
              failures++;
            }
          }
          setBulkTagOpen(false);
          setSelectedIds([]);
          await loadArchiveVideos();
          if (failures) {
            await showAlert(`${failures} of ${selectedIds.length} video${selectedIds.length > 1 ? 's' : ''} failed to update, sorry auntie :<`);
          }
        }}
      />
    </div>
  );
}
