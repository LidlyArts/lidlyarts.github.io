import { useState } from 'react';
import { useDialog } from '../context/DialogContext';
import { useSiteData } from '../context/SiteDataContext';
import { assetUrl } from '../lib/format';
import { VIDEO_BUCKET, supabase, supabaseConfigured } from '../lib/supabase';
import type { PageId } from '../types';

interface ArchivePageProps {
  isActive: boolean;
  onNavigate: (page: PageId) => void;
  onLuckyPick: (type: 'video' | 'artwork', id: number) => void;
}

export function ArchivePage({ isActive, onNavigate, onLuckyPick }: ArchivePageProps) {
  const { showAlert } = useDialog();
  const {
    archiveVideos,
    archiveArtwork,
    ensureArchiveVideosLoaded,
    ensureArchiveArtworkLoaded,
  } = useSiteData();
  const [picking, setPicking] = useState(false);

  const handleLucky = async () => {
    setPicking(true);
    await Promise.all([ensureArchiveVideosLoaded(), ensureArchiveArtworkLoaded()]);
    setPicking(false);

    let videos = archiveVideos;
    let artworks = archiveArtwork;
    if (!videos.length && !artworks.length && supabaseConfigured && supabase) {
      const [vRes, aRes] = await Promise.all([
        supabase.from('archive_videos').select('id').limit(200),
        supabase.from('archive_artwork').select('id').limit(600),
      ]);
      videos = (vRes.data as typeof archiveVideos) || [];
      artworks = (aRes.data as typeof archiveArtwork) || [];
    }

    const pool: Array<{ type: 'video' | 'artwork'; id: number }> = [
      ...videos.map((v) => ({ type: 'video' as const, id: v.id })),
      ...artworks.map((a) => ({ type: 'artwork' as const, id: a.id })),
    ];
    if (pool.length === 0) {
      showAlert("There's nothing in the archive yet to be lucky about!");
      return;
    }
    const pick = pool[Math.floor(Math.random() * pool.length)];
    onLuckyPick(pick.type, pick.id);
  };

  void VIDEO_BUCKET;

  return (
    <div className={`page${isActive ? ' active' : ''}`} id="page-archive">
      <h1 className="hero-title" style={{ fontSize: 52 }}>
        Archive
      </h1>
      <p className="tagline">Old works, sorted into one place.</p>
      <div className="archive-landing-grid">
        <button
          type="button"
          className="archive-landing-card"
          onClick={() => onNavigate('archive-videos')}
        >
          <img src={assetUrl('archive-videos.png')} alt="A CRT television" />
          <p className="archive-landing-label">Videos</p>
        </button>
        <button
          type="button"
          className="archive-landing-card"
          onClick={() => onNavigate('archive-art')}
        >
          <img src={assetUrl('archive-art.png')} alt="A blank canvas on an easel" />
          <p className="archive-landing-label">Art</p>
        </button>
      </div>
      <button
        type="button"
        className="btn btn-primary"
        id="archiveLuckyBtn"
        style={{ display: 'block', margin: '28px auto 0' }}
        disabled={picking}
        onClick={handleLucky}
      >
        {picking ? 'Rolling...' : "I'm Feeling Lucky"}
      </button>
    </div>
  );
}
