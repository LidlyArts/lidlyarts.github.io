export type PageId =
  | 'home'
  | 'commissions'
  | 'commissions-status'
  | 'commissions-faq'
  | 'commissions-pricing'
  | 'commissions-calculator'
  | 'funcorner'
  | 'blog'
  | 'ocs'
  | 'archive'
  | 'archive-videos'
  | 'archive-art'
  | 'admin';

export interface BoardState {
  current: string;
  backlog: string[];
  slots: number;
  commissionsOpen: boolean;
  announcementTitle: string;
  announcementText: string;
  announcementEnabled: boolean;
}

export interface CoveragePrices {
  full: number;
  hips: number;
  bust: number;
}

export type CoverageKey = keyof CoveragePrices;
export type ColorTypeKey = 'fullColor' | 'lineArt';
export type PricingStyleKey = 'ongezellig' | 'own' | 'pixel';

export interface PricingStyle {
  label: string;
  aside?: string;
  fullColor: CoveragePrices;
  lineArt: CoveragePrices;
  simpleBg: number;
  complexBg: number;
}

export type PricingConfig = Record<PricingStyleKey, PricingStyle>;

export type ReactionKey =
  | 'thumbs_up'
  | 'thumbs_down'
  | 'heart'
  | 'hug'
  | 'fire'
  | 'sobbing'
  | 'rofl'
  | 'skull'
  | 'thinking';

export interface BlogPost {
  id: number;
  title: string;
  body: string;
  tags?: string[];
  pinned?: boolean;
  reactions?: Partial<Record<ReactionKey, number>>;
  images?: string[];
  thumbnails?: string[];
  created_at: string;
}

export interface ArtPiece {
  id: number;
  title: string;
  piece_date: string;
  description: string;
  alt_text?: string;
  sort_order?: number | null;
  image_data: string | null;
  image_name: string;
  thumbnail_data?: string | null;
  created_at: string;
}

export interface FanArtPiece {
  id: number;
  image_url: string;
  credit: string;
  alt_text?: string;
  created_at: string;
}

export interface OcCustomField {
  label: string;
  value: string;
}

export interface OcCharacter {
  id: number;
  name: string;
  nickname: string;
  birthday: string;
  age: string;
  gender: string;
  pronouns: string;
  species: string;
  height: string;
  weight: string;
  eye_color: string;
  hair_color: string;
  occupation: string;
  personality: string;
  likes: string;
  dislikes: string;
  abilities: string;
  relationships: string;
  backstory: string;
  trivia: string;
  custom_fields: OcCustomField[];
  images: string[];
  dialogue: string[];
  tags: string[];
  talk_enabled: boolean;
  talk_avatar: string | null;
  background_color: string | null;
  created_at: string;
}

export interface ArchiveTagLink {
  archive_tags: {
    id: number;
    name: string;
  };
}

export interface ArchiveVideo {
  id: number;
  title: string;
  description: string;
  video_url: string | null;
  video_path?: string | null;
  thumbnail_data: string | null;
  archive_video_tags?: ArchiveTagLink[];
  created_at: string;
}

export interface ArchiveArtwork {
  id: number;
  title: string;
  description: string;
  alt_text?: string;
  image_data?: string | null;
  image_name?: string;
  thumbnail_data?: string | null;
  tags?: string[];
  archive_artwork_tags?: ArchiveTagLink[];
  created_at: string;
}

export interface SongItem {
  title: string;
  artist: string;
  src: string;
}

export interface FishConfig {
  color: string;
  size: number;
  width: number;
  imgSrc: string;
}
