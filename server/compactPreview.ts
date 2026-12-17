import type { BotReplyPayload } from '../src/shared/botSchema.ts';

const FEATURE_HANDLERS = new Set(['Welcome','Goodbye','Announcement','Leaderboards','Events','Help','Support','Preview Test']);
export function richPreviewEligible(reply: BotReplyPayload): boolean {
  if (reply.status === 'blocked' || reply.status === 'error' || reply.imageBuffer || reply.imageUrl || reply.reactionTag || reply.pendingMedia || reply.startPendingMedia || reply.audioPath || reply.audioUrl || reply.videoPath) return false;
  if (FEATURE_HANDLERS.has(reply.handler)) return true;
  if (!['Social','Mafia','Party Games','Hot Potato'].includes(reply.handler)) return false;
  // Only substantial game announcements; votes, acknowledgements and regular conversation stay text.
  return /(?:GC COURT|MAFIA LOBBY|MAFIA STATUS|VERDICT|COURT (?:OPEN|CASE|JURY)|GAME (?:START|OVER)|NEW ROUND|HOT POTATO|IMPOSTOR LOBBY)/i.test(reply.text.slice(0, 180));
}
export function compactPreviewUrl(reply: BotReplyPayload, env: NodeJS.ProcessEnv = process.env): string | undefined {
  if (env.LINK_THUMBNAILS?.trim().toLowerCase() === 'off' || !richPreviewEligible(reply)) return;
  const command = (reply.thumbnail?.title.split(' · ')[0] || reply.handler).trim().replace(/^[^a-zA-Z0-9]+/, '').toLowerCase();
  for (const base of [env.RENDER_EXTERNAL_URL, env.APP_URL]) {
    try {
      const url = new URL(base || '');
      if (url.protocol !== 'https:' || url.username || url.password || /^(localhost|127\.|0\.|\[)/i.test(url.hostname)) continue;
      return new URL(`/pieck?cmd=${encodeURIComponent(command)}`, url.origin).href;
    } catch {}
  }
}
export function compactPreviewContent(reply: BotReplyPayload, text: string, thumbnail: Buffer | null, mentions: string[], env: NodeJS.ProcessEnv = process.env) {
  const sourceUrl = compactPreviewUrl(reply, env);
  if (!sourceUrl || !thumbnail?.length || thumbnail.length > 30000 || thumbnail[0] !== 0xff || thumbnail[1] !== 0xd8 || thumbnail[2] !== 0xff) return;
  return { text, ...(mentions.length ? { mentions } : {}), contextInfo: { ...(mentions.length ? { mentionedJid: mentions } : {}), externalAdReply: {
    title: reply.thumbnail?.title || reply.handler, body: reply.thumbnail?.body || 'Pieck · The New World', thumbnail, sourceUrl, mediaType: 1 as const, renderLargerThumbnail: true, showAdAttribution: false,
  } } };
}

/** Fall back on an observable send failure. Client-side preview rendering is not acknowledged. */
export async function sendCompactOrImage<T>(preview: ReturnType<typeof compactPreviewContent>, sendPreview: (content: NonNullable<typeof preview>) => Promise<T>, sendImage: () => Promise<T>, onPreviewFailure?: (error: unknown) => void): Promise<T> {
  if (preview) {
    try { const result = await sendPreview(preview); if (result) return result; throw new Error('Preview returned no message'); } catch (error) { onPreviewFailure?.(error); }
  }
  return sendImage();
}

/** Build explicit protocol content; avoids Baileys automatic URL scraping. */
export function compactPreviewProtocol(content: NonNullable<ReturnType<typeof compactPreviewContent>>) {
  return { extendedTextMessage: { text: content.text, contextInfo: content.contextInfo } };
}
