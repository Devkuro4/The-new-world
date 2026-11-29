import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import 'dotenv/config';
import JSZip from 'jszip';
import { cloudEnabled, flushBotSnapshot } from './server/supabaseStore.ts';
import express, { type Request, type Response } from 'express';
import {
  disconnectBaileysSession,
  getBaileysStatus,
  refreshBaileysGroups,
  requestPairingForNumber,
} from './server/baileysManager.ts';
import {
  botState,
  generateBaileysBotCode,
  handleIncomingMessage,
  persistState,
  restoreCloudState,
  warmUpYtDlp,
} from './server/botEngine.ts';
import { hasGroqKey } from './server/groqClient.ts';
import { ASSET_DIR, getThumbImageUrl, resolveThumbKey } from './server/assets.ts';
import { loadCardArtwork } from './server/cardBattleArtwork.ts';
import { renderProfileCardBuffer } from './server/profileRenderer.ts';
import { getRuntimeStatus, startRuntimeControl, switchRuntime } from './server/instanceControl.ts';
import type { AnimeCard, BotCommandDef, CommandRole } from './src/shared/botSchema.ts';

const nodeRequire = createRequire(import.meta.url);
const battleRegistry = nodeRequire('./server/cardBattle/registry.cjs');
const battleMoves = nodeRequire('./server/cardBattle/moves.cjs');



interface RawBodyRequest extends Request {
  rawBody?: Buffer;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getWhatsAppConfigStatus() {
  return {
    groqConfigured: hasGroqKey(),
    verifyTokenConfigured: Boolean(process.env.WHATSAPP_VERIFY_TOKEN?.trim()),
    accessTokenConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN?.trim()),
    phoneNumberIdConfigured: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID?.trim()),
    appSecretConfigured: Boolean(process.env.WHATSAPP_APP_SECRET?.trim()),
  };
}

async function sendMetaWhatsAppReply(toPhone: string, text: string, imageUrl?: string): Promise<{ ok: boolean; error?: string }> {
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  if (!accessToken || !phoneNumberId) {
    return { ok: false, error: 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID not set in Secrets.' };
  }

  const endpoint = `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`;
  const payload = imageUrl
    ? {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'image',
        image: {
          link: imageUrl,
          caption: text.slice(0, 1024),
        },
      }
    : {
        messaging_product: 'whatsapp',
        to: toPhone,
        type: 'text',
        text: {
          preview_url: false,
          body: text.slice(0, 4096),
        },
      };

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });

  if (!res.ok) {
    const errText = await res.text();
    return { ok: false, error: `Meta Graph API ${res.status}: ${errText.slice(0, 200)}` };
  }
  return { ok: true };
}

async function processMetaWebhookBody(body: unknown): Promise<{ processed: number; replies: Array<{ to: string; handler: string; text: string }> }> {
  void body;
  // Meta Cloud API messages handled here are direct messages. Pieck is group-only.
  return { processed: 0, replies: [] };
}

async function startServer() {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (cloudEnabled && !adminPassword) throw new Error('ADMIN_PASSWORD is required with cloud storage');
  await restoreCloudState();
  const app = express();
  app.disable('x-powered-by');
  const port = Number(process.env.PORT) || 3000;

  // Lightweight gzip compression for JSON/HTML/text responses to save Render bandwidth
  app.use((req, res, next) => {
    const accept = String(req.headers['accept-encoding'] || '');
    if (!/\bgzip\b/i.test(accept)) return next();
    const origSend = res.send.bind(res);
    res.send = ((body?: unknown) => {
      if (res.headersSent || res.getHeader('Content-Encoding')) return origSend(body as any);
      let buf: Buffer | null = null;
      let contentType = String(res.getHeader('Content-Type') || '');
      if (Buffer.isBuffer(body)) {
        buf = body;
      } else if (typeof body === 'string') {
        buf = Buffer.from(body);
        if (!contentType) contentType = 'text/html; charset=utf-8';
      } else if (body !== undefined && body !== null && typeof body === 'object') {
        buf = Buffer.from(JSON.stringify(body));
        if (!contentType) res.setHeader('Content-Type', 'application/json; charset=utf-8');
        contentType = 'application/json';
      }
      const compressible = /json|text\/|javascript|xml|svg/i.test(contentType);
      if (buf && compressible && buf.length >= 1024) {
        const gz = zlib.gzipSync(buf, { level: 6 });
        if (gz.length < buf.length) {
          res.setHeader('Content-Encoding', 'gzip');
          res.setHeader('Vary', 'Accept-Encoding');
          res.removeHeader('Content-Length');
          return origSend(gz as any);
        }
      }
      return origSend(body as any);
    }) as typeof res.send;
    next();
  });

  app.use(
    express.json({
      limit: '8mb',
      verify: (req, _res, buf) => {
        (req as RawBodyRequest).rawBody = buf;
      },
    })
  );

  // Render the dashboard's own login screen, while protecting every sensitive
  // API with a signed, HttpOnly session cookie.
  const authSecret = crypto.createHash('sha256').update(`pieck:${adminPassword || 'local-no-password'}`).digest();
  const cookieName = 'pieck_admin_session';
  const parseCookies = (header = '') => Object.fromEntries(
    header.split(';').map(value => value.trim().split('=').map(decodeURIComponent)).filter(parts => parts.length === 2),
  );
  const validSession = (token?: string) => {
    if (!adminPassword) return true;
    const [expiresRaw, signature] = String(token || '').split('.');
    const expires = Number(expiresRaw);
    if (!Number.isFinite(expires) || expires < Date.now() || !signature) return false;
    const expected = crypto.createHmac('sha256', authSecret).update(expiresRaw).digest('hex');
    return safeEqual(signature, expected);
  };
  app.get('/api/auth/status', (req, res) => {
    const authenticated = validSession(parseCookies(req.headers.cookie)[cookieName]);
    res.status(authenticated ? 200 : 401).json({ authenticated, passwordRequired: Boolean(adminPassword) });
  });
  app.post('/api/auth/login', (req, res) => {
    if (!adminPassword || safeEqual(String(req.body?.password || ''), adminPassword)) {
      const expires = Date.now() + 12 * 60 * 60 * 1000;
      const signature = crypto.createHmac('sha256', authSecret).update(String(expires)).digest('hex');
      const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
      res.setHeader('Set-Cookie', `${cookieName}=${expires}.${signature}; Path=/; HttpOnly; SameSite=Strict; Max-Age=43200${secure}`);
      res.json({ authenticated: true });
      return;
    }
    res.status(401).json({ error: 'Incorrect password.' });
  });
  app.post('/api/auth/logout', (_req, res) => {
    res.setHeader('Set-Cookie', `${cookieName}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
    res.json({ authenticated: false });
  });
  if (adminPassword) app.use((req, res, next) => {
    if (!req.path.startsWith('/api/') || req.path === '/api/health' || req.path === '/api/webhook') return next();
    if (validSession(parseCookies(req.headers.cookie)[cookieName])) return next();
    res.status(401).json({ error: 'Authentication required.' });
  });
  const shutdown = () => { void flushBotSnapshot().finally(() => process.exit(0)); };
  process.once('SIGTERM', shutdown);
  process.once('SIGINT', shutdown);
  // ── HEALTH & STATE API ──
  app.get('/api/health', (_req: Request, res: Response) => {
    const runtime = getRuntimeStatus();
    res.json({
      ok: true,
      bot: botState.config.botName,
      community: botState.config.bannerTitle,
      baileysStatus: getBaileysStatus().status,
      runtime: {
        instanceId: runtime.instanceId,
        instanceLabel: runtime.instanceLabel,
        isActive: runtime.isActive,
        phase: runtime.phase,
      },
    });
  });

  app.get('/api/state', (_req: Request, res: Response) => {
    res.json({
      config: botState.config,
      groupSettings: botState.groupSettings,
      commands: botState.commands,
      cards: botState.cards,
      auctions: botState.auctions,
      players: Object.values(botState.players),
      logs: botState.logs,
      stats: botState.stats,
      secrets: getWhatsAppConfigStatus(),
      baileys: getBaileysStatus(),
      runtime: getRuntimeStatus(),
    });
  });

  app.get('/api/runtime/status', (_req: Request, res: Response) => {
    res.json(getRuntimeStatus());
  });

  app.post('/api/runtime/switch', async (req: Request, res: Response) => {
    try {
      const targetInstance = String(req.body?.targetInstance || '');
      res.json(await switchRuntime(targetInstance));
    } catch (error) {
      res.status(400).json({ error: error instanceof Error ? error.message : 'Server switch failed.', ...getRuntimeStatus() });
    }
  });

  app.put('/api/config', (req: Request, res: Response) => {
    const body = req.body as Partial<typeof botState.config>;
    if (typeof body.botName === 'string' && body.botName.trim()) {
      botState.config.botName = body.botName.trim().slice(0, 32);
    }
    if (typeof body.creatorName === 'string' && body.creatorName.trim()) {
      botState.config.creatorName = body.creatorName.trim().slice(0, 32);
    }
    if (typeof body.ownerNumber === 'string') {
      const digits = body.ownerNumber.replace(/[^\d]/g, '').slice(0, 15);
      if (digits.length >= 7) {
        botState.config.ownerNumber = digits;
      }
    }
    if (typeof body.bannerTitle === 'string' && body.bannerTitle.trim()) {
      botState.config.bannerTitle = body.bannerTitle.trim().slice(0, 40);
    }
    if (typeof body.prefix === 'string' && body.prefix.trim()) {
      botState.config.prefix = body.prefix.trim().slice(0, 3);
    }
    if (typeof body.rulesText === 'string') {
      botState.config.rulesText = body.rulesText.slice(0, 1000);
    }
    if (typeof body.supportInfo === 'string') {
      botState.config.supportInfo = body.supportInfo.slice(0, 400);
    }
    if (typeof body.communityInfo === 'string') {
      botState.config.communityInfo = body.communityInfo.slice(0, 400);
    }
    if (typeof body.addBotInfo === 'string') {
      botState.config.addBotInfo = body.addBotInfo.slice(0, 400);
    }
    if (typeof body.aiPersonaPrompt === 'string') {
      botState.config.aiPersonaPrompt = body.aiPersonaPrompt.slice(0, 1500);
    }
    if (typeof body.spoilerGuard === 'boolean') {
      botState.config.spoilerGuard = body.spoilerGuard;
    }
    if (typeof body.aiFallbackEnabled === 'boolean') {
      botState.config.aiFallbackEnabled = body.aiFallbackEnabled;
    }
    if (typeof body.dailyReward === 'number' && Number.isFinite(body.dailyReward)) {
      botState.config.dailyReward = Math.max(100, Math.min(50000, Math.round(body.dailyReward)));
    }
    if (typeof body.starterBalance === 'number' && Number.isFinite(body.starterBalance)) {
      botState.config.starterBalance = Math.max(0, Math.min(50000, Math.round(body.starterBalance)));
    }
    if (typeof body.cardSpawnCooldownSec === 'number' && Number.isFinite(body.cardSpawnCooldownSec)) {
      botState.config.cardSpawnCooldownSec = Math.max(5, Math.min(600, Math.round(body.cardSpawnCooldownSec)));
    }
    if (typeof body.wildSpawnCooldownMinutes === 'number' && Number.isFinite(body.wildSpawnCooldownMinutes)) {
      botState.config.wildSpawnCooldownMinutes = Math.max(5, Math.min(1440, Math.round(body.wildSpawnCooldownMinutes)));
      const cardBattle = (botState.cardBattle ??= {});
      cardBattle.settings ??= {};
      cardBattle.settings.spawnCooldownMs = botState.config.wildSpawnCooldownMinutes * 60_000;
    }
    if (typeof body.wildSpawnChancePercent === 'number' && Number.isFinite(body.wildSpawnChancePercent)) {
      botState.config.wildSpawnChancePercent = Math.max(1, Math.min(100, Math.round(body.wildSpawnChancePercent)));
      const cardBattle = (botState.cardBattle ??= {});
      cardBattle.settings ??= {};
      cardBattle.settings.spawnChance = botState.config.wildSpawnChancePercent / 100;
    }
    persistState();
    res.json({ config: botState.config });
  });

  app.put('/api/group', (req: Request, res: Response) => {
    const body = req.body as Partial<typeof botState.groupSettings>;
    if (typeof body.groupName === 'string' && body.groupName.trim()) {
      botState.groupSettings.groupName = body.groupName.trim().slice(0, 60);
    }
    if (typeof body.isOpen === 'boolean') botState.groupSettings.isOpen = body.isOpen;
    if (typeof body.antilink === 'boolean') botState.groupSettings.antilink = body.antilink;
    if (typeof body.antism === 'boolean') botState.groupSettings.antism = body.antism;
    if (typeof body.antigs === 'boolean') botState.groupSettings.antigs = body.antigs;
    if (typeof body.welcomeEnabled === 'boolean') botState.groupSettings.welcomeEnabled = body.welcomeEnabled;
    if (typeof body.welcomeMessage === 'string') botState.groupSettings.welcomeMessage = body.welcomeMessage.slice(0, 400);
    if (typeof body.leaveEnabled === 'boolean') botState.groupSettings.leaveEnabled = body.leaveEnabled;
    if (typeof body.leaveMessage === 'string') botState.groupSettings.leaveMessage = body.leaveMessage.slice(0, 400);
    persistState();
    res.json({ groupSettings: botState.groupSettings });
  });

  app.patch('/api/commands/:name', (req: Request, res: Response) => {
    const cmdName = String(req.params.name || '').toLowerCase();
    const cmd = botState.commands.find((c) => c.name.toLowerCase() === cmdName);
    if (!cmd) {
      res.status(404).json({ error: 'Command not found.' });
      return;
    }
    const body = req.body as { enabled?: boolean; role?: CommandRole; customReply?: string };
    if (typeof body.enabled === 'boolean') cmd.enabled = body.enabled;
    if (body.role === 'everyone' || body.role === 'moderator' || body.role === 'admin' || body.role === 'owner') cmd.role = body.role;
    if (typeof body.customReply === 'string') cmd.customReply = body.customReply.slice(0, 1000);
    persistState();
    res.json({ command: cmd });
  });

  app.post('/api/commands', (req: Request, res: Response) => {
    const body = req.body as Partial<BotCommandDef>;
    const cleanName = String(body.name || '')
      .trim()
      .toLowerCase()
      .replace(/^\.+/, '')
      .replace(/[^a-z0-9_-]/g, '');
    if (!cleanName) {
      res.status(400).json({ error: 'Valid command name is required.' });
      return;
    }
    if (botState.commands.some((c) => c.name.toLowerCase() === cleanName)) {
      res.status(409).json({ error: `Command .${cleanName} already exists.` });
      return;
    }
    const newCmd: BotCommandDef = {
      name: cleanName,
      category: body.category || 'General',
      description: (body.description || 'Custom The new world command').slice(0, 160),
      usage: `${botState.config.prefix}${cleanName}`,
      role: body.role === 'moderator' || body.role === 'admin' || body.role === 'owner' ? body.role : 'everyone',
      enabled: true,
      isCustom: true,
      customReply: (body.customReply || 'Custom response from *{bot}* for *{user}*!').slice(0, 1000),
    };
    botState.commands.unshift(newCmd);
    persistState();
    res.status(201).json({ command: newCmd });
  });

  app.delete('/api/commands/:name', (req: Request, res: Response) => {
    const cmdName = String(req.params.name || '').toLowerCase();
    const target = botState.commands.find((c) => c.name.toLowerCase() === cmdName);
    if (!target || !target.isCustom) {
      res.status(400).json({ error: 'Only custom commands can be deleted.' });
      return;
    }
    botState.commands = botState.commands.filter((c) => c.name.toLowerCase() !== cmdName);
    persistState();
    res.json({ deleted: cmdName });
  });

  app.post('/api/cards', (req: Request, res: Response) => {
    const body = req.body as Partial<AnimeCard>;
    const name = String(body.name || '').trim().slice(0, 48);
    const series = String(body.series || '').trim().slice(0, 64);
    if (!name || !series) {
      res.status(400).json({ error: 'Card name and anime series are required.' });
      return;
    }
    const tier = body.tier === 'S+' || body.tier === 'S' || body.tier === 'A' || body.tier === 'B' || body.tier === 'C' ? body.tier : 'A';
    const card: AnimeCard = {
      id: `C-${Math.floor(200 + Math.random() * 799)}`,
      name,
      series,
      tier,
      atk: Math.min(99, Math.max(30, Number(body.atk) || 85)),
      def: Math.min(99, Math.max(30, Number(body.def) || 80)),
      stardustValue: Math.max(100, Number(body.stardustValue) || 450),
      price: Math.max(500, Number(body.price) || 3200),
    };
    botState.cards.unshift(card);
    persistState();
    res.status(201).json({ card });
  });

  app.post('/api/card-battle/variants', (req: Request, res: Response) => {
    try {
      const catalogId = String(req.body?.catalogId || '').trim();
      const spriteDataUrl = String(req.body?.spriteDataUrl || '');
      const type = ['Strength','Agility','Arcane','Vitality'].includes(req.body?.type) ? req.body.type : 'Strength';
      const collectible = battleRegistry.getCollectible(`catalog:${catalogId}`);
      const match = /^data:image\/png;base64,([A-Za-z0-9+/=]+)$/.exec(spriteDataUrl);
      if (!match) throw new Error('Upload a transparent PNG sprite.');
      const sprite = Buffer.from(match[1], 'base64');
      if (sprite.length < 100 || sprite.length > 5_000_000 || sprite.readUInt32BE(0) !== 0x89504e47) throw new Error('Sprite must be a PNG smaller than 5 MB.');
      const id = `variant-${catalogId}`;
      const spriteName = `${id}.png`;
      const spritePath = path.join(process.cwd(), 'server/cardBattle/sprites', spriteName);
      fs.writeFileSync(spritePath, sprite);
      const rarityRank = ['C','UC','R','SR','SSR','UR'].indexOf(collectible.catalogRarity);
      const card = { id, name:collectible.name, series:collectible.series, version:catalogId, type, rarity:collectible.rarity,
        sprite:`sprites/${spriteName}`, sourceCardId:catalogId, reviewRequired:false,
        baseStats:{HP:95+rarityRank*10,ATK:20+rarityRank*3,DEF:16+rarityRank*2,SPD:18+rarityRank*2,ARC:18+rarityRank*3,CRT:12+rarityRank}, mergeTarget:null };
      const kind=type==='Arcane'?'arcane':'physical',color='#69b8ff';
      const mv=(n:number,name:string,category:string,level:number,extra:Record<string,unknown>,style:string,intensity=1)=>({id:`${id}:${n}`,name,category,level,...extra,visual:{style,color:category==='healing'?'#70f4b1':color,intensity,variant:n}});
      const moves=[mv(1,'Quick Strike','attack',1,{power:.9,cooldown:0,kind},'slash'),mv(2,'Focused Blow','attack',1,{power:1.2,cooldown:1,kind},'dash'),mv(3,'Signature Assault','attack',1,{power:1.5,cooldown:2,kind},'burst'),mv(4,'Rising Force','attack',12,{power:1.65,cooldown:2,kind},'wave',2),mv(5,'Finishing Strike','attack',30,{power:1.85,cooldown:3,kind},'slash',2),mv(6,'Limit Break','ultimate',20,{power:2.6,cooldown:5,kind},'beam',3),mv(7,'Recover','healing',1,{heal:.18,cooldown:3},'heal'),mv(8,'Second Wind','healing',40,{heal:.3,cooldown:4},'heal',2),mv(9,'Mastery Strike','attack',80,{power:2.1,cooldown:4,kind},'barrage',3)];
      const charactersPath=path.join(process.cwd(),'server/cardBattle/characters.json'),mapPath=path.join(process.cwd(),'server/cardBattle/card-artwork-map.json'),movesPath=path.join(process.cwd(),'server/cardBattle/moves.json');
      const characters=JSON.parse(fs.readFileSync(charactersPath,'utf8')),artwork=JSON.parse(fs.readFileSync(mapPath,'utf8')),moveCatalog=JSON.parse(fs.readFileSync(movesPath,'utf8'));
      const index=characters.findIndex((entry:any)=>entry.id===id);if(index>=0)characters[index]=card;else characters.push(card);artwork[id]=catalogId;moveCatalog[id]=moves;
      fs.writeFileSync(charactersPath,JSON.stringify(characters,null,2)+'\n');fs.writeFileSync(mapPath,JSON.stringify(artwork,null,2)+'\n');fs.writeFileSync(movesPath,JSON.stringify(moveCatalog,null,2)+'\n');
      battleRegistry.register(card,catalogId);battleMoves.register(id,moves);
      res.status(index>=0?200:201).json({card,battleReady:true});
    } catch (error) { res.status(400).json({error:error instanceof Error?error.message:'Unable to add battle card.'}); }
  });

  // ── SIMULATOR ENDPOINT ──
  app.post('/api/simulate', async (req: Request, res: Response) => {
    const body = req.body as {
      text?: string;
      senderRole?: CommandRole;
      chatMode?: 'group' | 'dm';
      quotedText?: string;
      quotedImageUrl?: string;
    };
    const text = String(body.text || '').trim();
    if (!text) {
      res.status(400).json({ error: 'Message text is required.' });
      return;
    }
    const role: CommandRole = body.senderRole === 'owner' || body.senderRole === 'admin' || body.senderRole === 'moderator' ? body.senderRole : 'everyone';
    const senderMap: Record<CommandRole, { id: string; name: string }> = {
      owner: { id: 'owner-kuro', name: 'kuro' },
      admin: { id: 'admin-rem', name: 'Rem' },
      moderator: { id: 'moderator-hange', name: 'Hange' },
      everyone: { id: 'member-sora', name: 'Sora' },
    };
    const sender = senderMap[role];
    const chatMode = 'group' as const;
    const quotedText = typeof body.quotedText === 'string' && body.quotedText.trim()
      ? body.quotedText.trim().slice(0, 1000)
      : undefined;
    const quotedImageUrl = typeof body.quotedImageUrl === 'string' && body.quotedImageUrl.trim()
      ? body.quotedImageUrl.trim().slice(0, 500)
      : undefined;

    const reply = await handleIncomingMessage({
      senderId: sender.id,
      senderName: sender.name,
      senderRole: role,
      chatMode,
      source: 'simulator',
      text,
      quotedText,
      quotedImageUrl,
    });

    const toPublicReply = (payload: typeof reply): Record<string, unknown> => {
      const { imageBuffer, followUp, ...rest } = payload;
      const out: Record<string, unknown> = { ...rest };
      if (!out.imageUrl && imageBuffer) {
        const raw = Buffer.from(imageBuffer);
        const mime = raw[0] === 0xff && raw[1] === 0xd8 ? 'image/jpeg' : 'image/png';
        out.imageUrl = `data:${mime};base64,${raw.toString('base64')}`;
      }
      if (followUp) {
        out.followUp = toPublicReply(followUp);
      }
      return out;
    };
    res.json({
      reply: toPublicReply(reply),
      players: Object.values(botState.players),
      auctions: botState.auctions,
      groupSettings: botState.groupSettings,
      logs: botState.logs.slice(0, 40),
      stats: botState.stats,
    });
  });

  app.get('/api/profile-card/:playerId', async (req: Request, res: Response) => {
    const playerId = decodeURIComponent(String(req.params.playerId || ''));
    const player = botState.players[playerId];
    if (!player) {
      res.status(404).send('Player profile not found.');
      return;
    }
    const buf = await renderProfileCardBuffer(player).catch(() => null);
    if (!buf) {
      res.status(500).send('Unable to render profile card.');
      return;
    }
    res.setHeader('Content-Type', 'image/jpeg');
    res.setHeader('Cache-Control', 'no-store');
    res.send(buf);
  });

  // ── META WHATSAPP CLOUD API WEBHOOK ──
  app.get('/api/webhook', (req: Request, res: Response) => {
    const mode = String(req.query['hub.mode'] || '');
    const token = String(req.query['hub.verify_token'] || '');
    const challenge = String(req.query['hub.challenge'] || '');
    const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();

    if (mode !== 'subscribe' || !challenge) {
      res.status(400).send('Invalid webhook verification query.');
      return;
    }
    if (!expectedToken) {
      res.status(503).send('WHATSAPP_VERIFY_TOKEN is not configured in server secrets.');
      return;
    }
    if (!safeEqual(token, expectedToken)) {
      res.status(403).send('Forbidden: verify token mismatch.');
      return;
    }
    res.status(200).send(challenge);
  });

  app.post('/api/webhook', async (req: RawBodyRequest, res: Response) => {
    const appSecret = process.env.WHATSAPP_APP_SECRET?.trim();
    if (appSecret) {
      const signature = String(req.headers['x-hub-signature-256'] || '');
      const raw = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
      const expected = `sha256=${crypto.createHmac('sha256', appSecret).update(raw).digest('hex')}`;
      if (!signature || !safeEqual(signature, expected)) {
        res.status(401).json({ error: 'Invalid X-Hub-Signature-256 signature.' });
        return;
      }
    }

    const result = await processMetaWebhookBody(req.body);
    res.status(200).json({ ok: true, ...result });
  });

  app.post('/api/webhook/test-payload', async (req: Request, res: Response) => {
    const sampleText = String((req.body as { text?: string })?.text || `${botState.config.prefix}anime Frieren`);
    const samplePayload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: 'TEST_WABA_ID',
          changes: [
            {
              field: 'messages',
              value: {
                messaging_product: 'whatsapp',
                contacts: [{ profile: { name: 'WebhookTester' }, wa_id: '15550199999' }],
                messages: [
                  {
                    from: '15550199999',
                    id: `wamid.${Date.now()}`,
                    timestamp: String(Math.floor(Date.now() / 1000)),
                    text: { body: sampleText },
                    type: 'text',
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const result = await processMetaWebhookBody(samplePayload);
    res.json({ payloadSent: samplePayload, result, logs: botState.logs.slice(0, 40) });
  });

  app.post('/api/whatsapp/send-test', async (req: Request, res: Response) => {
    const body = req.body as { to?: string; message?: string };
    const to = String(body.to || '').replace(/[^\d]/g, '');
    const message = String(body.message || '').trim();
    if (!to || to.length < 7 || to.length > 15 || !message) {
      res.status(400).json({ error: 'Provide a valid E.164 digits phone number (7-15 digits) and message.' });
      return;
    }
    const result = await sendMetaWhatsAppReply(to, message);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json({ ok: true, to });
  });

  app.get('/api/export-code', (_req: Request, res: Response) => {
    res.json({
      filename: 'pieck-baileys-bot.js',
      code: generateBaileysBotCode(),
    });
  });

  app.get('/api/download-zip', async (_req: Request, res: Response) => {
    const assetZip = path.join(ASSET_DIR, 'the-new-world-pieck-bot.zip');
    if (fs.existsSync(assetZip)) {
      res.download(assetZip, 'the-new-world-pieck-bot.zip');
      return;
    }
    try {
      const root = process.cwd();
      const tmpZip = path.join(os.tmpdir(), 'the-new-world-pieck-bot.zip');
      const excludeDirs = new Set(['node_modules', 'dist', 'build', '.git', 'bin', 'coverage', '.aistudio', 'baileys_auth_info', 'auth_info_baileys', 'play-cache']);
      const excludeFiles = new Set(['preview.png', '.DS_Store', 'bun.lock']);
      const zip = new JSZip();
      const walk = (dir: string, rel = '') => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const relPath = rel ? `${rel}/${entry.name}` : entry.name;
          const fullPath = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (!excludeDirs.has(entry.name)) walk(fullPath, relPath);
          } else if (entry.isFile()) {
            if (excludeFiles.has(entry.name) || entry.name.endsWith('.zip') || entry.name.endsWith('.log')) continue;
            if (entry.name.startsWith('.env') && entry.name !== '.env.example') continue;
            zip.file(relPath, fs.readFileSync(fullPath));
          }
        }
      };
      walk(root);
      const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE', compressionOptions: { level: 6 } });
      fs.writeFileSync(tmpZip, buf);
      res.download(tmpZip, 'the-new-world-pieck-bot.zip');
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to build project archive.' });
    }
  });

  app.get('/api/cards/download-zip', async (req: Request, res: Response) => {
    try {
      const cardId = typeof req.query.cardId === 'string' ? req.query.cardId.trim() : '';
      const series = typeof req.query.series === 'string' ? req.query.series.trim() : '';
      const tier = typeof req.query.tier === 'string' ? req.query.tier.trim() : '';

      if (!cardId && !series) {
        res.status(400).json({ error: 'Provide either cardId or series query parameter.' });
        return;
      }

      const cardBattleDir = path.resolve(process.cwd(), 'server/cardBattle');
      const catalog = JSON.parse(
        fs.readFileSync(path.join(cardBattleDir, 'mazoku-cards.json'), 'utf8')
      ) as Array<{
        card_id: string;
        character_name: string;
        series: string;
        rarity: string;
        image_url: string;
        card_url: string;
      }>;
      const artworkMap = JSON.parse(
        fs.readFileSync(path.join(cardBattleDir, 'card-artwork-map.json'), 'utf8')
      ) as Record<string, string>;

      const spritesByCardId = new Map<string, string[]>();
      for (const [battleId, mappedCardId] of Object.entries(artworkMap)) {
        const list = spritesByCardId.get(mappedCardId) ?? [];
        list.push(battleId);
        spritesByCardId.set(mappedCardId, list);
      }

      let selected = catalog;
      if (cardId) {
        selected = catalog.filter((c) => c.card_id === cardId);
      } else {
        const targetSeries = series.toLowerCase();
        selected = catalog.filter(
          (c) =>
            c.series.toLowerCase() === targetSeries &&
            (!tier || tier.toLowerCase() === 'all' || c.rarity.toUpperCase() === tier.toUpperCase())
        );
      }

      if (selected.length === 0) {
        res.status(404).json({ error: cardId ? 'Card not found.' : 'No cards found for that series.' });
        return;
      }

      const slug = (value: string) =>
        value
          .replace(/[^a-zA-Z0-9._-]+/g, '_')
          .replace(/^_+|_+$/g, '') || 'card';

      const isSingle = Boolean(cardId);
      const baseFolder = isSingle ? '' : `${slug(selected[0].series)}/`;
      const zip = new JSZip();
      const targetFolder = baseFolder ? zip.folder(baseFolder.slice(0, -1))! : zip;

      const batchSize = 5;
      for (let i = 0; i < selected.length; i += batchSize) {
        const batch = selected.slice(i, i + batchSize);
        await Promise.all(
          batch.map(async (card, offset) => {
            const idx = i + offset + 1;
            let imageBuf = await loadCardArtwork({ imageUrl: card.image_url, pageUrl: card.card_url });
            let ext = 'jpg';
            if (!imageBuf) {
              try {
                const rawRes = await fetch(card.image_url, { signal: AbortSignal.timeout(5_000) });
                if (rawRes.ok) {
                  imageBuf = Buffer.from(await rawRes.arrayBuffer());
                  ext = 'avif';
                }
              } catch {
                // Skip unavailable remote image without failing the entire archive
              }
            }

            if (imageBuf) {
              const filename = isSingle
                ? `${slug(card.character_name)}_${slug(card.rarity)}.${ext}`
                : `${String(idx).padStart(2, '0')}_${slug(card.character_name)}_${slug(card.rarity)}_${card.card_id.slice(0, 6)}.${ext}`;
              targetFolder.file(filename, imageBuf);
            }

            const battleIds = spritesByCardId.get(card.card_id) ?? [];
            for (const battleId of battleIds) {
              const spriteFile = path.join(cardBattleDir, 'sprites', `${battleId}.png`);
              if (fs.existsSync(spriteFile)) {
                targetFolder.file(`sprites/${battleId}.png`, fs.readFileSync(spriteFile));
              }
            }
          })
        );
      }

      targetFolder.file(
        isSingle ? 'card.json' : 'cards.json',
        JSON.stringify(isSingle ? selected[0] : selected, null, 2)
      );

      const zipBuf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
      const zipFilename = isSingle
        ? `${slug(selected[0].character_name)}_${slug(selected[0].rarity)}.zip`
        : `${slug(selected[0].series)}${tier && tier.toLowerCase() !== 'all' ? `_${slug(tier.toUpperCase())}` : ''}.zip`;

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${zipFilename}"`);
      res.setHeader('Cache-Control', 'no-store');
      res.send(zipBuf);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to build card zip archive.' });
    }
  });

  // ── BAILEYS WHATSAPP MULTI-DEVICE (PAIRING CODE & GROUPS) ──
  app.get('/api/baileys/status', (_req: Request, res: Response) => {
    res.json(getBaileysStatus());
  });

  app.post('/api/baileys/pair', async (req: Request, res: Response) => {
    try {
      if (!getRuntimeStatus().isActive) {
        res.status(409).json({ error: 'This server is on standby. Make it active before pairing WhatsApp.', ...getBaileysStatus() });
        return;
      }
      const body = req.body as { phoneNumber?: string; customCode?: string };
      const snapshot = await requestPairingForNumber(String(body.phoneNumber || ''), body.customCode);
      res.json(snapshot);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to request pairing code.';
      res.status(400).json({ error: message, ...getBaileysStatus() });
    }
  });

  app.post('/api/baileys/disconnect', async (_req: Request, res: Response) => {
    if (!getRuntimeStatus().isActive) {
      res.status(409).json({ error: 'This server is on standby. Switch to the active server before disconnecting WhatsApp.', ...getBaileysStatus() });
      return;
    }
    const snapshot = await disconnectBaileysSession();
    res.json(snapshot);
  });

  app.post('/api/baileys/groups/refresh', async (_req: Request, res: Response) => {
    const groups = await refreshBaileysGroups();
    res.json({ ...getBaileysStatus(), groups });
  });

  // ── BOT ARTWORK & LINK-PREVIEW PAGE ──
  app.use('/assets', (req, res, next) => {
    if (req.path.toLowerCase().endsWith('.zip')) {
      res.status(404).end();
      return;
    }
    next();
  }, express.static(ASSET_DIR, { maxAge: '1d', etag: true }));
  app.get('/pieck', (req: Request, res: Response) => {
    const appUrl = process.env.APP_URL?.trim().replace(/\/+$/, '');
    const base = appUrl && /^https?:\/\//i.test(appUrl) ? appUrl : `${req.protocol}://${req.get('host')}`;
    const escapeHtml = (val: string) =>
      val.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    const rawCmd = typeof req.query.cmd === 'string' ? req.query.cmd.trim().toLowerCase() : '';
    const cmdDef = rawCmd
      ? botState.commands.find(
          (c) => c.name.toLowerCase() === rawCmd || (c.aliases && c.aliases.some((a) => a.toLowerCase() === rawCmd))
        )
      : undefined;
    const prefix = botState.config.prefix || '.';
    const thumbKey = cmdDef ? resolveThumbKey(cmdDef.name, cmdDef.category) : 'pieck';
    const imagePath = cmdDef ? getThumbImageUrl(thumbKey) : '/assets/pieck.jpg';
    const pageTitle = cmdDef
      ? `${prefix}${cmdDef.name} · ${cmdDef.category} | ${botState.config.botName}`
      : `${botState.config.bannerTitle} · ${botState.config.botName}`;
    const ogTitle = cmdDef ? `${prefix}${cmdDef.name} — ${cmdDef.category}` : botState.config.bannerTitle;
    const ogDescription = cmdDef
      ? `${cmdDef.description} (Usage: ${cmdDef.usage})`
      : `${botState.config.botName} — anime companion bot`;
    const usageLine = cmdDef ? `<p class="usage"><code>${escapeHtml(cmdDef.usage)}</code></p>` : '';
    const categoryBadge = cmdDef ? `<span class="badge">${escapeHtml(cmdDef.category)}</span>` : '';
    res.type('html').send(`<!doctype html><html><head><meta charset="utf-8">
<title>${escapeHtml(pageTitle)}</title>
<meta name="description" content="${escapeHtml(ogDescription)}">
<meta property="og:title" content="${escapeHtml(ogTitle)}">
<meta property="og:description" content="${escapeHtml(ogDescription)}">
<meta property="og:image" content="${escapeHtml(base + imagePath)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0f172a;color:#f1f5f9;font-family:system-ui,-apple-system,sans-serif;padding:24px}main{max-width:420px;width:100%;background:#1e293b;border:1px solid #334155;border-radius:18px;padding:28px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.4)}img{width:196px;height:196px;object-fit:cover;border-radius:16px;border:2px solid rgba(16,185,129,.45)}.badge{display:inline-block;margin-top:14px;padding:4px 10px;border-radius:999px;background:rgba(16,185,129,.16);color:#6ee7b7;font-size:12px;font-weight:600}h1{margin:10px 0 8px;font-size:22px}p{margin:0 0 12px;color:#cbd5e1;font-size:14px;line-height:1.5}.usage code{display:inline-block;background:#0f172a;color:#a7f3d0;padding:6px 12px;border-radius:8px;font-size:13px;border:1px solid #334155}.foot{margin-top:14px;font-size:12px;color:#94a3b8}</style>
</head><body><main><img src="${escapeHtml(imagePath)}" alt="${escapeHtml(ogTitle)}"><div>${categoryBadge}</div><h1>${escapeHtml(ogTitle)}</h1><p>${escapeHtml(ogDescription)}</p>${usageLine}<div class="foot">${escapeHtml(botState.config.bannerTitle)} · ${escapeHtml(botState.config.botName)}</div></main></body></html>`);
  });

  // ── VITE / STATIC SERVING ──
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use('/assets', express.static(path.join(distDir, 'assets'), { maxAge: '7d', immutable: true }));
    app.use(express.static(distDir, { maxAge: '1h', etag: true }));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`The new world Studio (Pieck Bot) running on http://0.0.0.0:${port}`);
    startRuntimeControl().catch(err => console.error('Runtime control failed', err));
    warmUpYtDlp(); // install/check yt-dlp at boot so the first .play isn't slow
  });
}

startServer().catch(err => { console.error('Startup failed', err); process.exit(1); });

