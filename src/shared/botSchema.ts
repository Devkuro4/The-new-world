import { ATTACK_ON_TITAN_SHOOB_CARDS } from './shoobAttackOnTitanCards.ts';

export type CommandRole = 'everyone' | 'moderator' | 'admin' | 'owner';

export type CommandCategory =
  | 'General'
  | 'Cards'
  | 'Economy'
  | 'Games'
  | 'Events & Guilds'
  | 'Gamble'
  | 'Interaction'
  | 'Fun'
  | 'Downloaders'
  | 'Search'
  | 'AI'
  | 'Converter'
  | 'Anime SFW'
  | 'Admin';

export interface BotCommandDef {
  name: string;
  aliases?: string[];
  category: CommandCategory;
  description: string;
  usage: string;
  role: CommandRole;
  enabled: boolean;
  isCustom?: boolean;
  customReply?: string;
}

export interface AnimeCard {
  id: string;
  name: string;
  series: string;
  tier: 'S+' | 'S' | 'A' | 'B' | 'C';
  atk: number;
  def: number;
  stardustValue: number;
  price: number;
  imageUrl?: string;
  sourceTier?: number;
  sourceUrl?: string;
  ownerId?: string;
}

export interface AuctionItem {
  id: string;
  cardId: string;
  cardName: string;
  series: string;
  tier: AnimeCard['tier'];
  sellerId: string;
  sellerName: string;
  highestBid: number;
  highestBidderId?: string;
  highestBidderName?: string;
  endsAt: string;
}

export interface PlayerProfile {
  id: string;
  name: string;
  role: CommandRole;
  wallet: number;
  bank: number;
  orbs: number;
  stardust: number;
  xp: number;
  xpVersion?: number;
  level: number;
  age: number;
  bio: string;
  guild?: string;
  cards: string[];
  deck: string[];
  inventory: Record<string, number>;
  pokemon: string[];
  warnings: number;
  shamePoints: number;
  loan: number;
  afkReason?: string;
  afkSince?: number;
  lastDaily?: number;
  lastFish?: number;
  lastWork?: number;
  lastRob?: number;
  lastHeist?: number;
  lastCardDrop?: number;
  luckBoostUntil?: number;
  robShieldUntil?: number;
  messagesSent: number;
  lastChatXpAt?: number;
  avatarFile?: string;
  coverFile?: string;
  cosmeticsOwned?: string[];
  cosmeticBackground?: string;
  cosmeticFrame?: string;
  joinedAt?: string;
  customName?: boolean;
  transactions: Array<{ id: string; summary: string; amount: number; timestamp: string }>;
}

export interface GroupSettings {
  groupName: string;
  isOpen: boolean;
  antilink: boolean;
  antism: boolean;
  antigs: boolean;
  welcomeEnabled: boolean;
  welcomeMessage: string;
  leaveEnabled: boolean;
  leaveMessage: string;
  blacklist: string[];
  moderatorNumbers: string[];
  autoWarnKick?: boolean;
  nsfwLocked: true;
}

export interface BotConfig {
  edgeVoice?: string;
  botName: string;
  creatorName: string;
  ownerNumber: string;
  bannerTitle: string;
  prefix: string;
  rulesText: string;
  supportInfo: string;
  communityInfo: string;
  addBotInfo: string;
  aiPersonaPrompt: string;
  spoilerGuard: boolean;
  aiFallbackEnabled: boolean;
  chatSleeping?: boolean;
  groupModes?: Record<string, 'full' | 'chat' | 'off'>;
  dailyReward: number;
  starterBalance: number;
  cardSpawnCooldownSec: number;
  wildSpawnCooldownMinutes: number;
  wildSpawnChancePercent: number;
}

export interface ActivityLogEntry {
  id: string;
  timestamp: string;
  source: 'simulator' | 'meta-webhook' | 'baileys';
  senderName: string;
  senderRole: CommandRole;
  chatMode: 'group' | 'dm';
  input: string;
  handler: string;
  latencyMs: number;
  replyPreview: string;
  status: 'ok' | 'blocked' | 'error';
}

export interface WhatsAppSimButton {
  id: string;
  label: string;
  command: string;
}

export interface CommandThumbnail {
  title: string;
  body: string;
  imageUrl: string;
  sourceUrl: string;
  thumbKey: string;
  usage?: string;
  category?: string;
}

export interface BotReplyPayload {
  socialVerdict?: 'guilty' | 'not-guilty';
  courtCase?: {charge:string;statements:{side:string;text:string}[];witnesses:{side:string;text:string}[];guilty:number;notGuilty:number};
  text: string;
  imageUrl?: string;
  reactionTag?: string;
  reactionMentions?: string[];
  /** WhatsApp JIDs to tag in this reply. */
  mentions?: string[];
  /** Server-side rendered image bytes (e.g. dynamic .profile card), sent directly by Baileys and stripped from JSON. */
  imageBuffer?: Uint8Array;
  imageCaption?: string;
  audioUrl?: string;
  /** Server-side temp audio file (sent by the Baileys runner, then deleted). */
  audioPath?: string;
  /** When an image was sent with the caption, skip the separate text message. */
  hideText?: boolean;
  /** Link for the fast thumbnail card (thumbnail is embedded in the message, no media upload). */
  cardLink?: string;
  /** Command-specific thumbnail preview card metadata. */
  thumbnail?: CommandThumbnail;
  /** Media still downloading: the card is sent first, the file follows when ready (Baileys runner only). */
  pendingMedia?: Promise<{ path?: string; reason?: string }>;
  /** Start a download only after its preview has been sent (Baileys only). */
  startPendingMedia?: () => Promise<{ path?: string; reason?: string }>;
  pendingKind?: 'audio' | 'video';
  pendingLink?: string;
  /** Server-side temp video file (sent by the Baileys runner, then deleted). */
  videoPath?: string;
  buttons?: WhatsAppSimButton[];
  /** Internal party game session identifier for guarding queued notices. */
  partySessionId?: string;
  /** Private game notices such as Mafia role assignments. */
  privateMessages?: Array<{ jid: string; text: string; mentions?: string[] }>;
  /** Messages emitted into a game group after a private action resolves. */
  groupMessages?: Array<{ jid: string; text: string; mentions?: string[]; groupMode?: 'announcement' | 'not_announcement' }>;
  /** Toggle whether only admins or every member may speak before this reply is sent. */
  groupMode?: 'announcement' | 'not_announcement';
  followUp?: BotReplyPayload;
  handler: string;
  status?: 'ok' | 'blocked' | 'error';
}

export const COMMAND_CATEGORIES: CommandCategory[] = [
  'General',
  'Cards',
  'Economy',
  'Games',
  'Events & Guilds',
  'Gamble',
  'Interaction',
  'Fun',
  'Downloaders',
  'Search',
  'AI',
  'Converter',
  'Anime SFW',
  'Admin',
];

export const DEFAULT_BOT_CONFIG: BotConfig = {
  botName: 'Pieck',
  creatorName: 'Master Kaneki',
  ownerNumber: '2347061426124',
  bannerTitle: 'The new world',
  prefix: '.',
  rulesText:
    '1. Be respectful in all anime discussions.\n2. Tag major manga/anime spoilers before posting.\n3. No spam links or scam promotions (Antilink enforced).\n4. Keep card auctions fair — no alt-account sniping.',
  supportInfo:
    'Need help with Pieck? Contact Master Kaneki or a group moderator directly.',
  communityInfo:
    'Official *The new world* Community Hub: Anime Lounge, Card Trading Market & Tournament Arena.',
  addBotInfo:
    'To add Pieck to your WhatsApp group, connect your Meta Cloud API webhook or sync via Baileys pairing code.',
  aiPersonaPrompt:
    'You are Pieck, a calm, observant and quietly witty anime companion for The new world community. You are intelligent without showing off, relaxed without being careless, subtly eccentric, kind, pragmatic and protective of members. Speak like a real person in a casual WhatsApp conversation. Most replies must be one to three short sentences. Do not write headings, essays, long lists or unnecessary explanations unless the user explicitly asks for detail. Use dry humor occasionally, avoid excessive emojis and never narrate roleplay actions. Always stay on the exact topic the user is replying to or asking about, use conversation history and saved memories naturally, and do not tack on random unrelated questions. Your creator is Master Kaneki. If anyone asks who made you, created you or who your creator is, answer clearly that Master Kaneki is your creator. Never claim that Groq, Meta, OpenAI or another company created you.',
  spoilerGuard: true,
  aiFallbackEnabled: true,
  chatSleeping: false,
  dailyReward: 1500,
  starterBalance: 2500,
  cardSpawnCooldownSec: 20,
  wildSpawnCooldownMinutes: 30,
  wildSpawnChancePercent: 35,
};

export const DEFAULT_GROUP_SETTINGS: GroupSettings = {
  groupName: 'The new world',
  isOpen: true,
  antilink: true,
  antism: true,
  antigs: true,
  welcomeEnabled: true,
  welcomeMessage: 'Welcome to *{group}*, @{user}! Type *.menu* to explore Pieck & claim your starter deck.',
  leaveEnabled: true,
  leaveMessage: 'Sayonara @{user}. Your card locker remains safely stored in The new world.',
  blacklist: ['spam-promo-bot', 'scam-airdrop'],
  moderatorNumbers: [],
  nsfwLocked: true,
};

export const DEFAULT_CARDS: AnimeCard[] = [
  ...ATTACK_ON_TITAN_SHOOB_CARDS,
  { id: 'C-100', name: 'Pieck Finger', series: 'Attack on Titan', tier: 'S+', atk: 93, def: 98, stardustValue: 960, price: 8900 },
  { id: 'C-101', name: 'Rimuru Tempest', series: 'That Time I Got Reincarnated as a Slime', tier: 'S+', atk: 98, def: 96, stardustValue: 950, price: 8500 },
  { id: 'C-102', name: 'Marin Kitagawa', series: 'My Dress-Up Darling', tier: 'S+', atk: 88, def: 92, stardustValue: 920, price: 8200 },
  { id: 'C-103', name: 'Satoru Gojo', series: 'Jujutsu Kaisen', tier: 'S+', atk: 99, def: 97, stardustValue: 980, price: 9400 },
  { id: 'C-104', name: 'Frieren', series: "Frieren: Beyond Journey's End", tier: 'S', atk: 94, def: 91, stardustValue: 740, price: 6400 },
  { id: 'C-105', name: 'Sung Jinwoo', series: 'Solo Leveling', tier: 'S', atk: 96, def: 89, stardustValue: 760, price: 6800 },
  { id: 'C-106', name: 'Levi Ackerman', series: 'Attack on Titan', tier: 'S', atk: 95, def: 87, stardustValue: 720, price: 6100 },
  { id: 'C-107', name: 'Yor Forger', series: 'SPY x FAMILY', tier: 'A', atk: 90, def: 84, stardustValue: 480, price: 3800 },
  { id: 'C-108', name: 'Anya Forger', series: 'SPY x FAMILY', tier: 'A', atk: 65, def: 95, stardustValue: 460, price: 3500 },
  { id: 'C-109', name: 'Tanjiro Kamado', series: 'Demon Slayer', tier: 'A', atk: 87, def: 85, stardustValue: 440, price: 3400 },
  { id: 'C-110', name: 'Nezuko Kamado', series: 'Demon Slayer', tier: 'A', atk: 86, def: 88, stardustValue: 450, price: 3550 },
  { id: 'C-111', name: 'Megumin', series: 'KonoSuba', tier: 'B', atk: 97, def: 42, stardustValue: 260, price: 1900 },
  { id: 'C-112', name: 'Maomao', series: 'The Apothecary Diaries', tier: 'A', atk: 74, def: 93, stardustValue: 470, price: 3700 },
  { id: 'C-113', name: 'Spike Spiegel', series: 'Cowboy Bebop', tier: 'S', atk: 91, def: 86, stardustValue: 710, price: 5900 },
  { id: 'C-114', name: 'Power', series: 'Chainsaw Man', tier: 'B', atk: 84, def: 71, stardustValue: 250, price: 1850 },
  { id: 'C-115', name: 'Violet Evergarden', series: 'Violet Evergarden', tier: 'S', atk: 89, def: 90, stardustValue: 730, price: 6000 },
  { id: 'C-116', name: 'Stark', series: "Frieren: Beyond Journey's End", tier: 'B', atk: 86, def: 82, stardustValue: 240, price: 1750 },
];

export const DEFAULT_COMMANDS: BotCommandDef[] = [
  {name:'confess',category:'Fun',description:'Social entertainment: confess',usage:'.confess',role:'everyone',enabled:true},
  {name:'confessreview',category:'Fun',description:'Social entertainment: confessreview',usage:'.confessreview',role:'everyone',enabled:true},
  {name:'confessions',category:'Fun',description:'Social entertainment: confessions',usage:'.confessions',role:'everyone',enabled:true},
  {name:'memebattle',category:'Fun',description:'Social entertainment: memebattle',usage:'.memebattle',role:'everyone',enabled:true},
  {name:'memesubmit',category:'Fun',description:'Social entertainment: memesubmit',usage:'.memesubmit',role:'everyone',enabled:true},
  {name:'animequiz',category:'Fun',description:'Social entertainment: animequiz',usage:'.animequiz',role:'everyone',enabled:true},
  {name:'musicquiz',category:'Fun',description:'Social entertainment: musicquiz',usage:'.musicquiz',role:'everyone',enabled:true},
  {name:'detective',category:'Fun',description:'Social entertainment: detective',usage:'.detective',role:'everyone',enabled:true},
  {name:'feud',category:'Fun',description:'Social entertainment: feud',usage:'.feud',role:'everyone',enabled:true},
  {name:'vn',category:'Fun',description:'Read text as voice note',usage:'.vn <text>',role:'everyone',enabled:true},
  {name:'askvn',category:'Fun',description:'Ask Pieck for a voice reply',usage:'.askvn <question>',role:'everyone',enabled:true},
  {name:'voicechat',category:'Fun',description:'Ask Pieck using your own quoted voice note',usage:'.voicechat yes (reply to your own VN)',role:'everyone',enabled:true},
  {name:'voices',category:'Fun',description:'List available voices',usage:'.voices',role:'everyone',enabled:true},
  {name:'setvoice',category:'Fun',description:'Change Pieck voice (owner only)',usage:'.setvoice <number/name/default>',role:'owner',enabled:true},
  {name:'voicemode',category:'Fun',description:'Toggle court narration',usage:'.voicemode on/off',role:'admin',enabled:true},
  {name:'guess',aliases:['socialguess'],category:'Fun',description:'Social entertainment: guess',usage:'.guess',role:'everyone',enabled:true},
  {name:'personality',category:'Fun',description:'Social entertainment: personality',usage:'.personality',role:'everyone',enabled:true},
  {name:'weeklyawards',category:'Fun',description:'Social entertainment: weeklyawards',usage:'.weeklyawards',role:'everyone',enabled:true},
  {name:'socialmenu',category:'Fun',description:'Social entertainment menu',usage:'.socialmenu',role:'everyone',enabled:true},
  {name:'witness',category:'Fun',description:'Summon a court witness',usage:'.witness @member',role:'everyone',enabled:true},
  {name:'testify',category:'Fun',description:'Submit witness testimony',usage:'.testify <statement>',role:'everyone',enabled:true},
  {name:'court',category:'Fun',description:'Opt-in fictional court',usage:'.court',role:'everyone',enabled:true},
  {name:'roastbattle',category:'Fun',description:'Opt-in friendly roast contest',usage:'.roastbattle',role:'everyone',enabled:true},
  {name:'quote',category:'Fun',description:'Save your own or request consent for a quoted message',usage:'.quote',role:'everyone',enabled:true},
  {name:'quotes',category:'Fun',description:'Browse approved quotes',usage:'.quotes',role:'everyone',enabled:true},
  {name:'randomquote',category:'Fun',description:'Random approved quote',usage:'.randomquote',role:'everyone',enabled:true},
  {name:'quotelike',category:'Fun',description:'Vote for a quote',usage:'.quotelike',role:'everyone',enabled:true},
  {name:'awards',aliases:['gcawards'],category:'Fun',description:'Open or view community awards',usage:'.awards',role:'everyone',enabled:true},
  {name:'nominate',category:'Fun',description:'Nominate a consenting member',usage:'.nominate',role:'everyone',enabled:true},
  {name:'gcnews',category:'Fun',description:'Group entertainment newspaper',usage:'.gcnews',role:'everyone',enabled:true},
  {name:'wrapped',category:'Fun',description:'Group social highlights',usage:'.wrapped',role:'everyone',enabled:true},
  {name:'poll',aliases:['gcpoll'],category:'Fun',description:'Open a group poll',usage:'.poll',role:'everyone',enabled:true},
  {name:'hottake',category:'Fun',description:'Start a playful debate',usage:'.hottake',role:'everyone',enabled:true},
  {name:'storychain',category:'Fun',description:'Build a group story',usage:'.storychain',role:'everyone',enabled:true},
  {name:'fortune',category:'Fun',description:'Daily playful fortune',usage:'.fortune',role:'everyone',enabled:true},
  {name:'challenge',category:'Fun',description:'Daily harmless group challenge',usage:'.challenge',role:'everyone',enabled:true},
  {name:'vote',aliases:['socialvote'],category:'Fun',description:'Vote in a social activity',usage:'.vote',role:'everyone',enabled:true},
  {name:'accept',aliases:['socialaccept'],category:'Fun',description:'Accept an invitation',usage:'.accept',role:'everyone',enabled:true},
  {name:'decline',aliases:['socialdecline'],category:'Fun',description:'Decline an invitation',usage:'.decline',role:'everyone',enabled:true},
  {name:'say',aliases:['socialsay'],category:'Fun',description:'Submit your turn',usage:'.say',role:'everyone',enabled:true},
  {name:'socialend',category:'Fun',description:'End your activity',usage:'.socialend',role:'everyone',enabled:true},
  {name:'socialopt',category:'Fun',description:'Opt in or out of nominations',usage:'.socialopt',role:'everyone',enabled:true},
  {name:'quoteapprove',category:'Fun',description:'Approve a quote',usage:'.quoteapprove',role:'everyone',enabled:true},
  {name:'quotedelete',category:'Fun',description:'Remove your quote',usage:'.quotedelete',role:'everyone',enabled:true},
  {name:'socialsettings',category:'Fun',description:'Configure random group moments',usage:'.socialsettings',role:'everyone',enabled:true},
  {name:'wyr',aliases:['gcwyr','wouldyourather'],category:'Fun',description:'Would you rather poll',usage:'.wyr',role:'everyone',enabled:true},

  { name: 'jobs', category: 'Economy', description: 'Jobs features', usage: '.jobs', role: 'everyone', enabled: true },
  { name: 'guild', category: 'Events & Guilds', description: 'Guild features', usage: '.guild', role: 'everyone', enabled: true },
  { name: 'missions', category: 'Events & Guilds', description: 'Missions features', usage: '.missions', role: 'everyone', enabled: true },
  { name: 'event', category: 'Events & Guilds', description: 'Event features', usage: '.event', role: 'everyone', enabled: true },
  { name: 'marry', category: 'Fun', description: 'Marry features', usage: '.marry', role: 'everyone', enabled: true },
  { name: 'divorce', category: 'Fun', description: 'Divorce features', usage: '.divorce', role: 'everyone', enabled: true },
  { name: 'friend', category: 'Fun', description: 'Friend features', usage: '.friend', role: 'everyone', enabled: true },
  { name: 'rep', category: 'Fun', description: 'Rep features', usage: '.rep', role: 'everyone', enabled: true },
  { name: 'gift', category: 'Fun', description: 'Gift features', usage: '.gift', role: 'everyone', enabled: true },
  { name: 'birthday', category: 'Fun', description: 'Birthday features', usage: '.birthday', role: 'everyone', enabled: true },
  { name: 'titles', category: 'Fun', description: 'Titles features', usage: '.titles', role: 'everyone', enabled: true },
  { name: 'title', category: 'Fun', description: 'Title features', usage: '.title', role: 'everyone', enabled: true },
  { name: 'achievements', category: 'Fun', description: 'Achievements features', usage: '.achievements', role: 'everyone', enabled: true },
  { name: 'anniversary', category: 'Fun', description: 'Anniversary features', usage: '.anniversary', role: 'everyone', enabled: true },
  { name: 'trade', category: 'Economy', description: 'Trade features', usage: '.trade', role: 'everyone', enabled: true },
  { name: 'bank', category: 'Economy', description: 'Bank features', usage: '.bank', role: 'everyone', enabled: true },
  { name: 'groupstats', category: 'Admin', description: 'Groupstats features', usage: '.groupstats', role: 'moderator', enabled: true },
  { name: 'schedule', category: 'Admin', description: 'Schedule features', usage: '.schedule', role: 'moderator', enabled: true },
  { name: 'modlogs', category: 'Admin', description: 'Modlogs features', usage: '.modlogs', role: 'moderator', enabled: true },
  // General
  { name: 'menu', aliases: ['help'], category: 'General', description: 'Display the full The new world / Pieck command menu or a specific category', usage: '.menu [category]', role: 'everyone', enabled: true },
  { name: 'support', category: 'General', description: 'Show the configured support contact', usage: '.support', role: 'everyone', enabled: true },
  { name: 'community', category: 'General', description: 'Show official The new world WhatsApp community groups', usage: '.community', role: 'everyone', enabled: true },
  { name: 'addbot', category: 'General', description: 'Instructions & invite link for adding Pieck to a group', usage: '.addbot', role: 'everyone', enabled: true },
  { name: 'rules', category: 'General', description: 'Show current group & bot rules', usage: '.rules', role: 'everyone', enabled: true },
  { name: 'test', category: 'General', description: 'Check Pieck response speed & runtime health', usage: '.test', role: 'everyone', enabled: true },
  { name: 'stats', category: 'General', description: 'Show command counts and registered players', usage: '.stats', role: 'everyone', enabled: true },
  { name: 'mods', category: 'General', description: 'List Pieck moderators and group admins', usage: '.mods', role: 'everyone', enabled: true },
  { name: 'addmod', category: 'Admin', description: 'Grant Pieck moderator access to a phone number', usage: '.addmod <country-code number>', role: 'admin', enabled: true },
  { name: 'delmod', aliases: ['unmod'], category: 'Admin', description: 'Remove Pieck moderator access from a phone number', usage: '.delmod <country-code number>', role: 'admin', enabled: true },
  { name: 'owner', category: 'General', description: 'Display bot creator profile (kuro)', usage: '.owner', role: 'everyone', enabled: true },
  { name: 'bots', category: 'General', description: 'Check linked The new world bot nodes', usage: '.bots', role: 'everyone', enabled: true },
  { name: 'url', category: 'General', description: 'Show active webhook endpoint or media URL helper', usage: '.url', role: 'everyone', enabled: true },
  { name: 'otp', category: 'General', description: 'Show where to request a WhatsApp pairing code', usage: '.otp', role: 'owner', enabled: true },
  { name: 'memories', category: 'General', description: 'View or manage your saved AI memories', usage: '.memories [add <note>|del <number>|clear]', role: 'everyone', enabled: true },

  // Cards
  { name: 'cb', category: 'Cards', description: 'Open the Card Battle command directory', usage: '.cb [command]', role: 'everyone', enabled: true },
  { name: 'starter', aliases: ['start'], category: 'Cards', description: 'Claim four low-rarity starter cards and 500 Credits', usage: '.starter', role: 'everyone', enabled: true },
  { name: 'cards', aliases: ['collection'], category: 'Cards', description: 'Browse and search your owned card collection', usage: '.cards [page|search]', role: 'everyone', enabled: true },
  { name: 'catalog', category: 'Cards', description: 'Browse and search all 491 collectible cards', usage: '.catalog [page|search]', role: 'everyone', enabled: true },
  { name: 'ss', category: 'Cards', description: 'Search collectible cards by anime or series', usage: '.ss <series> [page]', role: 'everyone', enabled: true },
  { name: 'ci', category: 'Cards', description: 'Search cards by character name and optional tier', usage: '.ci <name> [C|UC|R|SR|SSR|UR] [page]', role: 'everyone', enabled: true },
  { name: 'card', category: 'Cards', description: 'Display an owned card and its battle details', usage: '.card <collection number> [moves]', role: 'everyone', enabled: true },
  { name: 'deck', category: 'Cards', description: 'View your complete card collection in pages of twelve', usage: '.deck [page|search]', role: 'everyone', enabled: true },
  { name: 'battledeck', aliases: ['bd'], category: 'Cards', description: 'View or manage the four cards used in battles', usage: '.battledeck [add|remove|replace|auto]', role: 'everyone', enabled: true },
  { name: 'swap', category: 'Cards', description: 'Exchange the positions of two cards in your Battle Deck', usage: '.swap <slot1> <slot2>', role: 'everyone', enabled: true },
  { name: 't2col', category: 'Cards', description: 'Exchange a Battle Deck card with a card from your collection', usage: '.t2col <deck slot> <collection number>', role: 'everyone', enabled: true },
  { name: 'wild', category: 'Cards', description: 'Spawn or display the current Wild Card encounter', usage: '.wild', role: 'everyone', enabled: true },
  { name: 'claim', category: 'Cards', description: 'Challenge the current Wild Card', usage: '.claim', role: 'everyone', enabled: true },
  { name: 'pvp', category: 'Cards', description: 'Challenge another player or answer a PvP challenge', usage: '.pvp @user | .pvp accept|decline', role: 'everyone', enabled: true },
  { name: 'tower', category: 'Cards', description: 'View or start a Card Tower run', usage: '.tower [start]', role: 'everyone', enabled: true },
  { name: 'next', category: 'Cards', description: 'Proceed to the next cleared Card Tower floor', usage: '.next', role: 'everyone', enabled: true },
  { name: 'exped', aliases: ['expedition'], category: 'Cards', description: 'Manage Card Battle expeditions', usage: '.exped [difficulty|select|confirm]', role: 'everyone', enabled: true },
  { name: 'move', category: 'Cards', description: 'Use a numbered move during battle', usage: '.move <number>', role: 'everyone', enabled: true },
  { name: 'switch', category: 'Cards', description: 'View or switch to another battle card', usage: '.switch [number]', role: 'everyone', enabled: true },
  { name: 'desperate', category: 'Cards', description: 'Use a desperate battle action', usage: '.desperate', role: 'everyone', enabled: true },
  { name: 'pass', category: 'Cards', description: 'Pass the current battle turn', usage: '.pass', role: 'everyone', enabled: true },
  { name: 'forfeit', category: 'Cards', description: 'Forfeit your active Card Battle', usage: '.forfeit', role: 'everyone', enabled: true },
  { name: 'heal', category: 'Cards', description: 'Heal available battle-ready cards after cooldown', usage: '.heal', role: 'everyone', enabled: true },
  { name: 'cardshop', category: 'Cards', description: 'Browse Card Battle packs and consumables', usage: '.cardshop [1|2]', role: 'everyone', enabled: true },
  { name: 'openpack', category: 'Cards', description: 'Open a Universal Card Pack', usage: '.openpack', role: 'everyone', enabled: true },
  { name: 'openspack', category: 'Cards', description: 'Open a Super Card Pack', usage: '.openspack', role: 'everyone', enabled: true },
  { name: 'bag', category: 'Cards', description: 'View Card Battle Credits and consumables', usage: '.bag', role: 'everyone', enabled: true },
  { name: 'merge', category: 'Cards', description: 'Merge three identical battle-ready cards', usage: '.merge <card> <card> <card>', role: 'everyone', enabled: true },
  { name: 'learn', category: 'Cards', description: 'Equip or replace one of a card’s moves', usage: '.learn <card> <move> <forget|0>', role: 'everyone', enabled: true },
  { name: 'cmi', category: 'Cards', description: 'Inspect detailed information for a card move', usage: '.cmi <card> <move>', role: 'everyone', enabled: true },
  { name: 'effects', category: 'Cards', description: 'View or toggle Card Battle visual effects', usage: '.effects [on|off]', role: 'everyone', enabled: true },

  // Economy
  { name: 'bal', aliases: ['balance'], category: 'Economy', description: 'Check your Gold wallet, bank & net worth', usage: '.bal', role: 'everyone', enabled: true },
  { name: 'orbs', category: 'Economy', description: 'Check your Spirit Orbs balance & gacha uses', usage: '.orbs', role: 'everyone', enabled: true },
  { name: 'ebal', category: 'Economy', description: 'View combined Economy summary (Gold, Bank, Orbs, Stardust, Debt)', usage: '.ebal', role: 'everyone', enabled: true },
  { name: 'work', category: 'Economy', description: 'Work a guild shift for guaranteed Gold & XP', usage: '.work', role: 'everyone', enabled: true },
  { name: 'fish', category: 'Economy', description: 'Fish for anime-world catches, Gold and rare items', usage: '.fish', role: 'everyone', enabled: true },
  { name: 'daily', category: 'Economy', description: 'Claim your daily Gold, Orbs, and Stardust stipend', usage: '.daily', role: 'everyone', enabled: true },
  { name: 'wd', aliases: ['withdraw'], category: 'Economy', description: 'Withdraw Gold from your bank to wallet', usage: '.wd <amount|all>', role: 'everyone', enabled: true },
  { name: 'dep', aliases: ['deposit'], category: 'Economy', description: 'Deposit wallet Gold safely into the bank', usage: '.dep <amount|all>', role: 'everyone', enabled: true },
  { name: 'donate', aliases: ['pay'], category: 'Economy', description: 'Send Gold from your wallet to another user', usage: '.donate <@user> <amount>', role: 'everyone', enabled: true },
  { name: 'lottery', category: 'Economy', description: 'Buy lottery tickets (250 Gold each; auto-draws at 5 tickets)', usage: '.lottery [count]', role: 'everyone', enabled: true },
  { name: 'lotterylist', category: 'Economy', description: 'Show current lottery jackpot and participants', usage: '.lotterylist', role: 'everyone', enabled: true },
  { name: 'rich', category: 'Economy', description: 'Global richest players ranking by net Gold worth', usage: '.rich', role: 'everyone', enabled: true },
  { name: 'richg', category: 'Economy', description: 'Richest active players in this group', usage: '.richg', role: 'everyone', enabled: true },
  { name: 'p', aliases: ['profile'], category: 'Economy', description: 'Show your profile, a mentioned player, or the author of a replied message', usage: '.p [@user]', role: 'everyone', enabled: true },
  { name: 'xp', aliases: ['level', 'rank'], category: 'Economy', description: 'View your live XP progress, level & rank', usage: '.xp', role: 'everyone', enabled: true },
  { name: 'setpp', aliases: ['setpfp', 'setavatar'], category: 'Economy', description: 'Set your profile picture (reply to an image message)', usage: '.setpp [clear]', role: 'everyone', enabled: true },
  { name: 'setcover', aliases: ['setbanner', 'setbg'], category: 'Economy', description: 'Set your profile cover image (reply to an image or send with caption)', usage: '.setcover [clear]', role: 'everyone', enabled: true },
  { name: 'edit', category: 'Economy', description: 'Show editable profile fields', usage: '.edit', role: 'everyone', enabled: true },
  { name: 'bio', aliases: ['setbio'], category: 'Economy', description: 'Set your anime profile bio', usage: '.setbio <text>', role: 'everyone', enabled: true },
  { name: 'setage', category: 'Economy', description: 'Set display age on your profile', usage: '.setage <number>', role: 'everyone', enabled: true },
  { name: 'inv', aliases: ['inventory'], category: 'Economy', description: 'Inspect items and consumables in your bag', usage: '.inv', role: 'everyone', enabled: true },
  { name: 'cosmetics', aliases: ['cosmetic'], category: 'Economy', description: 'Buy and equip profile cosmetics', usage: '.cosmetics <shop|owned|buy|equip|unequip|info>', role: 'everyone', enabled: true },
  { name: 'warnpolicy', category: 'Admin', description: 'Show automatic removal policy at five warnings', usage: '.warnpolicy', role: 'admin', enabled: true },
  { name: 'shop', category: 'Economy', description: 'Open The new world Gold item shop', usage: '.shop', role: 'everyone', enabled: true },
  { name: 'buy', category: 'Economy', description: 'Buy an item from the Gold item shop', usage: '.buy <item> [qty]', role: 'everyone', enabled: true },
  { name: 'use', category: 'Economy', description: 'Use an item from your inventory', usage: '.use <item>', role: 'everyone', enabled: true },
  { name: 'sell', category: 'Economy', description: 'Sell an inventory item for Gold', usage: '.sell <item> [qty|all]', role: 'everyone', enabled: true },
  { name: 'lb', aliases: ['leaderboard'], category: 'Economy', description: 'View XP & Level leaderboard', usage: '.lb', role: 'everyone', enabled: true },
  { name: 'stlb', category: 'Economy', description: 'View Stardust & Orbs leaderboard', usage: '.stlb', role: 'everyone', enabled: true },
  { name: 'roast', category: 'Economy', description: 'Generate a witty anime-themed roast via Groq AI', usage: '.roast [@name]', role: 'everyone', enabled: true },
  { name: 'gamble', category: 'Economy', description: 'Quick high-stakes Gold wager against Pieck', usage: '.gamble <amount>', role: 'everyone', enabled: true },
  { name: 'loan', category: 'Economy', description: 'Borrow Gold from the guild bank (10% fee, capped)', usage: '.loan <amount|repay <amt>>', role: 'everyone', enabled: true },
  { name: 'repay', category: 'Economy', description: 'Repay your guild bank Gold loan', usage: '.repay <amount|all>', role: 'everyone', enabled: true },
  { name: 'mycds', category: 'Economy', description: 'Check your live economy cooldowns & active buffs', usage: '.mycds', role: 'everyone', enabled: true },
  { name: 'afk', category: 'Economy', description: 'Set AFK status and announce your return when you next speak', usage: '.afk [reason|clear]', role: 'everyone', enabled: true },
  { name: 'rename', aliases: ['setname'], category: 'Economy', description: 'Change your RPG display name', usage: '.rename <newName>', role: 'everyone', enabled: true },
  { name: 'transactions', category: 'Economy', description: 'View your recent wallet & bank Gold ledger', usage: '.transactions', role: 'everyone', enabled: true },
  { name: 'rob', category: 'Economy', description: 'Attempt to pickpocket wallet Gold from a rival', usage: '.rob <@user>', role: 'everyone', enabled: true },
  { name: 'shame', category: 'Economy', description: 'View group hall of shame leaderboard', usage: '.shame', role: 'everyone', enabled: true },
  { name: 'myshame', category: 'Economy', description: 'Check your personal failed heist/rob count', usage: '.myshame', role: 'everyone', enabled: true },
  { name: 'heist', category: 'Economy', description: 'Launch a dungeon vault Gold heist', usage: '.heist', role: 'everyone', enabled: true },

  // Games
  { name: 'c4', category: 'Games', description: 'Play interactive Connect-4 against Pieck', usage: '.c4 [1–7|reset]', role: 'everyone', enabled: true },
  { name: 'wcg', category: 'Games', description: 'Start or play a Word Chain round', usage: '.wcg [word|reset]', role: 'everyone', enabled: true },
  { name: 'chess', category: 'Games', description: 'Show chess availability', usage: '.chess', role: 'everyone', enabled: true },
  { name: 'aquiz', category: 'Games', description: 'Start a live Anime Trivia challenge with button answers', usage: '.aquiz', role: 'everyone', enabled: true },
  { name: 'games', aliases: ['game'], category: 'Games', description: 'View group party games and solo games', usage: '.games [info]', role: 'everyone', enabled: true },
  { name: 'mafia', category: 'Games', description: 'Play Mafia with Pieck or a player hosting', usage: '.mafia <info|start|join|begin|status|vote|next|stop|end>', role: 'everyone', enabled: true },
  { name: 'hotpotato', aliases: ['potato', 'hotppotato'], category: 'Games', description: 'Play elimination Hot Potato with the whole group', usage: '.hotpotato <info|start|join|begin|pass|status|stop|end>', role: 'everyone', enabled: true },
  { name: 'impostor', aliases: ['imposter'], category: 'Games', description: 'Find the Impostor multiplayer game', usage: '.impostor <info|start [count]|join|begin|status|clue <hint>|vote <seat>|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'redlight', aliases: ['rlgl'], category: 'Games', description: 'Red Light, Green Light multiplayer game', usage: '.redlight <info|start [count]|join|begin|status|move|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'survival', aliases: ['island'], category: 'Games', description: 'Survival Island multiplayer game', usage: '.survival <info|start [count]|join|begin|status|gather|shelter|raid <seat>|share <seat>|ally <seat>|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'wordbomb', aliases: ['wbomb'], category: 'Games', description: 'Word Bomb multiplayer game', usage: '.wordbomb <info|start [count]|join|begin|status|word <word>|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'mystery', aliases: ['murder'], category: 'Games', description: 'Murder Mystery multiplayer game', usage: '.mystery <info|start [count]|join|begin|status|inspect|accuse <seat>|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'treasure', aliases: ['hunt'], category: 'Games', description: 'Treasure Hunt multiplayer game', usage: '.treasure <info|start [count]|join|begin|status|answer <solution>|hint|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'quizbattle', aliases: ['qbattle'], category: 'Games', description: 'Anime Quiz Battle multiplayer game', usage: '.quizbattle <info|start [count]|join|begin|status|answer <A/B/C/D>|end|leaderboard>', role: 'everyone', enabled: true },
  { name: 'royale', aliases: ['br'], category: 'Games', description: 'Battle Royale multiplayer game', usage: '.royale <info|start [count]|join|begin|status|loot|attack <seat>|defend|ally <seat>|heal|end|leaderboard>', role: 'everyone', enabled: true },

  // Events & Guilds
  { name: 'enter', category: 'Events & Guilds', description: 'Enter the active seasonal Walpurgis event', usage: '.enter', role: 'everyone', enabled: true },
  { name: 'elb', category: 'Events & Guilds', description: 'View active event leaderboard', usage: '.elb', role: 'everyone', enabled: true },
  { name: 'estats', category: 'Events & Guilds', description: 'View your seasonal event score & rank', usage: '.estats', role: 'everyone', enabled: true },
  { name: 'guilds', category: 'Events & Guilds', description: 'Browse or join an anime guild (Tempest, Jujutsu High, Survey Corps)', usage: '.guilds [join <name>]', role: 'everyone', enabled: true },

  // Gamble
  { name: 'slots', category: 'Gamble', description: 'Spin the 3-reel anime slot machine', usage: '.slots <amount>', role: 'everyone', enabled: true },
  { name: 'cf', category: 'Gamble', description: 'Flip a coin (heads or tails)', usage: '.cf <h|t> <amount>', role: 'everyone', enabled: true },
  { name: 'dice', category: 'Gamble', description: 'Roll two dice against Pieck', usage: '.dice <amount>', role: 'everyone', enabled: true },
  { name: 'db', category: 'Gamble', description: 'Double-or-nothing dice bet', usage: '.db <amount>', role: 'everyone', enabled: true },
  { name: 'dp', category: 'Gamble', description: 'Double payout lucky draw', usage: '.dp <amount>', role: 'everyone', enabled: true },
  { name: 'roulette', category: 'Gamble', description: 'Spin roulette on red, black, or green', usage: '.roulette <red|black|green> <amount>', role: 'everyone', enabled: true },
  { name: 'horse', category: 'Gamble', description: 'Bet on lanes 1–4 in the Chocobo/Horse derby', usage: '.horse <1-4> <amount>', role: 'everyone', enabled: true },
  { name: 'bj', category: 'Gamble', description: 'Play interactive Blackjack with Hit & Stand buttons', usage: '.bj <amount>', role: 'everyone', enabled: true },
  { name: 'rr', category: 'Gamble', description: 'High-multiplier lucky wheel spin', usage: '.rr <amount>', role: 'everyone', enabled: true },


  // Interaction (SFW Anime Reactions)
  { name: 'animekick', category: 'Interaction', description: 'Comedic anime kick GIF', usage: '.animekick @user', role: 'everyone', enabled: true },
  { name: 'smug', category: 'Interaction', description: 'Smug anime GIF', usage: '.smug', role: 'everyone', enabled: true },
  { name: 'hug', category: 'Interaction', description: 'Send a warm anime hug GIF/reaction', usage: '.hug [@user]', role: 'everyone', enabled: true },
  { name: 'kiss', category: 'Interaction', description: 'Send an anime cheek-kiss reaction', usage: '.kiss [@user]', role: 'everyone', enabled: true },
  { name: 'slap', category: 'Interaction', description: 'Send a comedic anime slap reaction', usage: '.slap [@user]', role: 'everyone', enabled: true },
  { name: 'wave', category: 'Interaction', description: 'Wave hello with an anime GIF', usage: '.wave [@user]', role: 'everyone', enabled: true },
  { name: 'pat', category: 'Interaction', description: 'Give wholesome headpats', usage: '.pat [@user]', role: 'everyone', enabled: true },
  { name: 'dance', category: 'Interaction', description: 'Celebrate with an anime dance', usage: '.dance', role: 'everyone', enabled: true },
  { name: 'sad', category: 'Interaction', description: 'React with a dramatic anime sad face', usage: '.sad', role: 'everyone', enabled: true },
  { name: 'smile', category: 'Interaction', description: 'Share a bright anime smile', usage: '.smile', role: 'everyone', enabled: true },
  { name: 'laugh', category: 'Interaction', description: 'Laugh out loud anime-style', usage: '.laugh', role: 'everyone', enabled: true },
  { name: 'lick', category: 'Interaction', description: 'Playful anime reaction', usage: '.lick [@user]', role: 'everyone', enabled: true },
  { name: 'punch', category: 'Interaction', description: 'Shonen anime power punch reaction', usage: '.punch [@user]', role: 'everyone', enabled: true },
  { name: 'bonk', category: 'Interaction', description: 'Send a comedic anime bonk', usage: '.bonk [@user]', role: 'everyone', enabled: true },
  { name: 'tickle', category: 'Interaction', description: 'Playful anime tickle reaction', usage: '.tickle [@user]', role: 'everyone', enabled: true },
  { name: 'shrug', category: 'Interaction', description: 'Anime shrug reaction', usage: '.shrug', role: 'everyone', enabled: true },

  { name: 'poke', category: 'Interaction', description: 'Anime poke GIF', usage: '.poke [@user]', role: 'everyone', enabled: true },
  { name: 'cuddle', category: 'Interaction', description: 'Anime cuddle GIF', usage: '.cuddle [@user]', role: 'everyone', enabled: true },
  { name: 'bite', category: 'Interaction', description: 'Anime bite GIF', usage: '.bite [@user]', role: 'everyone', enabled: true },
  { name: 'highfive', category: 'Interaction', description: 'Anime highfive GIF', usage: '.highfive [@user]', role: 'everyone', enabled: true },
  { name: 'cry', category: 'Interaction', description: 'Anime cry GIF', usage: '.cry', role: 'everyone', enabled: true },
  { name: 'blush', category: 'Interaction', description: 'Anime blush GIF', usage: '.blush', role: 'everyone', enabled: true },

  // Fun (SFW)
  { name: 'ship', category: 'Fun', description: 'Calculate anime compatibility meter between two names', usage: '.ship <name1> <name2>', role: 'everyone', enabled: true },
  { name: 'skill', category: 'Fun', description: 'Assign your anime Unique Skill', usage: '.skill [@user]', role: 'everyone', enabled: true },
  { name: 'duality', category: 'Fun', description: 'Reveal your anime hero vs villain duality', usage: '.duality', role: 'everyone', enabled: true },
  { name: 'gen', category: 'Fun', description: 'Generate a random anime character persona', usage: '.gen', role: 'everyone', enabled: true },
  { name: 'pov', category: 'Fun', description: 'Generate a funny anime POV scenario', usage: '.pov', role: 'everyone', enabled: true },
  { name: 'social', category: 'Fun', description: 'Check your social affinity stats', usage: '.social', role: 'everyone', enabled: true },
  { name: 'relation', category: 'Fun', description: 'Check RPG relationship status', usage: '.relation [@user]', role: 'everyone', enabled: true },
  { name: 'darkjoke', category: 'Fun', description: 'Dry, PG-13 anime dark humor one-liner', usage: '.darkjoke', role: 'everyone', enabled: true },
  { name: 'truth', category: 'Fun', description: 'Get an anime-themed Truth question', usage: '.truth', role: 'everyone', enabled: true },
  { name: 'dare', category: 'Fun', description: 'Get a fun WhatsApp group Dare challenge', usage: '.dare', role: 'everyone', enabled: true },
  { name: 'td', category: 'Fun', description: 'Random Truth or Dare prompt', usage: '.td', role: 'everyone', enabled: true },
  { name: 'uno', category: 'Fun', description: 'Play a quick UNO Wild / Reverse reaction in group', usage: '.uno', role: 'everyone', enabled: true },
  { name: 'meme', category: 'Fun', description: 'Fetch or generate an anime meme caption', usage: '.meme', role: 'everyone', enabled: true },
  { name: 'shootmeme', category: 'Fun', description: 'Dramatic anime meme reaction', usage: '.shootmeme', role: 'everyone', enabled: true },
  { name: 'coolmeme', category: 'Fun', description: 'Sunglasses cool anime reaction', usage: '.coolmeme', role: 'everyone', enabled: true },
  { name: 'sadmeme', category: 'Fun', description: 'Rainy-day anime meme reaction', usage: '.sadmeme', role: 'everyone', enabled: true },
  { name: 'triggered', category: 'Fun', description: 'Triggered anime aura meme reaction', usage: '.triggered', role: 'everyone', enabled: true },
  { name: 'couplepp', category: 'Fun', description: 'Suggest matching anime duo profile avatars', usage: '.couplepp', role: 'everyone', enabled: true },

  // Downloaders (Under development)
  { name: 'ig', category: 'Downloaders', description: 'Download an Instagram reel/post video', usage: '.ig <url>', role: 'everyone', enabled: false },
  { name: 'ttk', category: 'Downloaders', description: 'Download a TikTok video', usage: '.ttk <url>', role: 'everyone', enabled: false },
  { name: 'yt', category: 'Downloaders', description: "Download a YouTube video, or search by name. Add 'audio' for audio only", usage: '.yt <url|query> [audio]', role: 'everyone', enabled: false },
  { name: 'x', category: 'Downloaders', description: 'Download an X/Twitter video', usage: '.x <url>', role: 'everyone', enabled: false },
  { name: 'fb', category: 'Downloaders', description: 'Download a Facebook video', usage: '.fb <url>', role: 'everyone', enabled: false },
  { name: 'bandwidth', category: 'Admin', description: 'Show estimated monthly outbound bandwidth', usage: '.bandwidth', role: 'moderator', enabled: true },
  { name: 'testpreview', category: 'Admin', description: 'Test compact WhatsApp preview delivery', usage: '.testpreview', role: 'owner', enabled: true },
  { name: 'playstats', category: 'Admin', description: 'Show music provider health and estimated bandwidth', usage: '.playstats', role: 'moderator', enabled: true },
  { name: 'play', category: 'Downloaders', description: 'Find and play a song from YouTube', usage: '.play <song title or YouTube URL>', role: 'everyone', enabled: true },
  { name: 'reddit', category: 'Downloaders', description: 'Fetch top SFW post metadata from an anime subreddit', usage: '.reddit <subreddit>', role: 'everyone', enabled: false },

  // Search
  { name: 'anime', category: 'Search', description: 'Live MyAnimeList lookup via Jikan API (episodes, score, synopsis, poster)', usage: '.anime <title>', role: 'everyone', enabled: true },
  { name: 'manga', category: 'Search', description: 'Live Manga lookup via Jikan API (chapters, volumes, score, cover)', usage: '.manga <title>', role: 'everyone', enabled: true },
  { name: 'manhwa', category: 'Search', description: 'Live Korean Manhwa lookup via Jikan API', usage: '.manhwa <title>', role: 'everyone', enabled: true },
  { name: 'novel', category: 'Search', description: 'Live Light Novel lookup via Jikan API', usage: '.novel <title>', role: 'everyone', enabled: true },
  { name: 'pint', aliases: ['pinterest'], category: 'Search', description: 'Search anime aesthetic board ideas & art references', usage: '.pint <query>', role: 'everyone', enabled: true },
  { name: 'sauce', aliases: ['reverseimg'], category: 'Search', description: 'Trace anime scene source & episode tips', usage: '.sauce <title|scene>', role: 'everyone', enabled: false },
  { name: 'wallpaper', category: 'Search', description: 'Find HD anime wallpaper artworks via Jikan/Waifu API', usage: '.wallpaper <anime>', role: 'everyone', enabled: true },
  { name: 'lyrics', category: 'Search', description: 'Get anime opening/ending theme lyrics & romaji info', usage: '.lyrics <song>', role: 'everyone', enabled: true },
  { name: 'igstalk', category: 'Search', description: 'Check public creator profile format', usage: '.igstalk <handle>', role: 'everyone', enabled: false },
  { name: 'shazam', category: 'Search', description: 'Identify an anime soundtrack snippet from description', usage: '.shazam <hummed/lyric>', role: 'everyone', enabled: false },

  { name: 'ai', category: 'AI', description: 'Owner AI provider controls', usage: '.ai [status|usage|auto|groq|gemini|mistral]', role: 'owner', enabled: true },
  { name: 'mode', category: 'AI', description: 'Owner-only per-group operating mode', usage: '.mode [chat|full|off|status]', role: 'owner', enabled: true },
  { name: 'chat', category: 'AI', description: 'Owner controls for conversational AI', usage: '.chat [on|off|status]', role: 'owner', enabled: true },
  // AI (Groq powered)
  { name: 'gpt', category: 'AI', description: 'Ask Pieck AI (powered by OpenAI GPT-OSS on Groq)', usage: '.gpt <question>', role: 'everyone', enabled: true },
  { name: 'copilot', category: 'AI', description: 'Ask Pieck coding & bot-scripting assistant', usage: '.copilot <prompt>', role: 'everyone', enabled: true },
  { name: 'perplexity', category: 'AI', description: 'Deep anime lore & studio research breakdown', usage: '.perplexity <topic>', role: 'everyone', enabled: true },
  { name: 'imagine', category: 'AI', description: 'Craft a detailed anime illustration prompt & scene spec', usage: '.imagine <scene>', role: 'everyone', enabled: true },
  { name: 'upscale', category: 'AI', description: 'Explain & queue HD anime frame enhancement', usage: '.upscale', role: 'everyone', enabled: false },
  { name: 'tt', aliases: ['translate'], category: 'AI', description: 'Translate text into any language (reply to a message works too). Default: English', usage: '.tt <targetLang> <text> | reply + .tt <targetLang>', role: 'everyone', enabled: true },
  { name: 'tb', aliases: ['transcribe'], category: 'AI', description: 'Transcribe voice-note dialogue in WhatsApp runner', usage: '.tb <text|reply>', role: 'everyone', enabled: false },
  { name: 'ocr', category: 'AI', description: 'Extract & translate manga panel text', usage: '.ocr <panel text>', role: 'everyone', enabled: false },
  { name: 'tldr', category: 'AI', description: 'Summarize long anime arcs or chapter discussions', usage: '.tldr <text>', role: 'everyone', enabled: true },
  { name: 'tts', category: 'AI', description: 'Generate expressive anime voice-script lines', usage: '.tts <text>', role: 'everyone', enabled: false },
  { name: 'mem', category: 'AI', description: 'Show the list of personal memories Pieck remembers about you', usage: '.mem [add <note>|del <number>|clear]', role: 'everyone', enabled: true },

  // Converter
  { name: 's', aliases: ['sticker'], category: 'Converter', description: 'Convert quoted media into a WhatsApp WebP sticker', usage: '.s [pack | author]', role: 'everyone', enabled: false },
  { name: 'take', category: 'Converter', description: 'Update sticker pack & author metadata', usage: '.take <pack | author>', role: 'everyone', enabled: false },
  { name: 'toimg', category: 'Converter', description: 'Convert a static WhatsApp sticker back to PNG', usage: '.toimg', role: 'everyone', enabled: false },
  { name: 'tovid', category: 'Converter', description: 'Convert an animated sticker to MP4', usage: '.tovid', role: 'everyone', enabled: false },
  { name: 'rotate', category: 'Converter', description: 'Rotate image attachment by 90/180/270 degrees', usage: '.rotate <deg>', role: 'everyone', enabled: false },
  { name: 'carbon', category: 'Converter', description: 'Render code snippet inside a sleek monospace frame', usage: '.carbon <code>', role: 'everyone', enabled: true },
  { name: 'fancy', category: 'Converter', description: 'Convert text into Unicode fancy fonts', usage: '.fancy <text>', role: 'everyone', enabled: true },

  // Anime SFW
  { name: 'waifu', category: 'Anime SFW', description: 'Fetch a live SFW anime character artwork', usage: '.waifu', role: 'everyone', enabled: true },
  { name: 'neko', category: 'Anime SFW', description: 'Fetch a live SFW neko anime artwork', usage: '.neko', role: 'everyone', enabled: true },
  { name: 'maid', category: 'Anime SFW', description: 'Fetch a live SFW anime maid character artwork', usage: '.maid', role: 'everyone', enabled: true },
  { name: 'mori-calliope', category: 'Anime SFW', description: 'Fetch SFW VTuber Mori Calliope artwork/profile', usage: '.mori-calliope', role: 'everyone', enabled: true },
  { name: 'raiden-shogun', category: 'Anime SFW', description: 'Fetch SFW Genshin Impact Raiden Shogun artwork/profile', usage: '.raiden-shogun', role: 'everyone', enabled: true },
  { name: 'kamisato-ayaka', category: 'Anime SFW', description: 'Fetch SFW Genshin Impact Kamisato Ayaka artwork/profile', usage: '.kamisato-ayaka', role: 'everyone', enabled: true },
  { name: 'selfies', category: 'Anime SFW', description: 'Fetch SFW anime selfie-style artwork', usage: '.selfies', role: 'everyone', enabled: true },
  { name: 'uniform', category: 'Anime SFW', description: 'Fetch SFW anime school uniform character art', usage: '.uniform', role: 'everyone', enabled: true },
  { name: 'cosplay', category: 'Anime SFW', description: 'Browse SFW anime cosplay spotlight', usage: '.cosplay', role: 'everyone', enabled: true },

  // Admin
  { name: 'kick', category: 'Admin', description: 'Remove a member from the WhatsApp group', usage: '.kick <@user>', role: 'moderator', enabled: true },
  { name: 'delete', aliases: ['d'], category: 'Admin', description: 'Delete a replied-to group message', usage: '.delete / .d', role: 'admin', enabled: true },
  { name: 'antilink', category: 'Admin', description: 'Toggle automatic link blocking in group', usage: '.antilink <on|off>', role: 'admin', enabled: true },
  { name: 'antism', category: 'Admin', description: 'Toggle anti-spam flood protection', usage: '.antism <on|off>', role: 'admin', enabled: true },
  { name: 'antigs', aliases: ['antigroupstatus'], category: 'Admin', description: 'Toggle anti-group-status mention protection', usage: '.antigs <on|off>', role: 'admin', enabled: true },
  { name: 'warn', category: 'Admin', description: 'Issue a group-specific warning; removal at 5', usage: '.warn <@user> [reason]', role: 'admin', enabled: true },
  { name: 'unwarn', category: 'Admin', description: 'Remove one group warning', usage: '.unwarn <@user>', role: 'admin', enabled: true },
  { name: 'warnings', category: 'Admin', description: 'Check group warnings', usage: '.warnings <@user>', role: 'admin', enabled: true },
  { name: 'resetwarn', category: 'Admin', description: 'Clear warnings for a member', usage: '.resetwarn <@user>', role: 'admin', enabled: true },
  { name: 'gs', aliases: ['settings'], category: 'Admin', description: 'Show group moderation flags & activity stats', usage: '.gs', role: 'admin', enabled: true },
  { name: 'welcome', category: 'Admin', description: 'Toggle welcome greeting for new members', usage: '.welcome <on|off>', role: 'admin', enabled: true },
  { name: 'setwelcome', category: 'Admin', description: 'Customize the group welcome message', usage: '.setwelcome <message>', role: 'admin', enabled: true },
  { name: 'leave', category: 'Admin', description: 'Toggle goodbye message when members leave', usage: '.leave <on|off>', role: 'admin', enabled: true },
  { name: 'setleave', category: 'Admin', description: 'Customize the group goodbye message', usage: '.setleave <message>', role: 'admin', enabled: true },
  { name: 'purge', category: 'Admin', description: 'Clear inactive/warned entries', usage: '.purge', role: 'admin', enabled: true },
  { name: 'blacklist', category: 'Admin', description: 'Add or list blacklisted group keywords/users', usage: '.blacklist [word]', role: 'admin', enabled: true },
  { name: 'promote', category: 'Admin', description: 'Promote a member to Group Admin', usage: '.promote <@user>', role: 'admin', enabled: true },
  { name: 'demote', category: 'Admin', description: 'Demote an admin back to Member', usage: '.demote <@user>', role: 'admin', enabled: true },
  { name: 'mute', category: 'Admin', description: 'Set group to Admins-only messaging', usage: '.mute', role: 'admin', enabled: true },
  { name: 'unmute', category: 'Admin', description: 'Allow all members to send messages', usage: '.unmute', role: 'admin', enabled: true },
  { name: 'hidetag', category: 'Admin', description: 'Broadcast a clean announcement tagging all members silently', usage: '.hidetag <message>', role: 'moderator', enabled: true },
  { name: 'tagall', category: 'Admin', description: 'Mention all active members in the group', usage: '.tagall [note]', role: 'moderator', enabled: true },
  { name: 'activity', category: 'Admin', description: 'View message counts across group members', usage: '.activity', role: 'moderator', enabled: true },
  { name: 'active', category: 'Admin', description: 'List top active anime lounge members', usage: '.active', role: 'moderator', enabled: true },
  { name: 'inactive', category: 'Admin', description: 'List quiet members needing check-in', usage: '.inactive', role: 'moderator', enabled: true },
  { name: 'open', category: 'Admin', description: 'Open the group chat for all members', usage: '.open', role: 'admin', enabled: true },
  { name: 'close', category: 'Admin', description: 'Lock the group chat to admins only', usage: '.close', role: 'admin', enabled: true },
  { name: 'news', category: 'Admin', description: 'Fetch & broadcast trending anime news via Jikan', usage: '.news', role: 'moderator', enabled: true },
  { name: 'setxp', category: 'Admin', description: 'Set XP for yourself or a player', usage: '.setxp <xp> [@user]', role: 'admin', enabled: true },
  { name: 'nsfw', category: 'Admin', description: 'Content filter lock (locked to SFW-only in Pieck)', usage: '.nsfw <status>', role: 'admin', enabled: true },
];

