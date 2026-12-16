// Text UI — "Design E": bar rail with ornaments.
// Clean left bar rail (▎), dotted dividers (┈), ornament headers (✦ TITLE ✦),
// chevron rows (❯), and arrow footers (↳) — crisp in both WhatsApp and web preview.

const RAIL = '▎';
const DOTS = '┈┈┈┈┈┈┈┈┈┈┈┈┈┈┈';
const FENCE = '```';

const CATEGORY_ICONS: Record<string, string> = {
  General: '⚙',
  Cards: '🎴',
  Economy: '💰',
  Games: '🎮',
  'Events & Guilds': '🎉',
  Gamble: '🎰',
  Interaction: '👥',
  Fun: '🎭',
  Downloaders: '📲',
  Search: '🔍',
  AI: '🤖',
  Converter: '🔄',
  'Anime SFW': '🌸',
  Admin: '🛡',
};

const LABEL_ICONS: Array<[RegExp, string]> = [
  [/^(player|you are)$/i, '👤'],
  [/^name$/i, '🧑'],
  [/^user$/i, '👤'],
  [/^wallet$/i, '👛'],
  [/^bank$/i, '🏦'],
  [/^orbs$/i, '🔮'],
  [/^net worth$/i, '💎'],
  [/^stardust$/i, '✨'],
  [/^value|price|worth|reward|bet|payout|jackpot$/i, '🪙'],
  [/^series|anime|manga$/i, '📺'],
  [/^tier|rank|rarity$/i, '🏅'],
  [/^stats$/i, '⚔️'],
  [/^level|xp$/i, '⭐'],
  [/^guild$/i, '🏰'],
  [/^prefix$/i, '⌨️'],
  [/^community$/i, '🌐'],
  [/^groq ai|ai$/i, '🤖'],
  [/^whatsapp$/i, '📱'],
  [/^card$/i, '🎴'],
  [/^loan( debt)?$/i, '💳'],
];

const HAS_EMOJI_START_RE = /^[\p{Extended_Pictographic}\u2600-\u27BF]/u;

function withLabelIcon(label: string): string {
  if (HAS_EMOJI_START_RE.test(label)) return label;
  for (const [rx, icon] of LABEL_ICONS) {
    if (rx.test(label.trim())) return `${icon} ${label}`;
  }
  return label;
}

export function stripMarkup(text: string): string {
  return text
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s.,;:!?)]|$)/g, '$1$2')
    .replace(/`([^`\n]*)`/g, '$1');
}

export function formatDesignERail(opts: {
  title: string;
  rows: Array<{ label?: string; value?: string; text?: string; dividerAfter?: boolean }>;
  footer?: string;
}): string {
  const lines = [`*「 ${stripMarkup(opts.title).toUpperCase()} 」*`, '─────────────'];
  for (const row of opts.rows) {
    if (row.text !== undefined) lines.push(row.text);
    else if (row.label !== undefined) lines.push(`${withLabelIcon(stripMarkup(row.label))}${row.value ? ': '+row.value : ''}`);
    if(row.dividerAfter) lines.push('─────────────');
  }
  if(opts.footer) lines.push('─────────────',opts.footer);
  return lines.join('\n').trim();
}

// ───────────── Menu ─────────────

export function verticalMenu(title: string, sections: Array<{heading?: string; rows: string[]}>, subtitle?: string): string {
  const lines = [`▎ ✦ ${stripMarkup(title).toUpperCase()} ✦`, '▎ ─────────────'];
  if (subtitle) lines.push(`▎ ${stripMarkup(subtitle)}`);
  for (const section of sections) {
    lines.push('▎');
    if (section.heading) lines.push(`▎ *${stripMarkup(section.heading).toUpperCase()}*`);
    for (const row of section.rows) for (const line of row.split('\n')) lines.push(line ? `▎ ${line}` : '▎');
  }
  lines.push('▎ ─────────────');
  return lines.join('\n');
}


const MENU_BOX_BOTTOM = '┗━━━━━━━━━━━━━━';

function formatMenuCategorySlug(category: string): string {
  return category
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[\s&]+/)[0];
}

function renderMenuBox(heading:string,entries:string[]):string[]{return [`*「 ${stripMarkup(heading)} 」*`,'','─────────────','',...entries,'','─────────────'];}

export function buildMenuUi(opts: {
  title: string;
  botName: string;
  prefix: string;
  groups: Array<{ category: string; commands: string[]; underDevelopment?: boolean }>;
  activeCategory?: string;
  activeNotice?: { title: string; message: string };
  example: string;
}): { caption: string; body: string } {
  const groups = opts.activeCategory
    ? opts.groups.filter(g => g.category.toLowerCase() === opts.activeCategory?.toLowerCase())
    : opts.groups;
  const sections = opts.activeNotice
    ? [{heading: opts.activeNotice.title, rows: [opts.activeNotice.message]}]
    : groups.filter(g => g.commands.length || g.underDevelopment).map(g => ({
      heading: `${CATEGORY_ICONS[g.category] || '•'} ${g.category.toUpperCase()}`,
      rows: g.commands.length ? g.commands.map(cmd => `${opts.prefix}${cmd}`) : ['Under development'],
    }));
  const body = verticalMenu(`${opts.botName.toUpperCase()} MENU`, sections, opts.title);
  return { caption: body, body };
}

// ───────────── Automatic reply styling (Design E) ─────────────

type Row = { kind: 'row'; label: string; value: string } | { kind: 'text'; text: string };

const TITLE_RE = /^\*([^*\n]+)\*$/;
const BOX_ROW_RE = /^┣\s*(.*)$/;
const BOX_CONT_RE = /^┃\s*(.*)$/;
const BOX_END_RE = /^┗━+$/;
const DOT_ROW_RE = /^(.+?) {2}• {2}(.+)$/;
const BULLET_RE = /^• (.+)$/;
const KV_RE = /^([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ ]{0,15}): (.+)$/;
const HINT_RE = /^(Manage:|Use |Claim with:|Try |Send )/i;

function isRowLine(line: string): boolean {
  return BOX_ROW_RE.test(line) || DOT_ROW_RE.test(line) || BULLET_RE.test(line) || KV_RE.test(stripMarkup(line));
}

function parseRow(rawLine: string): Row | null {
  let m = rawLine.match(BOX_CONT_RE);
  if (m) return { kind: 'text', text: stripMarkup(m[1]) };

  m = rawLine.match(BOX_ROW_RE);
  if (m) return splitKv(stripMarkup(m[1]));

  m = rawLine.match(DOT_ROW_RE);
  if (m) return { kind: 'row', label: stripMarkup(m[1]), value: stripMarkup(m[2]) };

  m = rawLine.match(BULLET_RE);
  if (m) return splitBullet(stripMarkup(m[1]));

  const clean = stripMarkup(rawLine);
  if (KV_RE.test(clean)) return splitKv(clean);
  return { kind: 'text', text: clean };
}

function splitKv(text: string): Row {
  const idx = text.indexOf(': ');
  if (idx > 0 && idx <= 20) {
    return { kind: 'row', label: text.slice(0, idx), value: text.slice(idx + 2) };
  }
  return { kind: 'text', text };
}

function splitBullet(text: string): Row {
  const dash = text.indexOf(' — ');
  if (dash > 0 && dash <= 26) return { kind: 'row', label: text.slice(0, dash), value: text.slice(dash + 3) };
  const colon = text.indexOf(': ');
  if (colon > 0 && colon <= 20) return { kind: 'row', label: text.slice(0, colon), value: text.slice(colon + 2) };
  return { kind: 'text', text };
}

function renderBlock(title: string, bodyLines: string[], footerHint?: string): string {
  const rows = bodyLines.map(parseRow).filter((r): r is Row => r !== null);
  const out = [
    `${RAIL}✦ ${stripMarkup(title).toUpperCase()} ✦`,
    `${RAIL}${DOTS}`,
  ];
  for (const row of rows) {
    if (row.kind === 'row') {
      const label = withLabelIcon(row.label);
      out.push(`${RAIL}${label} ❯ ${row.value}`);
    } else {
      out.push(`${RAIL}${row.text}`);
    }
  }
  if (footerHint) {
    out.push(RAIL);
    out.push(`${RAIL}↳ ${stripMarkup(footerHint)}`);
  }
  return out.join('\n');
}

/**
 * Restyles a built-in command reply into Design E (bar rail with ornaments).
 * Already-styled Design E rails, fenced blocks, and plain conversational AI replies
 * are preserved unchanged.
 */
function legacyApplyTextUi(text: string): string {
  if (!text || text.includes(FENCE) || text.includes(`${RAIL}✦`) || text.includes('┏━━━「') || text.includes('━〔')) return text;

  const lines = text.split('\n');
  const result: string[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    if (!TITLE_RE.test(line)) {
      result.push(line);
      i += 1;
      continue;
    }

    let j = i + 1;
    const body: string[] = [];
    while (j < lines.length && lines[j].trim() !== '') {
      if (BOX_END_RE.test(lines[j])) {
        j += 1;
        break;
      }
      body.push(lines[j]);
      j += 1;
    }

    if (!body.some(isRowLine)) {
      result.push(line);
      i += 1;
      continue;
    }

    let footerHint: string | undefined;
    if (body.length > 1 && HINT_RE.test(stripMarkup(body[body.length - 1]))) {
      footerHint = body.pop();
    } else if (lines[j] !== undefined && lines[j].trim() === '' && lines[j + 1] && HINT_RE.test(stripMarkup(lines[j + 1]))) {
      footerHint = lines[j + 1];
      j += 2;
    }

    result.push(renderBlock(line.slice(1, -1), body, footerHint));
    i = j;
  }

  return result.join('\n');
}

// Convert the existing rail/heading variants without altering commands or narration.
export function applyTextUi(text:string):string {
 if(!text||text.includes(FENCE)||/^\*?「/.test(text))return text;
 const lines=text.split('\n'), first=lines[0];
 const heading=first.match(/^\*([^*]+)\*$/)||first.match(/^▎✦ (.+?) ✦$/)||first.match(/^━+〔\s*(.*?)\s*〕━*$/)||first.match(/^✦\s*\*?(.+?)\*?\s*✦$/);
 if(!heading||lines.length<2)return text;
 const title=stripMarkup(heading[1]).trim();
 const normalized=/HOT POTATO/i.test(title)?`🥔 ${title.replace(/🥔/gu,'').trim().toUpperCase()} 🥔`:title.toUpperCase();
 const body=lines.slice(1).map(l=>l.replace(/^▎\s*/,'').replace(/^↳\s*/,'').replace(/^┃\s*▸?\s*/,'').replace(/^┣\s*/,'').replace(/ ❯ /,': ')).filter(l=>!/^[-━┈─]{4,}$/.test(l)&&!/^┗━+$/.test(l));
 return `*「 ${normalized} 」*\n\n─────────────\n\n${body.join('\n').replace(/\n{3,}/g,'\n\n').trim()}`;
}

/** Compact structured bot output without changing wording, mentions or prose paragraphs. */
export function compactBotSpacing(text: string): string {
  if (!text || text.includes(FENCE)) return text;
  const divider = (line: string) => /^[─━┈—-]{4,}$/u.test(line.trim());
  const heading = (line: string) => /^\*?「.+」\*?$|^▎✦.+✦$/u.test(line.trim());
  const row = (line: string) => /^(?:[\p{Extended_Pictographic}\u2600-\u27BF]\uFE0F?\s*)?\*?[\p{L}][\p{L}\p{N} /&()_-]{0,35}\*?:/u.test(line.trim()) || /^\s*(?:[•❯┣┃▎]|\d+[.)]\s)/u.test(line);
  const mention = (line: string) => /^@[^\s]+$/u.test(line.trim());
  const lines = text.split('\n');
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim()) { out.push(line); continue; }
    let next = i + 1;
    while (next < lines.length && !lines[next].trim()) next++;
    const a = out[out.length - 1] || '', b = lines[next] || '';
    if (a && b && !divider(a) && !divider(b) && !heading(a) && !(row(a) && row(b)) && !(mention(a) && row(b))) out.push('');
    i = next - 1;
  }
  return out.join('\n');
}
