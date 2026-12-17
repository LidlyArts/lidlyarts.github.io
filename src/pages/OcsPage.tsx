import { useEffect, useMemo, useRef, useState } from 'react';
import { DEMO_OCS, OC_FIELD_DEFS, OC_SECTION_DEFS } from '../data/constants';
import { useAuth } from '../context/AuthContext';
import { useDialog } from '../context/DialogContext';
import { useHelper } from '../context/HelperContext';
import { useSiteData } from '../context/SiteDataContext';
import { sanitizeHexColor, sanitizeMediaUrl } from '../lib/sanitize';
import type { OcCharacter } from '../types';
import { EditIcon } from '../components/common/Icons';
import { LoadingBar } from '../components/common/LoadingBar';
import { TagFilterDropdown } from '../components/common/TagFilterDropdown';
import { OcEditorModal } from '../components/modals/OcEditorModal';

function OcMediaCarousel({ images }: { images: string[] }) {
  const safeImages = images
    .map((src) => sanitizeMediaUrl(src, { allowDataImage: true, allowBlob: true }))
    .filter((s): s is string => Boolean(s));
  const [index, setIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  if (safeImages.length === 0) {
    return <div className="oc-card-placeholder">no image yet</div>;
  }
  if (safeImages.length === 1) {
    return <img className="oc-card-single-image" src={safeImages[0]} alt="" loading="lazy" decoding="async" />;
  }

  const go = (next: number) => {
    const count = safeImages.length;
    setIndex(((next % count) + count) % count);
  };

  return (
    <div
      className="oc-carousel"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') go(index - 1);
        if (e.key === 'ArrowRight') go(index + 1);
      }}
      onTouchStart={(e) => {
        touchStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (touchStartX.current == null) return;
        const dx = e.changedTouches[0].clientX - touchStartX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchStartX.current = null;
      }}
    >
      <div
        className="oc-carousel-track"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {safeImages.map((src, i) => (
          <img key={i} src={src} alt="" loading="lazy" decoding="async" />
        ))}
      </div>
      <button
        type="button"
        className="oc-carousel-arrow oc-carousel-prev"
        aria-label="Previous image"
        onClick={() => go(index - 1)}
      >
        &lsaquo;
      </button>
      <button
        type="button"
        className="oc-carousel-arrow oc-carousel-next"
        aria-label="Next image"
        onClick={() => go(index + 1)}
      >
        &rsaquo;
      </button>
      <div className="oc-carousel-dots">
        {safeImages.map((_, i) => (
          <span
            key={i}
            className={`oc-carousel-dot${i === index ? ' active' : ''}`}
            onClick={() => go(i)}
          />
        ))}
      </div>
    </div>
  );
}

export function OcsPage({ isActive }: { isActive: boolean }) {
  const { isAdminAuthed } = useAuth();
  const { showAlert, showConfirm } = useDialog();
  const { openHelper } = useHelper();
  const { ocs, ocsLoading, ensureOcsLoaded, deleteOc } = useSiteData();

  useEffect(() => {
    ensureOcsLoaded();
  }, [ensureOcsLoaded]);

  const [search, setSearch] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [sortBy, setSortBy] = useState<'date_asc' | 'date_desc' | 'name_asc' | 'name_desc'>('date_asc');

  const [editorOpen, setEditorOpen] = useState(false);
  const [editingOc, setEditingOc] = useState<OcCharacter | null>(null);

  const isDemo = ocs.length === 0;
  const items = isDemo ? DEMO_OCS : ocs;

  const availableTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((oc) => (oc.tags || []).forEach((t) => set.add(t)));
    return Array.from(set).sort();
  }, [items]);

  const activeFilterTags = useMemo(
    () => selectedTags.filter((t) => availableTags.includes(t)),
    [selectedTags, availableTags]
  );

  const filtered = useMemo(() => {
    let list = items.slice().sort((a, b) => {
      if (sortBy === 'date_desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'name_desc') return (b.name || '').localeCompare(a.name || '');
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });

    if (activeFilterTags.length) {
      list = list.filter((oc) => activeFilterTags.some((t) => (oc.tags || []).includes(t)));
    }
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (oc) =>
          (oc.tags || []).some((t) => t.toLowerCase().includes(q)) ||
          (oc.name || '').toLowerCase().includes(q) ||
          (oc.nickname || '').toLowerCase().includes(q)
      );
    }
    return list;
  }, [items, sortBy, activeFilterTags, search]);

  const handleDeleteOc = async (id: number) => {
    if (!(await showConfirm('Delete this OC?'))) return;
    const ok = await deleteOc(id);
    if (!ok) {
      await showAlert('Delete failed — check the console for details.');
    }
  };

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-ocs">
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        OC&apos;s
      </h1>
      <p className="tagline">Original characters, their stats, and their nonsense.</p>

      {isAdminAuthed && (
        <button
          type="button"
          className="btn btn-primary"
          id="addOcBtn"
          style={{ display: 'block', marginBottom: 32 }}
          onClick={() => {
            setEditingOc(null);
            setEditorOpen(true);
          }}
        >
          + Add new OC
        </button>
      )}

      <div className="archive-toolbar">
        <input
          type="text"
          id="ocSearchInput"
          className="archive-search-input"
          placeholder="Search OCs or tags..."
          aria-label="Search OCs or tags"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <TagFilterDropdown
          availableTags={availableTags}
          selectedTags={activeFilterTags}
          onChange={setSelectedTags}
        />
        <select
          id="ocSortSelect"
          className="blog-filter-select"
          aria-label="Sort OCs"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
        >
          <option value="date_asc">Oldest first</option>
          <option value="date_desc">Newest first</option>
          <option value="name_asc">Name (A-Z)</option>
          <option value="name_desc">Name (Z-A)</option>
        </select>
      </div>

      <div className="oc-gallery" id="ocGallery">
        {!ocs.length && ocsLoading ? (
          <LoadingBar label="Loading OCs..." />
        ) : filtered.length === 0 ? (
          <p className="blog-empty-note">No OCs match your search/filter.</p>
        ) : (
          filtered.map((oc) => {
            const safeBg = sanitizeHexColor(oc.background_color);
            const hasFacts =
              OC_FIELD_DEFS.some(([key]) => Boolean(oc[key])) ||
              (oc.custom_fields || []).some((f) => Boolean(f.value));

            return (
              <div
                key={oc.id}
                className="oc-card"
                style={safeBg ? { background: safeBg } : undefined}
              >
                <div className="oc-card-media">
                  <OcMediaCarousel images={oc.images || []} />
                </div>
                <div className="oc-card-body">
                  <h2 className="oc-card-name">
                    {oc.name || 'Unnamed'}
                    {oc.nickname && (
                      <>
                        {' '}
                        <span className="oc-card-nickname">&quot;{oc.nickname}&quot;</span>
                      </>
                    )}
                  </h2>

                  {hasFacts && (
                    <div className="oc-card-facts">
                      {OC_FIELD_DEFS.map(([key, label]) => {
                        const val = oc[key];
                        if (!val || typeof val !== 'string') return null;
                        return (
                          <div key={String(key)}>
                            <span className="oc-fact-label">{label}</span>
                            <span className="oc-fact-value">{val}</span>
                          </div>
                        );
                      })}
                      {(oc.custom_fields || []).map((f, idx) =>
                        f.value ? (
                          <div key={`cf-${idx}`}>
                            <span className="oc-fact-label">{f.label || 'Field'}</span>
                            <span className="oc-fact-value">{f.value}</span>
                          </div>
                        ) : null
                      )}
                    </div>
                  )}

                  {OC_SECTION_DEFS.map(([key, label]) => {
                    const val = oc[key];
                    if (!val || typeof val !== 'string') return null;
                    return (
                      <div key={String(key)} className="oc-card-section">
                        <p className="oc-card-section-label">{label}</p>
                        <p className="oc-card-section-text">{val}</p>
                      </div>
                    );
                  })}

                  <div className="oc-card-actions">
                    {oc.talk_enabled !== false && (
                      <button
                        type="button"
                        className="btn btn-primary oc-talk-btn"
                        onClick={() => {
                          const lines =
                            oc.dialogue && oc.dialogue.length
                              ? oc.dialogue
                              : [`${oc.name || 'They'} don't have anything set up to say yet.`];
                          openHelper(lines, oc.name || null, oc.talk_avatar || null);
                        }}
                      >
                        Talk to {oc.name || 'them'}
                      </button>
                    )}
                    {isAdminAuthed && !isDemo && (
                      <div className="blog-admin-actions oc-admin-actions" style={{ display: 'flex' }}>
                        <button
                          type="button"
                          className="blog-edit-btn blog-icon-btn oc-edit-btn"
                          title="Edit"
                          aria-label="Edit"
                          onClick={() => {
                            setEditingOc(oc);
                            setEditorOpen(true);
                          }}
                        >
                          <EditIcon />
                        </button>
                        <button
                          type="button"
                          className="blog-delete-btn oc-delete-btn"
                          onClick={() => handleDeleteOc(oc.id)}
                        >
                          Delete OC
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <OcEditorModal
        isOpen={editorOpen}
        editingOc={editingOc}
        onClose={() => {
          setEditorOpen(false);
          setEditingOc(null);
        }}
      />
    </div>
  );
}
