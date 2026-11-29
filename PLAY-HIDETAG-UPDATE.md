# Playback and hidden announcement patch
Apply over Community Completion and the vertical menu correction. Only changed files are included; no menu layout file is replaced.

Render: add VIDKRAKEN_API_KEY in Environment (never commit the key). No additional npm dependency is needed. `.play <song name or YouTube URL>` searches, sends the actual video thumbnail and caption, then starts a Vid Kraken AAC download. The file cap is 10,000,000 bytes, checked against reported and received bytes and before WhatsApp upload. One active request per user; three distinct provider jobs concurrently; duplicate URLs share a job. Local cache lasts up to 24 hours, with a 100 MB target size. Local cache can disappear on Render restart. Provider charges and Render outbound uploads still apply. Restricted provider failures do not fall back to another download service. Use only authorized content.

`.hidetag <message>` requires moderator or higher, fresh group metadata, and bot admin permissions to delete another user's command. The original command is deleted first, then a standalone announcement is sent without quoting it and with hidden member mention metadata. If deletion fails, no announcement is sent. Group notification behavior depends on WhatsApp clients and settings.

Tests (Node 22): `node --experimental-strip-types server/test-vidkraken.mjs`, `node --experimental-strip-types server/test-hidden-announcement.mjs`, `node --experimental-strip-types server/test-group-games.mjs`. Live provider/WhatsApp and production build not verified.
