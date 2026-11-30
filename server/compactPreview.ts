import type { BotReplyPayload } from '../src/shared/botSchema.ts';

const SIMPLE_COMMANDS = new Set(['bal', 'balance', 'daily', 'bank', 'work', 'orbs', 'ebal']);

/** Only ordinary text-only economy commands can use the experimental preview. */
export function compactPreviewUrl(reply: BotReplyPayload, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const testing = reply.handler === 'Preview Test';
  if (!testing && env.LINK_THUMBNAILS?.trim().toLowerCase() === 'off') return;
  if (reply.imageBuffer || reply.imageUrl || reply.reactionTag || reply.pendingMedia || reply.startPendingMedia || reply.audioPath || reply.audioUrl || reply.videoPath) return;
  const thumb = reply.thumbnail;
  if (!thumb || (!testing && thumb.category !== 'Economy')) return;
  const command = thumb.title.split(' · ')[0].trim().replace(/^[^a-zA-Z0-9]+/, '').toLowerCase();
  if (!testing && !SIMPLE_COMMANDS.has(command)) return;
  for (const base of [env.RENDER_EXTERNAL_URL, env.APP_URL]) {
    try {
      const url = new URL(base || '');
      if (url.protocol !== 'https:' || url.username || url.password || /^(localhost|127\.|0\.|\[)/i.test(url.hostname)) continue;
      return new URL(`/pieck?cmd=${encodeURIComponent(command)}`, url.origin).href;
    } catch { /* no valid public URL: use the original native image */ }
  }
}

export function compactPreviewContent(reply: BotReplyPayload, text: string, thumbnail: Buffer | null, mentions: string[], env: NodeJS.ProcessEnv = process.env) {
  const sourceUrl = compactPreviewUrl(reply, env);
  if (!sourceUrl || !thumbnail?.length || thumbnail.length > 10_000 || thumbnail[0] !== 0xff || thumbnail[1] !== 0xd8 || thumbnail[2] !== 0xff || reply.status === 'blocked' || reply.status === 'error') return;
  return {
    text,
    ...(mentions.length ? { mentions } : {}),
    contextInfo: { ...(mentions.length ? { mentionedJid: mentions } : {}), externalAdReply: {
      title: reply.thumbnail!.title,
      body: 'Pieck · The New World',
      thumbnail,
      sourceUrl,
      mediaType: 1 as const,
      renderLargerThumbnail: false,
      showAdAttribution: false,
    } },
  };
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
