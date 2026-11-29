# Pieck: three-provider music and bandwidth update

Apply this patch over the latest Pieck project. It includes the previous Apify play/hidetag/menu patch, plus new files. Back up the project and Supabase database first. Do not replace or commit data, sessions, or `.env` secrets.

## Required Render environment

- `RAPIDAPI_KEY`: key for a RapidAPI application that can access BOTH subscribed APIs. Check the application dropdown in each API playground; the key used by Pieck must have access to both.
- `APIFY_API_TOKEN`: your existing Apify token.
- Existing `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PASSWORD` remain unchanged.

Hosts are built into the adapters. Vid Kraken and yt-dlp are not part of `.play`; yt-dlp is retained for other existing download commands. Remove `VIDKRAKEN_API_KEY` if unused. Do not add a payment method or enable overages just for testing. Check RapidAPI's Downloads and requests quotas and any gateway fees/overages, especially Opachi's separate Downloads quota. The bot cannot guarantee zero billing or read the exact Render workspace meter.

## Music

`.play` checks a 12-hour WhatsApp media-reference cache, then a 24-hour local audio cache, then FlashData, Opachi v2 and Apify LurkAPI in that order. All use M4A/AAC, with 128 kbps requested where supported. The thumbnail is sent first; up to three different downloads can run concurrently. One active request per user, 30-second cooldown, no daily per-user limit. Ten-minute duration and 10,000,000-byte limit. Provider failures cause temporary cooldowns. Explicit source restrictions and oversized audio stop the request rather than trying to bypass restrictions. Download processing has a shared approximate 105-second deadline, plus search and WhatsApp delivery. Quotas may be consumed by a submitted job even if another provider ultimately succeeds. No AI tokens used by `.play`.

`.bandwidth` and `.playstats` are moderator/admin/owner commands. Stats include estimated outgoing traffic, observed RapidAPI rate-limit headers, session provider successes/failures, and conservative Apify reservations. Apify reserves $0.05 per run up to 90 runs per UTC month (not actual account billing and not a guarantee of total charges). New media is restricted at internal budgets: 2 GB audio, 1 GB images, 1 GB video/GIF, and 4.5 GB overall estimated usage; new audio pauses when estimated overall usage reaches 3.5 GB. Images are compressed; cached audio/GIF references may still be sent if valid. Database writes, protocol overhead, other services, and traffic outside the bot mean the estimate is not a substitute for Render billing. Existing usage at installation can be added via `RENDER_BANDWIDTH_BASELINE_MONTH=YYYY-MM` and `RENDER_BANDWIDTH_BASELINE_MB` (decimal MB). These apply only to that UTC month. Keep only one bot instance active; the workspace-wide budget estimate is not a distributed billing meter. Audio files on Render's ephemeral disk do not survive a fresh deployment, but media references and periodic ledger checkpoints are stored in the existing Supabase storage table if configured. WhatsApp may expire a media reference earlier; client playback is not guaranteed even if the relay succeeds.

## Optional changed-record persistence

The update works without SQL changes: state snapshots are coalesced over 3 seconds, duplicate snapshots skipped, and existing local persistence retained. To additionally reduce changed-record traffic, back up the database, run `supabase-bandwidth-delta.sql` in Supabase SQL Editor, then set `PIECK_DELTA_STORAGE=on` in Render. The RPC updates only changed paths of the JSON state row; it does not create a new schema for game records. Larger updates, missing RPC or a revision conflict use the existing full-snapshot path; a conflict logs a warning. Keep one active writer. This SQL has not been exercised against your real Supabase database; leave the option off until you have a backup and can test it.

## Deploy

Extract the ZIP over the root of your existing project. Review changes, run the targeted mock tests below (Node 22.16+), commit and push. No new dependencies are required by the patch.

```
node --experimental-strip-types server/test-apify-audio.mjs
node --experimental-strip-types server/test-three-audio.mjs
node --experimental-strip-types server/test-bandwidth.mjs
git add .
git commit -m "Add three-provider music and bandwidth protection"
git push origin main
```

After Render deploys, test `.play` with a source you have permission to download, then `.playstats`, `.bandwidth`. Repeat the same song to test cache reuse. If FlashData or Opachi reports 401/403, verify the key's application subscription and the provider response. Actual network response shapes, quotas, download speed, native WhatsApp reference delivery, dependency integration and Supabase RPC require live verification; mocks cannot prove them. The patch does not change user daily limits or force paid subscriptions.
