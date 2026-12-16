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
