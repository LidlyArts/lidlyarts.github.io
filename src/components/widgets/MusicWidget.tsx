import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { SONGS } from '../../data/constants';
import { formatMusicTime } from '../../lib/format';

interface FloatingNote {
  id: number;
  symbol: string;
  left: string;
  drift: string;
}

const NOTE_SYMBOLS = ['♪', '♫', '♩', '♬'];

export function MusicWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [songLoaded, setSongLoaded] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(70);
  const [muted, setMuted] = useState(false);
  const [tracklistOpen, setTracklistOpen] = useState(false);
  const [notes, setNotes] = useState<FloatingNote[]>([]);

  const audioRef = useRef<HTMLAudioElement>(null);
  const noteIdRef = useRef(1);
  const noteTimersRef = useRef<number[]>([]);

  const spawnMusicNotes = useCallback(() => {
    for (let i = 0; i < 6; i++) {
      const t1 = window.setTimeout(() => {
        const id = noteIdRef.current++;
        const note: FloatingNote = {
          id,
          symbol: NOTE_SYMBOLS[Math.floor(Math.random() * NOTE_SYMBOLS.length)],
          left: `${35 + Math.random() * 30}%`,
          drift: `${Math.random() * 50 - 25}px`,
        };
        setNotes((prev) => [...prev, note]);
        const t2 = window.setTimeout(() => {
          setNotes((prev) => prev.filter((n) => n.id !== id));
        }, 1800);
        noteTimersRef.current.push(t2);
      }, i * 220);
      noteTimersRef.current.push(t1);
    }
  }, []);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = 0.7;
    }
    const timers = noteTimersRef.current;
    return () => {
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  const playMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio || !SONGS.length) return;
    audio.play().catch(() => {});
    setIsPlaying(true);
    spawnMusicNotes();
  }, [spawnMusicNotes]);

  const pauseMusic = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.pause();
    setIsPlaying(false);
  }, []);

  const loadSong = useCallback(
    (index: number, autoplay: boolean) => {
      const audio = audioRef.current;
      if (!audio || !SONGS.length) return;
      const nextIdx = ((index % SONGS.length) + SONGS.length) % SONGS.length;
      setCurrentIndex(nextIdx);
      setSongLoaded(true);
      setProgress(0);
      setCurrentTime(0);
      audio.src = SONGS[nextIdx].src;
      if (autoplay) {
        playMusic();
      }
    },
    [playMusic]
  );

  const currentSong = SONGS[currentIndex] || SONGS[0];

  return (
    <>
      <div className={`music-widget${isOpen ? ' open' : ''}`} id="musicWidget">
        <button
          type="button"
          className="music-tab"
          id="musicTab"
          aria-label="Open music player"
          aria-expanded={isOpen}
          onClick={() => {
            const opening = !isOpen;
            setIsOpen(opening);
            if (opening && !songLoaded) {
              loadSong(0, true);
            }
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 18V5l12-2v13" />
            <circle cx="6" cy="18" r="3" />
            <circle cx="18" cy="16" r="3" />
          </svg>
        </button>

        <div className="music-player">
          <div className="music-notes" id="musicNotes">
            {notes.map((n) => (
              <span
                key={n.id}
                className="music-note"
                style={{ left: n.left, '--drift': n.drift } as CSSProperties}
              >
                {n.symbol}
              </span>
            ))}
          </div>

          <div className="turntable">
            <div className={`tonearm${isPlaying ? ' playing' : ''}`} id="tonearm" />
            <div className={`vinyl${isPlaying ? ' spinning' : ''}`} id="vinyl">
              <div className="vinyl-label">
                <svg className="vinyl-label-text" viewBox="0 0 100 100" aria-hidden="true">
                  <path id="vinylLabelCurve" d="M18,52 a32,32 0 1,1 64,0" fill="none" />
                  <text textAnchor="middle">
                    <textPath href="#vinylLabelCurve" startOffset="50%">
                      LIDLYARTS
                    </textPath>
                  </text>
                </svg>
              </div>
            </div>
          </div>

          <p className="music-title" id="musicTitle">
            {currentSong?.title || 'Kindertijd'}
          </p>
          <p className="music-artist" id="musicArtist">
            {currentSong?.artist || ''}
          </p>

          <div className="music-progress-row">
            <span className="music-time" id="musicCurrentTime">
              {formatMusicTime(currentTime)}
            </span>
            <input
              type="range"
              className="music-progress"
              id="musicProgress"
              min={0}
              max={100}
              value={progress}
              aria-label="Seek"
              style={{ '--fill': `${progress}%` } as CSSProperties}
              onChange={(e) => {
                const val = Number(e.target.value);
                setProgress(val);
                const audio = audioRef.current;
                if (audio && audio.duration) {
                  audio.currentTime = (val / 100) * audio.duration;
                }
              }}
            />
            <span className="music-time" id="musicDuration">
              {formatMusicTime(duration)}
            </span>
          </div>

          <div className="music-controls">
            <button
              type="button"
              className="music-control-btn"
              id="musicPrevBtn"
              aria-label="Previous track"
              onClick={() => loadSong(currentIndex - 1, true)}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M6 6h2v12H6zM18 6L8 12l10 6z" />
              </svg>
            </button>
            <button
              type="button"
              className="music-control-btn music-play-btn"
              id="musicPlayBtn"
              aria-label={isPlaying ? 'Pause' : 'Play'}
              onClick={() => {
                if (!SONGS.length) return;
                if (!songLoaded) {
                  loadSong(0, true);
                  return;
                }
                if (isPlaying) pauseMusic();
                else playMusic();
              }}
            >
              {isPlaying ? (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <rect x="6" y="5" width="4" height="14" />
                  <rect x="14" y="5" width="4" height="14" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M8 5v14l11-7z" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="music-control-btn"
              id="musicNextBtn"
              aria-label="Next track"
              onClick={() => loadSong(currentIndex + 1, true)}
            >
              <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M16 6h2v12h-2zM6 6l10 6-10 6z" />
              </svg>
            </button>
          </div>

          <div className="music-volume-row">
            <button
              type="button"
              className="music-mute-btn"
              aria-label={muted ? 'Unmute' : 'Mute'}
              aria-pressed={muted}
              onClick={() => {
                const nextMuted = !muted;
                setMuted(nextMuted);
                if (audioRef.current) {
                  audioRef.current.muted = nextMuted;
                }
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 5 6 9H2v6h4l5 4z" />
                {muted ? (
                  <path d="m22 9-6 6M16 9l6 6" />
                ) : (
                  <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                )}
              </svg>
            </button>
            <input
              type="range"
              className="music-volume"
              id="musicVolume"
              min={0}
              max={100}
              value={muted ? 0 : volume}
              aria-label="Volume"
              style={{ '--fill': `${muted ? 0 : volume}%` } as CSSProperties}
              onChange={(e) => {
                const val = Number(e.target.value);
                setVolume(val);
                setMuted(val === 0);
                if (audioRef.current) {
                  audioRef.current.muted = val === 0;
                  audioRef.current.volume = val / 100;
                }
              }}
            />
          </div>

          <button
            type="button"
            className="music-tracklist-toggle"
            aria-expanded={tracklistOpen}
            onClick={() => setTracklistOpen((o) => !o)}
          >
            {tracklistOpen ? 'Hide tracks' : `Tracks (${SONGS.length})`}
          </button>

          {tracklistOpen && (
            <div className="music-tracklist" role="list">
              {SONGS.map((song, idx) => (
                <button
                  key={song.src}
                  type="button"
                  role="listitem"
                  className={`music-tracklist-item${idx === currentIndex ? ' active' : ''}`}
                  onClick={() => loadSong(idx, true)}
                >
                  <span className="music-tracklist-num">{idx + 1}.</span>
                  <span className="music-tracklist-title">{song.title}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <audio
        ref={audioRef}
        id="musicAudio"
        preload="metadata"
        onTimeUpdate={() => {
          const audio = audioRef.current;
          if (!audio || !audio.duration) return;
          setCurrentTime(audio.currentTime);
          setProgress((audio.currentTime / audio.duration) * 100);
        }}
        onLoadedMetadata={() => {
          const audio = audioRef.current;
          if (!audio) return;
          setDuration(audio.duration);
        }}
        onEnded={() => {
          loadSong(currentIndex + 1, true);
        }}
      />
    </>
  );
}
