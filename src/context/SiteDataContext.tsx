import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { DEFAULT_PRICING, REACTION_TYPES } from '../data/constants';
import { mergePricingSafely } from '../lib/format';
import { extractInlineImageUrls } from '../lib/sanitize';
import { deleteImageByUrl } from '../lib/storage';
import {
  BOARD_ROW_ID,
  PRICING_ROW_ID,
  VIDEO_BUCKET,
  supabase,
  supabaseConfigured,
} from '../lib/supabase';
import type {
  ArchiveArtwork,
  ArchiveVideo,
  ArtPiece,
  BlogPost,
  BoardState,
  FanArtPiece,
  OcCharacter,
  PricingConfig,
  ReactionKey,
} from '../types';

interface SiteDataContextValue {
  board: BoardState;
  boardLoading: boolean;
  pricing: PricingConfig;
  blogPosts: BlogPost[];
  blogPostsLoading: boolean;
  artPieces: ArtPiece[];
  artPiecesLoading: boolean;
  fanArt: FanArtPiece[];
  fanArtLoading: boolean;
  ocs: OcCharacter[];
  ocsLoading: boolean;
  archiveVideos: ArchiveVideo[];
  archiveVideosLoading: boolean;
  archiveArtwork: ArchiveArtwork[];
  archiveArtworkLoading: boolean;
  ensureBoardLoaded: () => Promise<void>;
  ensurePricingLoaded: () => Promise<void>;
  ensureArtLoaded: () => Promise<void>;
  ensureBlogLoaded: () => Promise<void>;
  ensureFanArtLoaded: () => Promise<void>;
  ensureOcsLoaded: () => Promise<void>;
  ensureArchiveVideosLoaded: () => Promise<void>;
  ensureArchiveArtworkLoaded: () => Promise<void>;
  saveBoard: (next: BoardState) => Promise<boolean>;
  savePricing: (next: PricingConfig) => Promise<boolean>;
  ensureFullBlogPostImages: (post: BlogPost) => Promise<string[] | undefined>;
  unpinOtherPosts: (exceptId: number | null) => Promise<void>;
  togglePinBlogPost: (id: number) => Promise<boolean>;
  saveBlogPost: (
    fields: Omit<BlogPost, 'id' | 'created_at'>,
    editingId: number | null
  ) => Promise<boolean>;
  deleteBlogPost: (id: number) => Promise<boolean>;
  reactToPost: (post: BlogPost, key: ReactionKey) => Promise<void>;
  ensureFullArtPieceImage: (piece: ArtPiece) => Promise<string | null>;
  saveArtPiece: (
    fields: Omit<ArtPiece, 'id' | 'created_at'>,
    editingId: number | null
  ) => Promise<boolean>;
  reorderArtPieces: (ordered: ArtPiece[]) => Promise<boolean>;
  deleteArtPiece: (id: number) => Promise<boolean>;
  saveFanArt: (
    fields: Omit<FanArtPiece, 'id' | 'created_at'>,
    editingId: number | null
  ) => Promise<boolean>;
  deleteFanArt: (id: number) => Promise<boolean>;
  saveOc: (
    fields: Omit<OcCharacter, 'id' | 'created_at'>,
    editingId: number | null
  ) => Promise<boolean>;
  deleteOc: (id: number) => Promise<boolean>;
  loadArchiveVideos: () => Promise<void>;
  saveArchiveVideo: (
    fields: {
      title: string;
      description: string;
      thumbnail_data: string | null;
      video_path?: string;
      video_url?: string;
    },
    tags: string[],
    editingId: number | null
  ) => Promise<boolean>;
  deleteArchiveVideo: (id: number) => Promise<boolean>;
  loadArchiveArtwork: () => Promise<void>;
  ensureFullArchiveArtworkImage: (art: ArchiveArtwork) => Promise<string | null>;
  saveArchiveArtwork: (
    fields: {
      title: string;
      description: string;
      alt_text?: string;
      image_data: string | null;
      image_name: string;
      thumbnail_data: string | null;
    },
    tags: string[],
    editingId: number | null
  ) => Promise<boolean>;
  deleteArchiveArtwork: (id: number) => Promise<boolean>;
  saveItemTags: (
    junctionTable: string,
    idColumn: string,
    itemId: number,
    tagNames: string[]
  ) => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | null>(null);

const INITIAL_BOARD: BoardState = {
  current: '',
  backlog: [],
  slots: 0,
  commissionsOpen: true,
  announcementTitle: '',
  announcementText: '',
  announcementEnabled: false,
};

const VALID_REACTION_KEYS = new Set<string>(REACTION_TYPES.map((r) => r.key));

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === '42703' ||
    err.code === 'PGRST204' ||
    /column .* does not exist/i.test(err.message || '') ||
    /could not find .* column/i.test(err.message || '')
  );
}

function isMissingRpcError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === 'PGRST202' ||
    err.code === '42883' ||
    /could not find the function/i.test(err.message || '')
  );
}

export function getReactedSet(postId: number): Set<string> {
  try {
    const raw = localStorage.getItem(`lidlyarts_reactions_${postId}`);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function markReacted(postId: number, key: string): void {
  const set = getReactedSet(postId);
  set.add(key);
  try {
    localStorage.setItem(`lidlyarts_reactions_${postId}`, JSON.stringify(Array.from(set)));
  } catch {
    // Ignore storage quota errors
  }
}

export function SiteDataProvider({ children }: { children: ReactNode }) {
  const [board, setBoard] = useState<BoardState>(INITIAL_BOARD);
  const [boardLoading, setBoardLoading] = useState(supabaseConfigured);
  const [pricing, setPricing] = useState<PricingConfig>(() => structuredClone(DEFAULT_PRICING));

  const [blogPosts, setBlogPosts] = useState<BlogPost[]>([]);
  const [blogPostsLoading, setBlogPostsLoading] = useState(supabaseConfigured);

  const [artPieces, setArtPieces] = useState<ArtPiece[]>([]);
  const [artPiecesLoading, setArtPiecesLoading] = useState(supabaseConfigured);

  const [fanArt, setFanArt] = useState<FanArtPiece[]>([]);
  const [fanArtLoading, setFanArtLoading] = useState(supabaseConfigured);

  const [ocs, setOcs] = useState<OcCharacter[]>([]);
  const [ocsLoading, setOcsLoading] = useState(supabaseConfigured);

  const [archiveVideos, setArchiveVideos] = useState<ArchiveVideo[]>([]);
  const [archiveVideosLoading, setArchiveVideosLoading] = useState(supabaseConfigured);

  const [archiveArtwork, setArchiveArtwork] = useState<ArchiveArtwork[]>([]);
  const [archiveArtworkLoading, setArchiveArtworkLoading] = useState(supabaseConfigured);

  const nextLocalIdRef = useRef(-1);
  const nextLocalId = () => nextLocalIdRef.current--;

  const loadedRef = useRef<Record<string, boolean>>({});
  const inFlightRef = useRef<Record<string, Promise<void> | undefined>>({});

  const schemaCapsRef = useRef({
    artExtras: true,
    fanArtAlt: true,
    archiveArtAlt: true,
    reactionRpc: true,
  });

  const runOnce = useCallback((key: string, loader: () => Promise<void>): Promise<void> => {
    if (loadedRef.current[key]) return Promise.resolve();
    const existing = inFlightRef.current[key];
    if (existing) return existing;
    const p = loader().finally(() => {
      loadedRef.current[key] = true;
      delete inFlightRef.current[key];
    });
    inFlightRef.current[key] = p;
    return p;
  }, []);

  const ensureBoardLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setBoardLoading(false);
      return;
    }
    const sb = supabase;
    await runOnce('board', async () => {
      try {
        const res = await sb.from('commission_board').select('*').eq('id', BOARD_ROW_ID).single();
        setBoardLoading(false);
        if (res.error) {
          console.error('Load failed:', res.error);
          return;
        }
        if (res.data) {
          setBoard({
            current: res.data.current_project || '',
            backlog: res.data.backlog || [],
            slots: res.data.open_slots || 0,
            commissionsOpen: res.data.commissions_open !== false,
            announcementTitle: res.data.announcement_title || '',
            announcementText: res.data.announcement_text || '',
            announcementEnabled: !!res.data.announcement_enabled,
          });
        }
      } catch (err) {
        setBoardLoading(false);
        console.error('Load failed:', err);
      }
    });
  }, [runOnce]);

  const ensurePricingLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) return;
    const sb = supabase;
    await runOnce('pricing', async () => {
      try {
        const res = await sb
          .from('commission_pricing')
          .select('styles')
          .eq('id', PRICING_ROW_ID)
          .single();
        if (res.error) {
          console.error('Pricing load failed:', res.error);
          return;
        }
        if (res.data?.styles) {
          setPricing((prev) => mergePricingSafely(prev, res.data.styles));
        }
      } catch (err) {
        console.error('Pricing load failed:', err);
      }
    });
  }, [runOnce]);

  const ensureArtLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setArtPiecesLoading(false);
      return;
    }
    const sb = supabase;
    await runOnce('art', async () => {
      try {
        const res = await sb
          .from('art_pieces')
          .select('id, title, piece_date, description, alt_text, sort_order, image_name, thumbnail_data, created_at')
          .order('created_at', { ascending: false });
        let data: unknown = res.data;
        let error = res.error;
        if (error && isMissingColumnError(error)) {
          schemaCapsRef.current.artExtras = false;
          const fallback = await sb
            .from('art_pieces')
            .select('id, title, piece_date, description, image_name, thumbnail_data, created_at')
            .order('created_at', { ascending: false });
          data = fallback.data;
          error = fallback.error;
        }
        setArtPiecesLoading(false);
        if (error) {
          console.error('Art load failed, sorry auntie,:', error);
          return;
        }
        setArtPieces((data as ArtPiece[]) || []);
      } catch (err) {
        setArtPiecesLoading(false);
        console.error('Art load failed, sorry auntie,:', err);
      }
    });
  }, [runOnce]);

  const ensureBlogLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setBlogPostsLoading(false);
      return;
    }
    const sb = supabase;
    await runOnce('blog', async () => {
      try {
        const res = await sb
          .from('blog_posts')
          .select('id, title, body, tags, pinned, reactions, thumbnails, created_at')
          .order('created_at', { ascending: false });
        setBlogPostsLoading(false);
        if (res.error) {
          console.error('Blog load failed:', res.error);
          return;
        }
        setBlogPosts((res.data as BlogPost[]) || []);
      } catch (err) {
        setBlogPostsLoading(false);
        console.error('Blog load failed:', err);
      }
    });
  }, [runOnce]);

  const ensureFanArtLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setFanArtLoading(false);
      return;
    }
    const sb = supabase;
    await runOnce('fanArt', async () => {
      try {
        const res = await sb
          .from('fan_art')
          .select('id, image_url, credit, alt_text, created_at')
          .order('created_at', { ascending: false });
        let data: unknown = res.data;
        let error = res.error;
        if (error && isMissingColumnError(error)) {
          schemaCapsRef.current.fanArtAlt = false;
          const fallback = await sb
            .from('fan_art')
            .select('id, image_url, credit, created_at')
            .order('created_at', { ascending: false });
          data = fallback.data;
          error = fallback.error;
        }
        setFanArtLoading(false);
        if (error) {
          console.error('Fan art load failed:', error);
          return;
        }
        setFanArt((data as FanArtPiece[]) || []);
      } catch (err) {
        setFanArtLoading(false);
        console.error('Fan art load failed:', err);
      }
    });
  }, [runOnce]);

  const ensureOcsLoaded = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setOcsLoading(false);
      return;
    }
    const sb = supabase;
    await runOnce('ocs', async () => {
      try {
        const res = await sb
          .from('oc_characters')
          .select('*')
          .order('created_at', { ascending: true });
        setOcsLoading(false);
        if (res.error) {
          console.error('OC load failed:', res.error);
          return;
        }
        setOcs((res.data as OcCharacter[]) || []);
      } catch (err) {
        setOcsLoading(false);
        console.error('OC load failed:', err);
      }
    });
  }, [runOnce]);

  const loadArchiveVideos = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setArchiveVideosLoading(false);
      return;
    }
    try {
      const result = await supabase
        .from('archive_videos')
        .select('*, archive_video_tags(archive_tags(id,name))')
        .order('created_at', { ascending: false });
      setArchiveVideosLoading(false);
      if (result.error) {
        console.error('Video archive load failed:', result.error);
        return;
      }
      setArchiveVideos((result.data as unknown as ArchiveVideo[]) || []);
    } catch (err) {
      setArchiveVideosLoading(false);
      console.error('Video archive load failed:', err);
    }
  }, []);

  const ensureArchiveVideosLoaded = useCallback(async () => {
    await runOnce('archiveVideos', loadArchiveVideos);
  }, [runOnce, loadArchiveVideos]);

  const loadArchiveArtwork = useCallback(async () => {
    if (!supabaseConfigured || !supabase) {
      setArchiveArtworkLoading(false);
      return;
    }
    try {
      const result = await supabase
        .from('archive_artwork')
        .select('id, title, description, alt_text, image_name, thumbnail_data, created_at, archive_artwork_tags(archive_tags(id,name))')
        .order('created_at', { ascending: false });
      let data: unknown = result.data;
      let error = result.error;
      if (error && isMissingColumnError(error)) {
        schemaCapsRef.current.archiveArtAlt = false;
        const fallback = await supabase
          .from('archive_artwork')
          .select('id, title, description, image_name, thumbnail_data, created_at, archive_artwork_tags(archive_tags(id,name))')
          .order('created_at', { ascending: false });
        data = fallback.data;
        error = fallback.error;
      }
      setArchiveArtworkLoading(false);
      if (error) {
        console.error('Artwork archive load failed:', error);
        return;
      }
      setArchiveArtwork((data as ArchiveArtwork[]) || []);
    } catch (err) {
      setArchiveArtworkLoading(false);
      console.error('Artwork archive load failed:', err);
    }
  }, []);

  const ensureArchiveArtworkLoaded = useCallback(async () => {
    await runOnce('archiveArtwork', loadArchiveArtwork);
  }, [runOnce, loadArchiveArtwork]);

  const saveBoard = useCallback(async (next: BoardState): Promise<boolean> => {
    setBoard(next);
    if (!supabaseConfigured || !supabase) return true;
    const res = await supabase
      .from('commission_board')
      .update({
        current_project: next.current,
        backlog: next.backlog,
        open_slots: next.slots,
        commissions_open: next.commissionsOpen,
        announcement_title: next.announcementTitle,
        announcement_text: next.announcementText,
        announcement_enabled: next.announcementEnabled,
      })
      .eq('id', BOARD_ROW_ID)
      .select()
      .single();
    if (res.error) {
      console.error('Save failed:', res.error);
      return false;
    }
    return true;
  }, []);

  const savePricing = useCallback(async (next: PricingConfig): Promise<boolean> => {
    setPricing(next);
    if (!supabaseConfigured || !supabase) return true;
    const payload = {
      ongezellig: {
        fullColor: next.ongezellig.fullColor,
        lineArt: next.ongezellig.lineArt,
        simpleBg: next.ongezellig.simpleBg,
        complexBg: next.ongezellig.complexBg,
      },
      own: {
        fullColor: next.own.fullColor,
        lineArt: next.own.lineArt,
        simpleBg: next.own.simpleBg,
        complexBg: next.own.complexBg,
      },
      pixel: {
        fullColor: next.pixel.fullColor,
        lineArt: next.pixel.lineArt,
        simpleBg: next.pixel.simpleBg,
        complexBg: next.pixel.complexBg,
      },
    };
    const res = await supabase
      .from('commission_pricing')
      .update({ styles: payload })
      .eq('id', PRICING_ROW_ID)
      .select()
      .single();
    if (res.error) {
      console.error('Save failed:', res.error);
      return false;
    }
    return true;
  }, []);

  const ensureFullBlogPostImages = useCallback(async (post: BlogPost) => {
    if (post.images || !supabaseConfigured || !supabase || !(post.id > 0)) {
      return post.images;
    }
    const res = await supabase.from('blog_posts').select('images').eq('id', post.id).single();
    if (!res.error && res.data) {
      const imgs = (res.data.images as string[]) || [];
      setBlogPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, images: imgs } : p)));
      return imgs;
    }
    return undefined;
  }, []);

  const unpinOtherPosts = useCallback(async (exceptId: number | null) => {
    setBlogPosts((prev) =>
      prev.map((p) => (p.id !== exceptId ? { ...p, pinned: false } : p))
    );
    if (supabaseConfigured && supabase) {
      let query = supabase.from('blog_posts').update({ pinned: false }).eq('pinned', true);
      if (exceptId != null) {
        query = query.neq('id', exceptId);
      }
      const res = await query;
      if (res.error) console.error('Unpin others failed:', res.error);
    }
  }, []);

  const togglePinBlogPost = useCallback(
    async (id: number): Promise<boolean> => {
      const post = blogPosts.find((p) => p.id === id);
      if (!post) return false;
      const makingPinned = !post.pinned;
      if (makingPinned) {
        await unpinOtherPosts(id);
      }
      if (supabaseConfigured && supabase && id > 0) {
        const res = await supabase.from('blog_posts').update({ pinned: makingPinned }).eq('id', id);
        if (res.error) {
          console.error('Pin toggle failed:', res.error);
          return false;
        }
      }
      setBlogPosts((prev) => prev.map((p) => (p.id === id ? { ...p, pinned: makingPinned } : p)));
      return true;
    },
    [blogPosts, unpinOtherPosts]
  );

  const saveBlogPost = useCallback(
    async (fields: Omit<BlogPost, 'id' | 'created_at'>, editingId: number | null): Promise<boolean> => {
      if (fields.pinned) {
        await unpinOtherPosts(editingId);
      }
      if (editingId != null) {
        if (supabaseConfigured && supabase && editingId > 0) {
          const res = await supabase
            .from('blog_posts')
            .update(fields)
            .eq('id', editingId)
            .select()
            .single();
          if (res.error) {
            console.error('Update failed:', res.error);
            return false;
          }
          setBlogPosts((prev) => prev.map((p) => (p.id === editingId ? (res.data as BlogPost) : p)));
        } else {
          setBlogPosts((prev) =>
            prev.map((p) => (p.id === editingId ? { ...p, ...fields } : p))
          );
        }
        return true;
      }

      const newPost = { ...fields, created_at: new Date().toISOString() };
      if (supabaseConfigured && supabase) {
        const res = await supabase.from('blog_posts').insert(newPost).select().single();
        if (res.error) {
          console.error('Publish failed:', res.error);
          return false;
        }
        setBlogPosts((prev) => [res.data as BlogPost, ...prev]);
      } else {
        setBlogPosts((prev) => [{ ...newPost, id: nextLocalId() }, ...prev]);
      }
      return true;
    },
    [unpinOtherPosts]
  );

  const deleteBlogPost = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('blog_posts').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      const deleted = res.data[0] as BlogPost;
      const inlineUrls = extractInlineImageUrls(deleted.body || '');
      await Promise.all((deleted.images || []).map(deleteImageByUrl));
      await Promise.all((deleted.thumbnails || []).map(deleteImageByUrl));
      await Promise.all(inlineUrls.map(deleteImageByUrl));
    }
    setBlogPosts((prev) => prev.filter((p) => p.id !== id));
    return true;
  }, []);

  const reactToPost = useCallback(async (post: BlogPost, key: ReactionKey): Promise<void> => {
    if (!VALID_REACTION_KEYS.has(key)) return;
    if (getReactedSet(post.id).has(key)) return;
    const nextReactions = { ...(post.reactions || {}) };
    nextReactions[key] = (nextReactions[key] || 0) + 1;
    markReacted(post.id, key);
    setBlogPosts((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, reactions: nextReactions } : p))
    );
    if (supabaseConfigured && supabase && post.id > 0) {
      if (schemaCapsRef.current.reactionRpc) {
        const rpcRes = await supabase.rpc('increment_blog_reaction', {
          p_post_id: post.id,
          p_key: key,
        });
        if (!rpcRes.error) {
          if (rpcRes.data && typeof rpcRes.data === 'object') {
            setBlogPosts((prev) =>
              prev.map((p) =>
                p.id === post.id
                  ? { ...p, reactions: rpcRes.data as BlogPost['reactions'] }
                  : p
              )
            );
          }
          return;
        }
        if (!isMissingRpcError(rpcRes.error)) {
          console.error('Reaction failed:', rpcRes.error);
          return;
        }
        schemaCapsRef.current.reactionRpc = false;
      }

      const res = await supabase
        .from('blog_posts')
        .update({ reactions: nextReactions })
        .eq('id', post.id);
      if (res.error) {
        console.error('Reaction failed:', res.error);
      }
    }
  }, []);

  const ensureFullArtPieceImage = useCallback(async (piece: ArtPiece): Promise<string | null> => {
    if (piece.image_data || !supabaseConfigured || !supabase || !(piece.id > 0)) {
      return piece.image_data || null;
    }
    const res = await supabase.from('art_pieces').select('image_data').eq('id', piece.id).single();
    if (!res.error && res.data) {
      const url = (res.data.image_data as string | null) ?? null;
      setArtPieces((prev) => prev.map((p) => (p.id === piece.id ? { ...p, image_data: url } : p)));
      return url;
    }
    return null;
  }, []);

  const saveArtPiece = useCallback(
    async (fields: Omit<ArtPiece, 'id' | 'created_at'>, editingId: number | null): Promise<boolean> => {
      const payload = schemaCapsRef.current.artExtras
        ? fields
        : {
            title: fields.title,
            piece_date: fields.piece_date,
            description: fields.description,
            image_data: fields.image_data,
            image_name: fields.image_name,
            thumbnail_data: fields.thumbnail_data,
          };

      if (editingId != null) {
        if (supabaseConfigured && supabase && editingId > 0) {
          const res = await supabase
            .from('art_pieces')
            .update(payload)
            .eq('id', editingId)
            .select()
            .single();
          if (res.error) {
            console.error('Update failed:', res.error);
            return false;
          }
          setArtPieces((prev) => prev.map((p) => (p.id === editingId ? (res.data as ArtPiece) : p)));
        } else {
          setArtPieces((prev) =>
            prev.map((p) => (p.id === editingId ? { ...p, ...fields } : p))
          );
        }
        return true;
      }

      const newPiece = { ...payload, created_at: new Date().toISOString() };
      if (supabaseConfigured && supabase) {
        const res = await supabase.from('art_pieces').insert(newPiece).select().single();
        if (res.error) {
          console.error('Publish failed:', res.error);
          return false;
        }
        setArtPieces((prev) => [res.data as ArtPiece, ...prev]);
      } else {
        setArtPieces((prev) => [{ ...fields, created_at: newPiece.created_at, id: nextLocalId() }, ...prev]);
      }
      return true;
    },
    []
  );

  const reorderArtPieces = useCallback(async (ordered: ArtPiece[]): Promise<boolean> => {
    const updated = ordered.map((piece, idx) => ({ ...piece, sort_order: idx + 1 }));
    setArtPieces(updated);
    if (!supabaseConfigured || !supabase || !schemaCapsRef.current.artExtras) return true;
    const results = await Promise.all(
      updated
        .filter((p) => p.id > 0)
        .map((p) => supabase!.from('art_pieces').update({ sort_order: p.sort_order }).eq('id', p.id))
    );
    return results.every((r) => !r.error);
  }, []);

  const deleteArtPiece = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('art_pieces').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      await deleteImageByUrl(res.data[0].image_data);
      await deleteImageByUrl(res.data[0].thumbnail_data);
    }
    setArtPieces((prev) => prev.filter((p) => p.id !== id));
    return true;
  }, []);

  const saveFanArt = useCallback(
    async (fields: Omit<FanArtPiece, 'id' | 'created_at'>, editingId: number | null): Promise<boolean> => {
      const payload = schemaCapsRef.current.fanArtAlt
        ? fields
        : { image_url: fields.image_url, credit: fields.credit };

      if (editingId != null) {
        if (supabaseConfigured && supabase && editingId > 0) {
          const res = await supabase
            .from('fan_art')
            .update(payload)
            .eq('id', editingId)
            .select()
            .single();
          if (res.error) {
            console.error('Update failed:', res.error);
            return false;
          }
          setFanArt((prev) => prev.map((p) => (p.id === editingId ? (res.data as FanArtPiece) : p)));
        } else {
          setFanArt((prev) => prev.map((p) => (p.id === editingId ? { ...p, ...fields } : p)));
        }
        return true;
      }

      const newPiece = { ...payload, created_at: new Date().toISOString() };
      if (supabaseConfigured && supabase) {
        const res = await supabase.from('fan_art').insert(newPiece).select().single();
        if (res.error) {
          console.error('Publish failed:', res.error);
          return false;
        }
        setFanArt((prev) => [res.data as FanArtPiece, ...prev]);
      } else {
        setFanArt((prev) => [{ ...fields, created_at: newPiece.created_at, id: nextLocalId() }, ...prev]);
      }
      return true;
    },
    []
  );

  const deleteFanArt = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('fan_art').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      await deleteImageByUrl(res.data[0].image_url);
    }
    setFanArt((prev) => prev.filter((p) => p.id !== id));
    return true;
  }, []);

  const saveOc = useCallback(
    async (fields: Omit<OcCharacter, 'id' | 'created_at'>, editingId: number | null): Promise<boolean> => {
      if (editingId != null) {
        if (supabaseConfigured && supabase && editingId > 0) {
          const res = await supabase
            .from('oc_characters')
            .update(fields)
            .eq('id', editingId)
            .select()
            .single();
          if (res.error) {
            console.error('Update failed:', res.error);
            return false;
          }
          setOcs((prev) => prev.map((o) => (o.id === editingId ? (res.data as OcCharacter) : o)));
        } else {
          setOcs((prev) => prev.map((o) => (o.id === editingId ? { ...o, ...fields } : o)));
        }
        return true;
      }

      const newOc = { ...fields, created_at: new Date().toISOString() };
      if (supabaseConfigured && supabase) {
        const res = await supabase.from('oc_characters').insert(newOc).select().single();
        if (res.error) {
          console.error('Publish failed:', res.error);
          return false;
        }
        setOcs((prev) => [...prev, res.data as OcCharacter]);
      } else {
        setOcs((prev) => [...prev, { ...newOc, id: nextLocalId() }]);
      }
      return true;
    },
    []
  );

  const deleteOc = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('oc_characters').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      const deleted = res.data[0] as OcCharacter;
      await Promise.all((deleted.images || []).map(deleteImageByUrl));
      await deleteImageByUrl(deleted.talk_avatar);
    }
    setOcs((prev) => prev.filter((o) => o.id !== id));
    return true;
  }, []);

  const saveItemTags = useCallback(
    async (junctionTable: string, idColumn: string, itemId: number, tagNames: string[]) => {
      if (!supabaseConfigured || !supabase) return;
      if (tagNames.length) {
        const upsertRes = await supabase
          .from('archive_tags')
          .upsert(
            tagNames.map((name) => ({ name })),
            { onConflict: 'name' }
          );
        if (upsertRes.error) console.error('Tag upsert failed:', upsertRes.error);
      }
      const idByName: Record<string, number> = {};
      if (tagNames.length) {
        const tagRows = await supabase.from('archive_tags').select('id, name').in('name', tagNames);
        (tagRows.data || []).forEach((t: { id: number; name: string }) => {
          idByName[t.name] = t.id;
        });
      }
      await supabase.from(junctionTable).delete().eq(idColumn, itemId);
      const junctionRows = tagNames
        .filter((name) => idByName[name] != null)
        .map((name) => ({ [idColumn]: itemId, tag_id: idByName[name] }));
      if (junctionRows.length) {
        const insertRes = await supabase.from(junctionTable).insert(junctionRows);
        if (insertRes.error) console.error('Tag link failed:', insertRes.error);
      }
    },
    []
  );

  const saveArchiveVideo = useCallback(
    async (
      fields: {
        title: string;
        description: string;
        thumbnail_data: string | null;
        video_path?: string;
        video_url?: string;
      },
      tags: string[],
      editingId: number | null
    ): Promise<boolean> => {
      if (!supabaseConfigured || !supabase) return false;
      const res =
        editingId != null
          ? await supabase.from('archive_videos').update(fields).eq('id', editingId).select().single()
          : await supabase.from('archive_videos').insert(fields).select().single();
      if (res.error || !res.data) {
        console.error('Save failed:', res.error);
        return false;
      }
      await saveItemTags('archive_video_tags', 'video_id', res.data.id as number, tags);
      await loadArchiveVideos();
      return true;
    },
    [loadArchiveVideos, saveItemTags]
  );

  const deleteArchiveVideo = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('archive_videos').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      const deleted = res.data[0] as ArchiveVideo;
      if (deleted.video_path) {
        await supabase.storage.from(VIDEO_BUCKET).remove([deleted.video_path]);
      }
      await deleteImageByUrl(deleted.thumbnail_data);
    }
    setArchiveVideos((prev) => prev.filter((v) => v.id !== id));
    return true;
  }, []);

  const ensureFullArchiveArtworkImage = useCallback(
    async (art: ArchiveArtwork): Promise<string | null> => {
      if (art.image_data || !supabaseConfigured || !supabase || !(art.id > 0)) {
        return art.image_data || null;
      }
      const res = await supabase
        .from('archive_artwork')
        .select('image_data')
        .eq('id', art.id)
        .single();
      if (!res.error && res.data) {
        const url = (res.data.image_data as string | null) ?? null;
        setArchiveArtwork((prev) =>
          prev.map((a) => (a.id === art.id ? { ...a, image_data: url } : a))
        );
        return url;
      }
      return null;
    },
    []
  );

  const saveArchiveArtwork = useCallback(
    async (
      fields: {
        title: string;
        description: string;
        alt_text?: string;
        image_data: string | null;
        image_name: string;
        thumbnail_data: string | null;
      },
      tags: string[],
      editingId: number | null
    ): Promise<boolean> => {
      const payload = schemaCapsRef.current.archiveArtAlt
        ? fields
        : {
            title: fields.title,
            description: fields.description,
            image_data: fields.image_data,
            image_name: fields.image_name,
            thumbnail_data: fields.thumbnail_data,
          };

      if (editingId != null) {
        if (supabaseConfigured && supabase && editingId > 0) {
          const res = await supabase
            .from('archive_artwork')
            .update(payload)
            .eq('id', editingId)
            .select()
            .single();
          if (res.error) {
            console.error('Update failed:', res.error);
            return false;
          }
          await saveItemTags('archive_artwork_tags', 'artwork_id', editingId, tags);
          await loadArchiveArtwork();
        } else {
          setArchiveArtwork((prev) =>
            prev.map((a) => (a.id === editingId ? { ...a, ...fields, tags: tags.slice() } : a))
          );
        }
        return true;
      }

      if (supabaseConfigured && supabase) {
        const res = await supabase.from('archive_artwork').insert(payload).select().single();
        if (res.error || !res.data) {
          console.error('Publish failed:', res.error);
          return false;
        }
        await saveItemTags('archive_artwork_tags', 'artwork_id', res.data.id as number, tags);
        await loadArchiveArtwork();
      } else {
        setArchiveArtwork((prev) => [
          {
            ...fields,
            id: nextLocalId(),
            tags: tags.slice(),
            created_at: new Date().toISOString(),
          },
          ...prev,
        ]);
      }
      return true;
    },
    [loadArchiveArtwork, saveItemTags]
  );

  const deleteArchiveArtwork = useCallback(async (id: number): Promise<boolean> => {
    if (supabaseConfigured && supabase && id > 0) {
      const res = await supabase.from('archive_artwork').delete().eq('id', id).select();
      if (res.error || !res.data || !res.data.length) {
        console.error('Delete failed:', res.error || 'blocked by RLS');
        return false;
      }
      await deleteImageByUrl(res.data[0].image_data);
      await deleteImageByUrl(res.data[0].thumbnail_data);
    }
    setArchiveArtwork((prev) => prev.filter((a) => a.id !== id));
    return true;
  }, []);

  return (
    <SiteDataContext.Provider
      value={{
        board,
        boardLoading,
        pricing,
        blogPosts,
        blogPostsLoading,
        artPieces,
        artPiecesLoading,
        fanArt,
        fanArtLoading,
        ocs,
        ocsLoading,
        archiveVideos,
        archiveVideosLoading,
        archiveArtwork,
        archiveArtworkLoading,
        ensureBoardLoaded,
        ensurePricingLoaded,
        ensureArtLoaded,
        ensureBlogLoaded,
        ensureFanArtLoaded,
        ensureOcsLoaded,
        ensureArchiveVideosLoaded,
        ensureArchiveArtworkLoaded,
        saveBoard,
        savePricing,
        ensureFullBlogPostImages,
        unpinOtherPosts,
        togglePinBlogPost,
        saveBlogPost,
        deleteBlogPost,
        reactToPost,
        ensureFullArtPieceImage,
        saveArtPiece,
        reorderArtPieces,
        deleteArtPiece,
        saveFanArt,
        deleteFanArt,
        saveOc,
        deleteOc,
        loadArchiveVideos,
        saveArchiveVideo,
        deleteArchiveVideo,
        loadArchiveArtwork,
        ensureFullArchiveArtworkImage,
        saveArchiveArtwork,
        deleteArchiveArtwork,
        saveItemTags,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
}

export function useSiteData(): SiteDataContextValue {
  const ctx = useContext(SiteDataContext);
  if (!ctx) throw new Error('useSiteData must be used inside SiteDataProvider');
  return ctx;
}
