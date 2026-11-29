# Apify music update
Set APIFY_API_TOKEN in Render Environment. Do not commit the real token. Vid Kraken and local yt-dlp are no longer used by .play. Other downloader commands are unchanged. Delete obsolete server/vidKraken.ts and server/test-vidkraken.mjs if previously installed; remove VIDKRAKEN_API_KEY from Render.

The LurkAPI actor receives one canonical video URL, M4A at 128k, no embedded artwork, with a 120-second run timeout and $0.05 maxTotalChargeUsd per-run event charge setting. This is not an account-wide spending cap; set account limits in Apify and monitor actual charges. No automatic paid retries or secondary provider. Only download content you are authorized to download.

The original thumbnail-first delivery, one active request per user, three concurrent jobs, local 24-hour/100 MB cache, strict 10,000,000-byte transfer limit, hidetag deletion and vertical single-message menu are preserved. Default .play duration limit is now 10 minutes (or lower PLAY_MAX_SECONDS). Local cache may disappear on Render restart. No Supabase audio cache or monthly spending tracker in this patch.

Tests: node --experimental-strip-types server/test-apify-audio.mjs; node --experimental-strip-types server/test-group-games.mjs; node --experimental-strip-types server/test-hidden-announcement.mjs. Live Apify/WhatsApp not tested; full production build not run.
