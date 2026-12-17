import { createSerialQueue } from './operationDeadline.ts';
export type AiContext = { source: string; chatMode: string; groupId?: string; messageId?: string; quotedMessageId?: string; quotedSenderId?: string; quotedText?: string; quotedFromBot?: boolean };
export type Turn = { role: 'user' | 'assistant'; content: string; timestamp: string; messageId?: string; replyId?: string };
const anchors = new Map<string, { owner: string; thread: string }>();
const latest = new Map<string, string>();
const enqueue = createSerialQueue();
const scope = (c: AiContext) => JSON.stringify([c.source, c.chatMode, c.groupId || 'unknown']);
const base = (c: AiContext, owner: string) => JSON.stringify([scope(c), owner]);
const anchorKey = (c: AiContext, id: string) => JSON.stringify([scope(c), id]);
export function threadKey(c: AiContext, owner: string, store?: Record<string, Turn[]>): string {
  const b = base(c, owner);
  const quoted = c.quotedMessageId && anchors.get(anchorKey(c, c.quotedMessageId));
  // Recover persisted message IDs before falling back to a unique text match.
  // Only inspect this speaker's threads in this exact chat; never borrow another
  // member's history when they reply to a public bot message.
  const own = (quoted || (!c.quotedMessageId && latest.has(b)) ? [] : Object.entries(store || {})).filter(([key]) => {
    try { return JSON.parse(key)[0] === b; } catch { return false; }
  });
  const matchingId = c.quotedMessageId && own.find(([, turns]) => turns.some(t => t.role === 'assistant' && t.replyId === c.quotedMessageId));
  const normalized = (v: string) => v.normalize('NFKC').replace(/\s+/g, ' ').trim();
  const matches = c.quotedFromBot && c.quotedText ? own.filter(([, turns]) => turns.some(t => t.role === 'assistant' && normalized(t.content) === normalized(c.quotedText!.slice(0, 1200)))) : [];
  if (matchingId) c.quotedFromBot = true;
  const recovered = matchingId || (matches.length === 1 ? matches[0] : undefined);
  const recent = own.filter(([, turns]) => Date.now() - Date.parse(turns.at(-1)?.timestamp || '') < 30 * 60_000)
    .sort((a, b) => Date.parse(b[1].at(-1)!.timestamp) - Date.parse(a[1].at(-1)!.timestamp))[0];
  const thread = c.quotedMessageId ? (quoted && quoted.owner === owner ? quoted.thread : recovered ? JSON.parse(recovered[0])[1] : c.quotedMessageId) : latest.get(b) || (recent ? JSON.parse(recent[0])[1] : 'default');
  latest.set(b, thread);
  if (latest.size > 5000) latest.delete(latest.keys().next().value!);
  return JSON.stringify([b, thread]);
}
export function linkReply(c: AiContext, owner: string, key: string, replyId: string, store?: Record<string, Turn[]>) {
  const [, thread] = JSON.parse(key) as [string, string];
  for (const id of [c.messageId, replyId]) if (id) anchors.set(anchorKey(c, id), { owner, thread });
  if (store && c.messageId) {
    const turn = store[key]?.find(t => t.role === 'assistant' && t.messageId === c.messageId);
    if (turn) turn.replyId = replyId;
  }
  while (anchors.size > 10000) anchors.delete(anchors.keys().next().value!);
}
export function serialize<T>(c: AiContext, owner: string, run: () => Promise<T>): Promise<T> {
  const key = base(c, owner);
  return enqueue(key, run);
}
export function clearThreads(store: Record<string, Turn[]>, owner: string) {
  delete store[owner];
  for (const key of Object.keys(store)) { try { if (JSON.parse(JSON.parse(key)[0])[1] === owner) delete store[key]; } catch {} }
  for (const [key, value] of anchors) if (value.owner === owner) anchors.delete(key);
  for (const key of latest.keys()) if (JSON.parse(key)[1] === owner) latest.delete(key);
}
export function relevantMemories(notes: string[], input: string): string[] {
  const words = (s: string) => s.toLowerCase().replace(/favourite/g, 'favorite').match(/[a-z0-9]{3,}/g) || [];
  const stop = new Set(['the','and','you','your','what','that','this','have','with','about','remember','tell','was','are','for']);
  const query = new Set(words(input).filter(w => !stop.has(w)));
  if (/\b(what do you remember about me|what do you know about me)\b/i.test(input)) return notes.slice(0, 8);
  return notes.map(note => ({note, score: words(note).filter(w => query.has(w)).length})).filter(x => x.score > 0).sort((a,b) => b.score-a.score).slice(0, 5).map(x => x.note);
}
export function chatPrompt(c: AiContext, name: string, input: string, history: Pick<Turn, 'role' | 'content'>[] = []) {
  const lastBot = history.slice().reverse().find(t => t.role === 'assistant')?.content;
  return JSON.stringify({ currentSpeaker: name, currentMessage: input, previousPieckReply: !c.quotedFromBot && lastBot ? lastBot.slice(0, 1200) : undefined, quotedMessage: c.quotedText ? { author: c.quotedFromBot ? 'Pieck (your previous reply)' : c.quotedSenderId || 'unknown', text: c.quotedText.slice(0, 3500) } : undefined });
}
// Short does not mean context-free. Keep extra history for references and
// follow-ups without spending a second inference request to classify them.
export function needsConversationContext(input: string, c: AiContext, hasHistory: boolean): boolean {
  if (c.quotedText || c.quotedMessageId || c.quotedFromBot) return true;
  if (!hasHistory) return false;
  return /\b(?:me|you|him|her|them|he|she|they|it|that|this|those|these|mean|said|again|why|what about|wbu|hbu|same|really|which|who)\b/i.test(input) || input.trim().length < 40;
}
