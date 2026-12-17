import type {
  ArchiveArtwork,
  ArchiveVideo,
  ArtPiece,
  BlogPost,
  ColorTypeKey,
  CoverageKey,
  FishConfig,
  OcCharacter,
  PageId,
  PricingConfig,
  ReactionKey,
  SongItem,
} from '../types';

const base = import.meta.env.BASE_URL || '/';
const cleanBase = base.endsWith('/') ? base : `${base}/`;
const pub = (p: string) => encodeURI(`${cleanBase}${p.startsWith('/') ? p.slice(1) : p}`);

export const PAGE_TITLES: Record<PageId, string> = {
  home: 'Home',
  commissions: 'Commissions',
  'commissions-status': 'Commission Status',
  'commissions-faq': 'Commission FAQ',
  'commissions-pricing': 'Commission Pricing',
  'commissions-calculator': 'Price Calculator',
  funcorner: 'Fun corner',
  blog: 'Blog',
  ocs: "OC's",
  archive: 'Archive',
  'archive-videos': 'Video Archive',
  'archive-art': 'Art Archive',
  admin: 'Admin',
};

export const DEFAULT_PRICING: PricingConfig = {
  ongezellig: {
    label: '"Ongezellig" style',
    fullColor: { full: 50, hips: 40, bust: 35 },
    lineArt: { full: 30, hips: 25, bust: 20 },
    simpleBg: 5,
    complexBg: 10,
  },
  own: {
    label: 'Own style',
    fullColor: { full: 80, hips: 70, bust: 65 },
    lineArt: { full: 50, hips: 40, bust: 35 },
    simpleBg: 5,
    complexBg: 10,
  },
  pixel: {
    label: 'Pixel art (sort of)',
    aside: 'idk what to call this pixel brush genuinely, it\'s just called "pencil" in PS 😭',
    fullColor: { full: 60, hips: 50, bust: 45 },
    lineArt: { full: 25, hips: 20, bust: 15 },
    simpleBg: 10,
    complexBg: 20,
  },
};

export const COVERAGE_LABELS: Record<CoverageKey, string> = {
  full: 'full body',
  hips: 'head to hips',
  bust: 'head & bust',
};

export const PRICE_COLOR_TYPES: Array<{ key: ColorTypeKey; label: string }> = [
  { key: 'fullColor', label: 'Full color' },
  { key: 'lineArt', label: 'Line art' },
];

export const PRICE_COVERAGES: Array<{ key: CoverageKey; label: string }> = [
  { key: 'full', label: 'Full body' },
  { key: 'hips', label: 'Head to hips' },
  { key: 'bust', label: 'Head & bust' },
];

export const PASSWORD_TAUNTS: Array<{ value: string; message?: string; link?: boolean }> = [
  { value: 'sketch123', message: 'Really? Wow, try it maybe with an extra number maybe.' },
  { value: 'sketch1234', message: "Oh, you're actually committed to this huh." },
  { value: 'sketch12345', message: 'Halfway there. Not the password yet, but something!' },
  { value: 'sketch123456', message: 'This is either very impressive or very concerning. Try adding another number!' },
  { value: 'sketch1234567', message: 'Lucky number seven! Still wrong tho...' },
  { value: 'sketch12345678', message: "One more. Just one more. You've got this!!!" },
  { value: 'sketch123456789', link: true },
];

export const ADMIN_LOGIN_RICKROLL_URL = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
export const ADMIN_LOGIN_FAILS_KEY = 'adminLoginFails';
export const ADMIN_LOGIN_MAX_ATTEMPTS = 5;

export const HELPER_LINES: string[] = [
  "Oh, you need help? Well, you wouldn't be the first.",
  'Anyway, did you know snails can nap for up to three years straight?',
  "Not that it's relevant. Nothing is relevant if you think about it long enough.",
  'I once argued with a vending machine for four hours. I lost.',
  'Where was I? Oh right, absolutely nowhere useful.',
  "Fun fact: this button mostly just stalls for time. You're welcome.",
  'Pigeons are basically tiny messengers with unresolved trust issues.',
  'You could scroll up. Or down. Time is a construct anyway.',
  "I read the whole dictionary once. Still can't spell 'necessary.'",
  "If you're still reading this, you might need help more than I thought.",
  'What if Tuesday is just a rumor we all agreed to believe?',
  "I'm supposed to be helpful but mostly I narrate my own confusion.",
  'Somewhere out there a raccoon is living a calmer life than either of us.',
  'This has been a fully unhelpful help message. Glad I could not help.',
  "Not that it's relevant. Nothing is relevant if you think about it long enough.",
  "But since you're here, let's talk about the Union of Soviet Socialist Republics.",
  'It all started in 1917 when Vladimir Lenin looked at Russia and decided it needed a radical makeover.',
  'The Bolsheviks overthrew the provisional government, which is basically like replacing a bad landlord with a committee that now owns your soul.',
  'Then came a brutal civil war between the Reds and the Whites. Spoiler alert: the Reds won.',
  'In 1922, the USSR was officially born, uniting Russia, Ukraine, Belarus, and the Transcaucasian republics into one giant, red experiment.',
  'I once argued with a vending machine for four hours. I lost. Still had a better success rate than early Soviet economic policies.',
  "Lenin died in 1924, leaving a power vacuum that Joseph Stalin filled by making everyone else 'disappear.'",
  "Stalin introduced the Five-Year Plans. They were like New Year's resolutions, except if you didn't hit your goals, you got sent to a gulag in Siberia.",
  'Collectivization of agriculture happened next, which went about as well as trying to put a cat in a bathtub.',
  'Where was I? Oh right, absolutely nowhere useful.',
  'Then came World War II—or the Great Patriotic War, as they called it.',
  'The Soviets lost over 20 million lives but ultimately pushed the Nazis all the way back to Berlin in 1945.',
  'Stalin died in 1953. His inner circle was so terrified of him they waited hours to call a doctor, just in case he was faking it to test their loyalty.',
  'Fun fact: this button mostly just stalls for time. Just like Nikita Khrushchev did during the Cold War.',
  'Khrushchev took over, denounced Stalin, started the Space Race with Sputnik, and became weirdly, passionately obsessed with corn.',
  'Pigeons are basically tiny messengers with unresolved trust issues. Kind of like the US and the USSR during the Cuban Missile Crisis in 1962.',
  'Khrushchev got kicked out in 1964 because his colleagues thought he was too unpredictable. Enter Leonid Brezhnev.',
  "Brezhnev’s era was known as the 'Period of Stagnation.' It was a golden age for long lines, heavy industry, and his incredibly thick eyebrows.",
  'You could scroll up. Or down. Time is a construct anyway, much like the Soviet consumer goods market.',
  'In the early 1980s, the Soviet leadership was basically a parade of geriatrics who kept dying within months of taking office.',
  "I read the whole dictionary once. Still can't spell 'necessary,' but I can spell 'Nomenklatura.'",
  'Then, in 1985, Mikhail Gorbachev arrived with a birthmark on his head and two fancy new words: Glasnost (openness) and Perestroika (restructuring).',
  'Gorbachev tried to fix the system by letting people talk. It turns out, when you let people complain about a system, they complain it out of existence.',
  "The Berlin Wall fell in 1989, and the Eastern Bloc started packin' its bags.",
  'What if Tuesday is just a rumor we all agreed to believe? Because by 1991, the Soviet Union definitely was.',
  'An attempted coup against Gorbachev in August 1991 failed spectacularly, accelerating the collapse.',
  'On December 25, 1991, the red flag over the Kremlin was lowered for the last time, and the USSR officially dissolved into 15 independent states.',
  'Ok actually, for real help: try the Commissions tab up top.',
];

export const BLOG_TAGS = [
  'Art',
  'OC',
  'Updates',
  'Sketches',
  'Writing',
  'Music',
  'StrawPage',
  'Miscellaneous',
  'Just yapping',
];

export const BLOG_TAG_COLORS: Record<string, { color: string; light: string }> = {
  Art: { color: '#5B8C4F', light: '#DBEAD4' },
  OC: { color: '#A8791C', light: '#F0E4C0' },
  Updates: { color: '#2F5C82', light: '#D6E4EE' },
  Sketches: { color: '#A15C33', light: '#EFDCC8' },
  Writing: { color: '#9C3F63', light: '#F1D9E1' },
  Music: { color: '#2E7E76', light: '#D2E6E3' },
  StrawPage: { color: '#7C7A28', light: '#E9E7C2' },
  Miscellaneous: { color: '#A3402F', light: '#F4D9D3' },
  'Just yapping': { color: '#6B4C96', light: '#E2D9EE' },
};

export const BLOG_DRAFT_KEY = 'lidlyarts_blog_draft_v1';

export const DEMO_BLOG_POSTS: BlogPost[] = [
  {
    id: -1,
    title: 'Welcome to the blog!',
    body: "This is where process posts, sketch dumps, and announcements will show up. Nothing's been posted yet, this card is just a placeholder so the page doesn't look empty. It will delete as soon as you create your first post!",
    tags: ['Updates'],
    pinned: true,
    created_at: new Date().toISOString(),
  },
];

export const BLOG_RTE_FONTS: Array<[string, string]> = [
  ["'Work Sans', sans-serif", 'Work Sans'],
  ["'Patrick Hand', cursive", 'Patrick Hand'],
  ["'Caveat', cursive", 'Caveat'],
  ["'Kalam', cursive", 'Kalam'],
  ["'Shadows Into Light', cursive", 'Shadows Into Light'],
  ["'Permanent Marker', cursive", 'Permanent Marker'],
  ["'Bangers', cursive", 'Bangers'],
  ["'Amatic SC', cursive", 'Amatic SC'],
  ["'Baloo 2', cursive", 'Baloo 2'],
  ["'JetBrains Mono', monospace", 'JetBrains Mono'],
  ['Georgia, serif', 'Georgia'],
  ['Arial, sans-serif', 'Arial'],
];

export const BLOG_RTE_SIZES: Array<[number, string]> = [
  [13, 'Small'],
  [15, 'Normal'],
  [18, 'Medium'],
  [22, 'Large'],
  [28, 'X-Large'],
  [36, 'Huge'],
];

export const BLOG_TEXT_COLORS: Array<[string, string]> = [
  ['#2B2620', 'Charcoal'],
  ['#3F2140', 'Ink'],
  ['#5C3A5E', 'Ink light'],
  ['#6E7D5C', 'Sage'],
  ['#8A6318', 'Mustard'],
  ['#A3402F', 'Red'],
  ['#9C6E3F', 'Cork'],
  ['#1D5C8A', 'Blue'],
  ['#1F7A4D', 'Green'],
  ['#7A1F6E', 'Purple'],
  ['#000000', 'Black'],
  ['#FFFFFF', 'White'],
];

export const BLOG_HIGHLIGHT_COLORS: Array<[string, string]> = [
  ['#FDE9A8', 'Yellow'],
  ['#FFF3C4', 'Butter'],
  ['#DCE3D1', 'Sage'],
  ['#F4D3D8', 'Blush'],
  ['#D3E4F4', 'Sky'],
  ['#EAD9C9', 'Sand'],
  ['#E0D3F4', 'Lilac'],
];

export const BLOG_RTE_EMOJI: string[] = [
  '😀', '😁', '😂', '🤣', '😅', '😆', '😊', '😇', '🙂', '🙃', '😉', '😍', '🥰', '😘', '😗', '😙',
  '😚', '😋', '😛', '😝', '😜', '🤪', '🤨', '🧐', '🤓', '😎', '🥸', '🥳', '🤩', '😏', '😒', '😞',
  '😔', '😟', '😕', '🙁', '☹️', '😣', '😖', '😫', '😩', '🥺', '😢', '😭', '😤', '😠', '😡', '🤬',
  '🤯', '😳', '🥵', '🥶', '😱', '😨', '😰', '😥', '😓', '🤗', '🤔', '🫡', '🫠', '🤭', '🫢', '🫣',
  '🤫', '🤥', '😶', '🫥', '😐', '🫤', '😑', '🙄', '😬', '😮‍💨', '🤐', '😴', '🥱', '😪', '😷', '🤒',
  '🤕', '🤢', '🤮', '🤧', '🥴', '😵', '😵‍💫', '🤠', '🥹', '🥲', '🤡', '👻', '💀', '☠️', '👽', '👾',
  '🤖', '💩', '🙈', '🙉', '🙊', '👍', '👎', '👏', '🙌', '🤝', '🙏', '💪', '👀', '👁️', '🫂', '✌️',
  '🤞', '🤟', '🤘', '👌', '🤌', '🤏', '👈', '👉', '👆', '👇', '☝️', '✋', '🤚', '🖐️', '🖖', '👋',
  '🫶', '👊', '✊', '🤛', '🤜', '💅', '🖌️', '✍️', '💋', '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❤️‍🔥', '❤️‍🩹', '💕', '💞', '💓', '💗',
  '💖', '💘', '💝', '💯', '✨', '⭐', '🌟', '💫', '💥', '💢', '💦', '💨', '🕳️', '💣', '💬', '👁️‍🗨️',
  '🔥', '🎉', '🎊', '🎈', '🎁', '🏆', '🥇', '🥈', '🥉', '🎗️', '🎫', '🎟️', '🎵', '🎶', '🎤', '🎧',
  '🎨', '🎭', '🎬', '🎮', '🕹️', '🎲', '🧩', '📌', '📍', '📝', '✏️', '📎', '📋', '📚', '📖', '🔖',
  '☕', '🍵', '🧋', '🍺', '🍷', '🍕', '🍔', '🍟', '🌮', '🍣', '🍩', '🍪', '🎂', '🍰', '🍫', '🍿',
  '🌱', '🌿', '🍀', '🌸', '🌻', '🌼', '🌷', '🌹', '🌵', '🌴', '🌳', '🍁', '🍄', '🐝', '🦋', '🐛',
  '🐶', '🐱', '🦊', '🐰', '🐻', '🐼', '🐨', '🐸', '🐢', '🐙', '🦄', '🐍', '🦖', '🐦', '🕊️', '🦉',
  '🌈', '☀️', '🌤️', '⛅', '☁️', '🌧️', '⛈️', '🌩️', '❄️', '☃️', '🌊', '🌙', '🌕', '🌠', '⚡', '🌪️',
  '🚀', '✈️', '🚗', '🚲', '⛵', '🏠', '🏕️', '🗺️', '🧭', '⏰', '⌛', '🔑', '🔒', '💡', '🧵', '🪡',
  '🤑', '😈', '👿', '🫨', '🤤', '😦', '😧', '😮', '😲', '😯', '🫩', '🐘', '🦁', '🐯', '🐴', '🐮', '🐷', '🐔', '🐧', '🦆', '🦅', '🦇', '🐺', '🦓', '🦒', '🐊', '🐳',
  '🐬', '🐟', '🐠', '🦈', '🐌', '🐞', '🕷️', '🦂', '🦗', '🐾', '🍎', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍈', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝', '🍅',
  '🥑', '🍆', '🥔', '🥕', '🌽', '🌶️', '🥦', '🧀', '🥚', '🍳', '🥓', '🥩', '🍗', '🍖', '🌭', '🥪',
  '🌯', '🥙', '🧆', '🍜', '🍝', '🍛', '🍚', '🍙', '🍘', '🍢', '🍡', '🍥', '🥮', '🍧', '🍨', '🍦',
  '🥧', '🧁', '🍬', '🍭', '🍮', '🍯', '📱', '💻', '⌨️', '🖥️', '🖨️', '🖱️', '💾', '💿', '📷', '📸', '🎥', '📺', '📻', '☎️', '📞', '🔋',
  '🔌', '🧲', '💊', '🩹', '🩺', '🧬', '🔬', '🔭', '🛰️', '🧪', '🧫', '🌍', '🌎', '🌏', '🌋', '🗻', '🏔️', '⛰️', '🏖️', '🏝️', '🏜️', '🎋', '🎍', '🍃',
  '💤', '💭', '🗯️', '♻️', '✅', '❌', '❓', '❗', '‼️', '⁉️', '💠', '🔺', '🔻', '🔶', '🔷', '🔸',
  '🔹', '🏁', '🚩', '🎌', '⚽', '🏀', '🏈', '⚾', '🎾', '🏐', '🏉', '🎳', '⛳', '🏹', '🎣', '🥊', '🥋', '🎽', '🛹', '🎿', '🏂',
];

export const REACTION_TYPES: Array<{ key: ReactionKey; emoji: string; label: string }> = [
  { key: 'thumbs_up', emoji: '👍', label: 'Thumbs up' },
  { key: 'thumbs_down', emoji: '👎', label: 'Thumbs down' },
  { key: 'heart', emoji: '❤️', label: 'Heart' },
  { key: 'hug', emoji: '🫂', label: 'Hug' },
  { key: 'fire', emoji: '🔥', label: 'Fire' },
  { key: 'sobbing', emoji: '😭', label: 'Sobbing' },
  { key: 'rofl', emoji: '🤣', label: 'ROFL' },
  { key: 'skull', emoji: '💀', label: 'Skull' },
  { key: 'thinking', emoji: '🤔', label: 'Thinking' },
];

export const ART_PLACEHOLDER_COLORS = ['#D9A05B', '#B7C79A', '#D9899A', '#8FAFC9', '#C9AED9', '#E0C267'];

export const DEMO_ART_PIECES: ArtPiece[] = [
  { id: -1, title: 'Piece 01', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date(Date.now() - 5000).toISOString() },
  { id: -2, title: 'Piece 02', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date(Date.now() - 4000).toISOString() },
  { id: -3, title: 'Piece 03', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date(Date.now() - 3000).toISOString() },
  { id: -4, title: 'Piece 04', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date(Date.now() - 2000).toISOString() },
  { id: -5, title: 'Piece 05', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date(Date.now() - 1000).toISOString() },
  { id: -6, title: 'Piece 06', piece_date: '', description: '', image_data: null, image_name: '', created_at: new Date().toISOString() },
];

export const FRIDGE_ROTATIONS = [-8, 6, -5, 8, -6, 4, -4, 7];
export const FRIDGE_LIFTS = [0, 16, -10, 21, -5, 13, -16, 7];
export const FRIDGE_MAGNET_COLORS = ['#E6483F', '#2E86DE', '#F2B705', '#3FA34D', '#9C4FC2', '#F2870D'];

export const OC_FIELD_DEFS: Array<[keyof OcCharacter, string]> = [
  ['nickname', 'Nickname'],
  ['birthday', 'Birthday'],
  ['age', 'Age'],
  ['gender', 'Gender'],
  ['pronouns', 'Pronouns'],
  ['species', 'Species'],
  ['occupation', 'Occupation'],
  ['height', 'Height'],
  ['weight', 'Weight'],
  ['eye_color', 'Eye color'],
  ['hair_color', 'Hair color'],
];

export const OC_SECTION_DEFS: Array<[keyof OcCharacter, string]> = [
  ['personality', 'Personality'],
  ['likes', 'Likes'],
  ['dislikes', 'Dislikes'],
  ['abilities', 'Abilities'],
  ['relationships', 'Relationships'],
  ['backstory', 'Backstory'],
  ['trivia', 'Trivia'],
];

export const OC_GENDER_OPTIONS = ['Female', 'Male', 'Nonbinary', 'Genderfluid', 'Agender'];
export const OC_PRONOUN_OPTIONS = ['she/her', 'he/him', 'they/them', 'it/its', 'she/they', 'he/they'];

export const DEMO_OCS: OcCharacter[] = [
  {
    id: -1,
    name: 'Your first OC goes here',
    nickname: '',
    birthday: '',
    age: '',
    gender: '',
    pronouns: '',
    species: '',
    height: '',
    weight: '',
    eye_color: '',
    hair_color: '',
    occupation: '',
    personality: 'Log in as admin and hit "+ Add new OC" above to replace this placeholder with your own character.',
    likes: '',
    dislikes: '',
    abilities: '',
    relationships: '',
    backstory: '',
    trivia: '',
    custom_fields: [],
    images: [],
    dialogue: ["Hi! I'm just a placeholder until a real OC shows up here."],
    tags: [],
    talk_enabled: true,
    talk_avatar: null,
    background_color: null,
    created_at: new Date().toISOString(),
  },
];

export const SCRAPBOOK_FONTS: Array<[string, string]> = [
  ["'Patrick Hand', cursive", 'Patrick Hand'],
  ["'Caveat', cursive", 'Caveat'],
  ["'Kalam', cursive", 'Kalam'],
  ["'Shadows Into Light', cursive", 'Shadows Into Light'],
  ["'Permanent Marker', cursive", 'Permanent Marker'],
  ["'Bangers', cursive", 'Bangers'],
  ["'Amatic SC', cursive", 'Amatic SC'],
  ["'Press Start 2P', monospace", 'Press Start 2P (pixel)'],
];

export const SCRAP_FILTERS: Record<string, string> = {
  newspaper: 'grayscale(1) contrast(1.7) brightness(0.95)',
  invert: 'invert(1)',
  sepia: 'sepia(0.85) contrast(1.05) brightness(1.03)',
  pop: 'saturate(2.4) contrast(1.25) hue-rotate(-8deg)',
};

export const DOODLE_SWATCHES: Array<[string, string]> = [
  ['#2B2620', 'Charcoal'],
  ['#A3402F', 'Rust red'],
  ['#6E7D5C', 'Sage green'],
  ['#D6A947', 'Gold'],
  ['#8FAFC9', 'Sky blue'],
  ['#C9587A', 'Rose pink'],
];

export const FISH_CONFIG: FishConfig[] = [
  { color: '#4A90A4', size: 22, width: 62, imgSrc: pub('images/fish-1.png') },
  { color: '#A87D5A', size: 22, width: 62, imgSrc: pub('images/fish-2.png') },
  { color: '#D97DA0', size: 22, width: 62, imgSrc: pub('images/fish-3.png') },
  { color: '#4AA4A0', size: 22, width: 62, imgSrc: pub('images/fish-4.png') },
  { color: '#B8A968', size: 16, width: 96, imgSrc: pub('images/fish-5.png') },
  { color: '#C9B95A', size: 20, width: 74, imgSrc: pub('images/fish-6.png') },
  { color: '#E8834A', size: 22, width: 66, imgSrc: pub('images/fish-7.png') },
  { color: '#E0B23C', size: 22, width: 64, imgSrc: pub('images/fish-8.png') },
  { color: '#4A6FA5', size: 22, width: 62, imgSrc: pub('images/fish-9.png') },
];

export const SONGS: SongItem[] = [
  { title: 'Kindertijd', artist: '', src: pub('songs/kindertijd.mp3') },
  { title: 'The hallway', artist: '', src: pub('songs/the hallway.mp3') },
  { title: 'Childrens song', artist: '', src: pub('songs/Childrens song.mp3') },
  { title: 'Anime', artist: '', src: pub('songs/Anime.mp3') },
  { title: 'Lonely days in Deventer', artist: '', src: pub('songs/Lonely days in Deventer.mp3') },
  { title: 'Crunch on my bones', artist: '', src: pub('songs/Crunch on my bones.mp3') },
  { title: 'Geen Zin in Niks', artist: '', src: pub('songs/Geen Zin in Niks.mp3') },
  { title: 'Het Toeristendilemma', artist: '', src: pub('songs/Het Toeristendilemma.mp3') },
  { title: 'These words are flowing out my head', artist: '', src: pub('songs/These words are flowing out my head mix2.mp3') },
  { title: 'Blame Computers', artist: '', src: pub('songs/Blame computers.mp3') },
  { title: 'Punk rock for Birds', artist: '', src: pub('songs/I love shitting on cars.mp3') },
];

export const DEMO_ARCHIVE_VIDEOS: ArchiveVideo[] = [
  {
    id: -1,
    title: 'Your first video goes here',
    description: 'Log in as admin and upload a video on this page to replace this placeholder.',
    video_url: null,
    thumbnail_data: null,
    archive_video_tags: [],
    created_at: new Date().toISOString(),
  },
];

export const DEMO_ARCHIVE_ARTWORK: ArchiveArtwork[] = [
  {
    id: -1,
    title: 'Your first artwork goes here',
    description: 'Log in as admin and upload artwork on this page to replace this placeholder.',
    image_data: null,
    archive_artwork_tags: [],
    created_at: new Date().toISOString(),
  },
];

export const AUNTIE_TRIGGERS = ['shit', 'fuck', 'bitch', 'asshole', 'bastard', 'dumbass'];

export const AUNTIE_LINES = [
  "hey, that wasn't very nice...",
  'what did I do?',
  'rude. absolutely rude.',
  'excuse you??',
  'I heard that, you know.',
  'and I took that personally.',
  'not cool, not cool at all.',
  "ma'am. sir. please.",
  'she saw that.',
  'language!',
  "we don't say that here.",
  "I'm telling your mother.",
  'was that really necessary?',
  'wow, okay, noted.',
  "I'm writing this down.",
  'in front of my salad??',
  'off to the naughty list with you.',
  "that's a timeout from me.",
  'no cookies for you today.',
  "I'm disappointed, not angry. actually maybe a little angry.",
  "you're on thin ice, buddy.",
  "hmph. we'll talk about this later.",
  'keep typing like that and see what happens.',
  "careful now, I'm always watching.",
  'well that escalated quickly.',
];
