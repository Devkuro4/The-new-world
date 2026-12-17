export function sleepIntent(text: string, name = 'Pieck'): 'on' | 'off' | undefined {
  const clean = text.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/^please\s+/, '');
  const bot = name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const value = clean.replace(new RegExp('^@?' + bot + '[, ]+'), '').replace(/^please\s+/, '').replace(/\s+please$/, '');
  if (/^(?:go to sleep|go sleep|sleep|turn off chat)$/.test(value)) return 'off';
  if (/^(?:wake up|wake|turn on chat)$/.test(value)) return 'on';
}
export function technicalFailure(text: string): boolean {
  return /rate.limit|too many requests|\b429\b|quota|tokens? (?:limit|exhausted)|(?:limit|budget) (?:reached|exceeded)|api.key|server secrets|render environment|not configured|timed? ?out|timeout|took too long|fetch failed|ECONN|ENOTFOUND|database|supabase|internal server|\b(?:401|403|500|502|503|504)\b|provider error|service unavailable/i.test(text);
}
// Legacy game modules throw ordinary Error objects for expected rule violations.
// Only recognized, player-facing messages may escape the exception boundary.
export function isPlayerCommandError(error: unknown): boolean {
  if (!(error instanceof Error) || error.name !== 'Error') return false;
  const text = error.message.trim();
  if (technicalFailure(text)) return false;
  return /^(?:Claim your starter cards first with |[^\n]{1,100} needs to claim starter cards with |[^\n]{1,100} needs an available card\. Check |Use [.!/]|Use cmi |Usage:|Choose a page from |Choose an expedition first|Choose replacement|Choose another |Select (?:[1-4]|three|exactly three|a move|cards first)|Invalid (?:collection index|deck index|Battle Deck slot|move indices|switch|item quantity)|No (?:active (?:battle|PvP battle|Tower run|challenge)|pending challenge|available battle-ready cards|battle-ready cards|usable cards|Wild Card available|eligible status effect|completed expedition to claim|available cards for this pack|card variants have an ownership slot available)|Finish your (?:current Wild or PvP battle|battle)|Card (?:not found in your deck|is on expedition|on expedition|is already at maximum rarity)|(?:Battle )?Decks can only use battle-ready cards|Your Battle Deck already has four cards|That card is already in|Moves will be available after|This variant already has three owners|Every Card Battle variant already has three owners|The upgraded variant already has three owners|Mention one player|Cannot challenge yourself|Not your turn|Healing is on cooldown|Unknown (?:item|shop item|shop category|pack|expedition difficulty|Card Battle command)|Consumables disabled in PvP|Insufficient (?:inventory|Spirit Orbs|Credits|balance|Gold)|Cards must be identical and available|Unavailable (?:card|move)|Battle closed|Consumable unavailable|HP already full|Silenced:|Move not equipped|Already in battle|PvP cooldown|Pending challenge|XP Booster already active|Expedition already active|Ineligible cards:|❌ INVALID CARD SELECTION|Your expedition is still in progress|Collection changed|Your Tower run is active in another group|Daily Tower attempt already used|Clear the current floor first|Wild Card already (?:active|challenged)|You already lost to this Wild Card)/i.test(text);
}

export function shouldReportReplyError(reply: {status?: string; handler: string; text: string}): boolean {
  if (reply.status !== 'error' || reply.handler === 'Command Validation') return false;
  if (reply.handler === 'Error Handler') return true;
  // Structured command replies are usually user feedback. Only service handlers
  // may expose legacy technical failure strings; avoid matching user names/titles.
  return /^(?:Groq AI|Search|Translator|Apify|YouTube Search|.* Downloader|AI Memory)/i.test(reply.handler) && technicalFailure(reply.text);
}

export function safeDiagnostic(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.replace(/https?:\/\/\S+/gi, '[url]').replace(/\b(?:Bearer\s+)?(?:gsk_|sk-|eyJ)[\w.\-]+/gi, '[redacted]').replace(/(?:api[_ -]?key|authorization|password|secret|token)\s*[:=]\s*[^\s,;]+/gi, '[redacted]').replace(/\b[A-Za-z0-9_\-]{24,}\b/g, '[redacted]').slice(0, 350);
}
let lastFallback = 0;
export function quietFallback(now = Date.now()): string {
  if (now - lastFallback < 60_000) return '';
  lastFallback = now;
  return ['not nowww', "my brain isn't working rn", "i'm tired bye 😭"][Math.floor(Math.random()*3)];
}

export type GroupMode = 'full' | 'chat' | 'off';
export function groupMode(modes: Record<string, GroupMode> | undefined, group?: string): GroupMode {
  return group && (modes?.[group] === 'chat' || modes?.[group] === 'off') ? modes[group] : 'full';
}
export function modeAllows(mode: GroupMode, command: string, owner: boolean): boolean {
  if (command === 'mode' || command === 'chat' || command === 'ai') return owner;
  return mode === 'full' || (mode === 'chat' && ['', 'gpt', 'copilot', 'perplexity', 'askvn', 'voicechat'].includes(command));
}
