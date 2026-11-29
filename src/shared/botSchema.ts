import { ATTACK_ON_TITAN_SHOOB_CARDS } from './shoobAttackOnTitanCards.ts';

export type CommandRole = 'everyone' | 'moderator' | 'admin' | 'owner';

export type CommandCategory =
  | 'General'
  | 'Cards'
  | 'Economy'
  | 'Games'
  | 'Events & Guilds'
  | 'Gamble'
  | 'Pokémon'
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
  dailyStreak?: number;
  lastWeekly?: number;
  lastMonthly?: number;
  lastBeg?: number;
  lastCrime?: number;
  lastDig?: number;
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
  nsfwLocked: true;
}

export interface BotConfig {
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
  pendingKind?: 'audio' | 'video';
  pendingLink?: string;
  /** Server-side temp video file (sent by the Baileys runner, then deleted). */
  videoPath?: string;
  buttons?: WhatsAppSimButton[];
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
  'Pokémon',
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
  // General
  { name: 'menu', aliases: ['help'], category: 'General', description: 'Display the full The new world / Pieck command menu or a specific category', usage: '.menu [category]', role: 'everyone', enabled: true },
  { name: 'support', category: 'General', description: 'Show the configured support contact', usage: '.support', role: 'everyone', enabled: true },
  { name: 'community', category: 'General', description: 'Show official The new world WhatsApp community groups', usage: '.community', role: 'everyone', enabled: true },
  { name: 'addbot', category: 'General', description: 'Instructions & invite link for adding Pieck to a group', usage: '.addbot', role: 'everyone', enabled: true },
  { name: 'rules', category: 'General', description: 'Show current group & bot rules', usage: '.rules', role: 'everyone', enabled: true },
  { name: 'test', category: 'General', description: 'Check Pieck response speed & runtime health', usage: '.test', role: 'everyone', enabled: true },
  { name: 'ping', aliases: ['speed', 'uptime'], category: 'General', description: 'Check Pieck response latency, uptime & status', usage: '.ping', role: 'everyone', enabled: true },
  { name: 'stats', aliases: ['botinfo', 'info'], category: 'General', description: 'Show command counts, uptime and registered players', usage: '.stats', role: 'everyone', enabled: true },
  { name: 'mods', category: 'General', description: 'List Pieck moderators and group admins', usage: '.mods', role: 'everyone', enabled: true },
  { name: 'addmod', category: 'Admin', description: 'Grant Pieck moderator access to a phone number', usage: '.addmod <country-code number>', role: 'admin', enabled: true },
  { name: 'delmod', aliases: ['unmod'], category: 'Admin', description: 'Remove Pieck moderator access from a phone number', usage: '.delmod <country-code number>', role: 'admin', enabled: true },
  { name: 'owner', category: 'General', description: 'Display bot creator profile (Master Kaneki)', usage: '.owner', role: 'everyone', enabled: true },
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
  { name: 'deck', category: 'Cards', description: 'View a Battle Deck card, view your deck, or select up to six battle-ready cards', usage: '.deck [number|collection numbers]', role: 'everyone', enabled: true },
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
  { name: 'cardpack', category: 'Cards', description: 'View card pack contents and rarity drop rates', usage: '.cardpack info', role: 'everyone', enabled: true },
  { name: 'openpack', category: 'Cards', description: 'Open a Universal Card Pack', usage: '.openpack [mini|midi|maxi]', role: 'everyone', enabled: true },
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
  { name: 'beg', category: 'Economy', description: 'Ask strangers in the plaza for spare Gold', usage: '.beg', role: 'everyone', enabled: true },
  { name: 'crime', category: 'Economy', description: 'Attempt a risky street caper for Gold', usage: '.crime', role: 'everyone', enabled: true },
  { name: 'fish', category: 'Economy', description: 'Fish for anime-world catches, Gold and rare items', usage: '.fish', role: 'everyone', enabled: true },
  { name: 'dig', category: 'Economy', description: 'Dig for buried Gold coins & sellable treasures', usage: '.dig', role: 'everyone', enabled: true },
  { name: 'daily', category: 'Economy', description: 'Claim your daily Gold streak, Orbs, and Stardust stipend', usage: '.daily', role: 'everyone', enabled: true },
  { name: 'weekly', category: 'Economy', description: 'Claim your weekly Gold, Orbs, and Stardust reward', usage: '.weekly', role: 'everyone', enabled: true },
  { name: 'monthly', category: 'Economy', description: 'Claim your monthly Gold, Orbs, and Stardust chest', usage: '.monthly', role: 'everyone', enabled: true },
  { name: 'wd', aliases: ['withdraw', 'wdall', 'withdrawall'], category: 'Economy', description: 'Withdraw Gold from your bank to wallet', usage: '.wd <amount|all|50%>', role: 'everyone', enabled: true },
  { name: 'dep', aliases: ['deposit', 'depall', 'depositall'], category: 'Economy', description: 'Deposit wallet Gold safely into the bank', usage: '.dep <amount|all|50%>', role: 'everyone', enabled: true },
  { name: 'donate', aliases: ['pay'], category: 'Economy', description: 'Send Gold from your wallet to another user', usage: '.donate <@user> <amount>', role: 'everyone', enabled: true },
  { name: 'lottery', category: 'Economy', description: 'Buy lottery tickets (250 Gold each; auto-draws at 5 tickets)', usage: '.lottery [count]', role: 'everyone', enabled: true },
  { name: 'lotterylist', category: 'Economy', description: 'Show current lottery jackpot and participants', usage: '.lotterylist', role: 'everyone', enabled: true },
  { name: 'rich', category: 'Economy', description: 'Global richest players ranking by net Gold worth', usage: '.rich', role: 'everyone', enabled: true },
  { name: 'topmoney', aliases: ['topwallet'], category: 'Economy', description: 'Top players by Gold carried in wallet', usage: '.topmoney', role: 'everyone', enabled: true },
  { name: 'topbank', category: 'Economy', description: 'Top players by Gold stored in bank', usage: '.topbank', role: 'everyone', enabled: true },
  { name: 'richg', category: 'Economy', description: 'Richest active players in this group', usage: '.richg', role: 'everyone', enabled: true },
  { name: 'p', aliases: ['profile'], category: 'Economy', description: 'Show your profile, a mentioned player, or the author of a replied message', usage: '.p [@user]', role: 'everyone', enabled: true },
  { name: 'xp', aliases: ['level', 'rank'], category: 'Economy', description: 'View your live XP progress, level & global rank', usage: '.xp', role: 'everyone', enabled: true },
  { name: 'setpp', aliases: ['setpfp', 'setavatar'], category: 'Economy', description: 'Set your profile picture (reply to an image message)', usage: '.setpp [clear]', role: 'everyone', enabled: true },
  { name: 'setcover', aliases: ['setbanner', 'setbg'], category: 'Economy', description: 'Set your profile cover image (reply to an image or send with caption)', usage: '.setcover [clear]', role: 'everyone', enabled: true },
  { name: 'edit', category: 'Economy', description: 'Show editable profile fields', usage: '.edit', role: 'everyone', enabled: true },
  { name: 'bio', aliases: ['setbio'], category: 'Economy', description: 'Set your anime profile bio', usage: '.setbio <text>', role: 'everyone', enabled: true },
  { name: 'setage', category: 'Economy', description: 'Set display age on your profile', usage: '.setage <number>', role: 'everyone', enabled: true },
  { name: 'inv', aliases: ['inventory'], category: 'Economy', description: 'Inspect items and consumables in your bag', usage: '.inv', role: 'everyone', enabled: true },
  { name: 'shop', category: 'Economy', description: 'Open The new world Gold item shop', usage: '.shop', role: 'everyone', enabled: true },
  { name: 'buy', category: 'Economy', description: 'Buy an item from the Gold item shop', usage: '.buy <item> [qty]', role: 'everyone', enabled: true },
  { name: 'use', category: 'Economy', description: 'Use an item from your inventory', usage: '.use <item>', role: 'everyone', enabled: true },
  { name: 'sell', category: 'Economy', description: 'Sell an inventory item for Gold', usage: '.sell <item> [qty|all]', role: 'everyone', enabled: true },
  { name: 'lb', aliases: ['leaderboard'], category: 'Economy', description: 'View XP & Level leaderboard', usage: '.lb', role: 'everyone', enabled: true },
  { name: 'stlb', category: 'Economy', description: 'View Stardust & Orbs leaderboard', usage: '.stlb', role: 'everyone', enabled: true },
  { name: 'roast', category: 'Economy', description: 'Generate a witty anime-themed roast', usage: '.roast [@name]', role: 'everyone', enabled: true },
  { name: 'gamble', aliases: ['bet'], category: 'Economy', description: 'Quick high-stakes Gold wager against Pieck', usage: '.gamble <amount>', role: 'everyone', enabled: true },
  { name: 'loan', category: 'Economy', description: 'Borrow Gold from the guild bank (10% fee, capped)', usage: '.loan <amount|repay <amt>>', role: 'everyone', enabled: true },
  { name: 'repay', category: 'Economy', description: 'Repay your guild bank Gold loan', usage: '.repay <amount|all>', role: 'everyone', enabled: true },
  { name: 'mycds', aliases: ['cooldowns', 'cds'], category: 'Economy', description: 'Check your live economy cooldowns & active buffs', usage: '.mycds', role: 'everyone', enabled: true },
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
  { name: 'hangman', category: 'Games', description: 'Play Hangman word guessing for Gold & XP', usage: '.hangman [letter|reset]', role: 'everyone', enabled: true },
  { name: 'riddle', category: 'Games', description: 'Solve a riddle challenge for Gold & XP', usage: '.riddle [answer]', role: 'everyone', enabled: true },
  { name: 'mathquiz', aliases: ['math'], category: 'Games', description: 'Solve a quick math challenge for Gold & XP', usage: '.mathquiz [answer]', role: 'everyone', enabled: true },
  { name: 'guessnumber', aliases: ['gn'], category: 'Games', description: 'Guess the secret number (1-100) for Gold & XP', usage: '.guessnumber [1-100|reset]', role: 'everyone', enabled: true },
  { name: 'chess', category: 'Games', description: 'Show chess availability', usage: '.chess', role: 'everyone', enabled: true },
  { name: 'aquiz', category: 'Games', description: 'Start a live Anime Trivia challenge with button answers', usage: '.aquiz', role: 'everyone', enabled: true },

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
  { name: 'highlow', aliases: ['hl'], category: 'Gamble', description: 'Predict if the next drawn card is higher or lower', usage: '.highlow <amount> <high|low>', role: 'everyone', enabled: true },
  { name: 'crash', category: 'Gamble', description: 'Bet Gold on a rising multiplier before it crashes', usage: '.crash <amount>', role: 'everyone', enabled: true },
  { name: 'rr', category: 'Gamble', description: 'High-multiplier lucky wheel spin', usage: '.rr <amount>', role: 'everyone', enabled: true },

  // Pokémon
  { name: 'pmenu', category: 'Pokémon', description: 'Open Pokémon RPG hub, catch wild spawns & inspect party', usage: '.pmenu [catch|party]', role: 'everyone', enabled: true },

  // Interaction (SFW Anime Reactions)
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
  { name: 'wyr', aliases: ['wouldyourather'], category: 'Fun', description: 'Anime Would You Rather prompt powered by Groq', usage: '.wyr', role: 'everyone', enabled: true },
  { name: 'darkjoke', category: 'Fun', description: 'Dry, PG-13 anime dark humor one-liner', usage: '.darkjoke', role: 'everyone', enabled: true },
  { name: 'truth', category: 'Fun', description: 'Get an anime-themed Truth question', usage: '.truth', role: 'everyone', enabled: true },
  { name: 'dare', category: 'Fun', description: 'Get a fun WhatsApp group Dare challenge', usage: '.dare', role: 'everyone', enabled: true },
  { name: 'td', category: 'Fun', description: 'Random Truth or Dare prompt', usage: '.td', role: 'everyone', enabled: true },
  { name: '8ball', category: 'Fun', description: 'Ask the Magic 8-Ball a yes/no question', usage: '.8ball <question>', role: 'everyone', enabled: true },
  { name: 'joke', category: 'Fun', description: 'Get a clean random joke', usage: '.joke', role: 'everyone', enabled: true },
  { name: 'quote', category: 'Fun', description: 'Get an inspiring anime or wisdom quote', usage: '.quote', role: 'everyone', enabled: true },
  { name: 'fact', category: 'Fun', description: 'Learn an interesting random fact', usage: '.fact', role: 'everyone', enabled: true },
  { name: 'rate', category: 'Fun', description: 'Rate a member or topic out of 100', usage: '.rate [@user|topic]', role: 'everyone', enabled: true },
  { name: 'compliment', category: 'Fun', description: 'Send a wholesome compliment to someone', usage: '.compliment [@user]', role: 'everyone', enabled: true },
  { name: 'rps', category: 'Fun', description: 'Play Rock, Paper, Scissors against Pieck', usage: '.rps <rock|paper|scissors>', role: 'everyone', enabled: true },
  { name: 'pick', aliases: ['choose'], category: 'Fun', description: 'Let Pieck pick randomly between options', usage: '.pick <opt1 | opt2 | ...>', role: 'everyone', enabled: true },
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
  { name: 'play', category: 'Downloaders', description: 'Find and play a song from YouTube', usage: '.play <song title>', role: 'everyone', enabled: true },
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
  { name: 'delete', category: 'Admin', description: 'Delete a flagged message from group chat', usage: '.delete', role: 'moderator', enabled: true },
  { name: 'antilink', category: 'Admin', description: 'Toggle automatic link blocking in group', usage: '.antilink <on|off>', role: 'admin', enabled: true },
  { name: 'antism', aliases: ['antispam'], category: 'Admin', description: 'Toggle anti-spam flood protection', usage: '.antism <on|off>', role: 'admin', enabled: true },
  { name: 'antigs', aliases: ['antigroupstatus'], category: 'Admin', description: 'Toggle anti-group-status mention protection', usage: '.antigs <on|off>', role: 'admin', enabled: true },
  { name: 'warn', category: 'Admin', description: 'Issue a moderation warning (3 warns = kick)', usage: '.warn <@user>', role: 'moderator', enabled: true },
  { name: 'warnings', aliases: ['warns'], category: 'Admin', description: 'Check warning count for yourself or a member', usage: '.warnings [@user]', role: 'moderator', enabled: true },
  { name: 'resetwarn', aliases: ['clearwarns'], category: 'Admin', description: 'Clear warnings for a member', usage: '.resetwarn <@user>', role: 'moderator', enabled: true },
  { name: 'gs', aliases: ['groupstats'], category: 'Admin', description: 'Show group moderation flags & activity stats', usage: '.gs', role: 'admin', enabled: true },
  { name: 'welcome', category: 'Admin', description: 'Toggle welcome greeting for new members', usage: '.welcome <on|off>', role: 'admin', enabled: true },
  { name: 'setwelcome', category: 'Admin', description: 'Customize the group welcome message', usage: '.setwelcome <message>', role: 'admin', enabled: true },
  { name: 'leave', aliases: ['goodbye'], category: 'Admin', description: 'Toggle goodbye message when members leave', usage: '.leave <on|off>', role: 'admin', enabled: true },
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
  { name: 'open', aliases: ['unlockgroup'], category: 'Admin', description: 'Open the group chat for all members', usage: '.open', role: 'admin', enabled: true },
  { name: 'close', aliases: ['lockgroup'], category: 'Admin', description: 'Lock the group chat to admins only', usage: '.close', role: 'admin', enabled: true },
  { name: 'news', category: 'Admin', description: 'Fetch & broadcast trending anime news via Jikan', usage: '.news', role: 'moderator', enabled: true },
  { name: 'setxp', category: 'Admin', description: 'Set XP for yourself or a player', usage: '.setxp <xp> [@user]', role: 'admin', enabled: true },
  { name: 'nsfw', category: 'Admin', description: 'Content filter lock (locked to SFW-only in Pieck)', usage: '.nsfw <status>', role: 'admin', enabled: true },
];

