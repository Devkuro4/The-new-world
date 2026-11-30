# Pieck compact economy previews

Extract this cumulative patch over the existing bot repository. It includes the previous three-provider speed and media restore patches.

- Keep `COMMAND_IMAGES=on` and `PIECK_BANDWIDTH_GUARD=off` for normal media delivery and monitoring only.
- `LINK_THUMBNAILS=on` (default) tries a compact embedded JPEG preview for bal/balance, daily, bank, work, orbs and ebal only, when the reply has no explicit media.
- The existing public `/pieck` command page is used as the link target. Render normally supplies `RENDER_EXTERNAL_URL`; otherwise set `APP_URL` to the real public HTTPS service URL. Without a valid HTTPS base or a small thumbnail, the original image is sent.
- If the preview send fails, the original image is sent. WhatsApp does not report whether a recipient's client actually displays the preview. If previews are hidden or inconsistent, set `LINK_THUMBNAILS=off` and redeploy; native command images remain enabled.
- Profiles, menu, decks, card artwork, battles, towers, music and GIFs retain their existing native media paths. The old optional PLAY_THUMB card path has been removed so explicit images remain images. Existing media compression and provider configuration are retained.

Validation: `node --experimental-strip-types server/test-compact-preview.mjs` and `node --experimental-strip-types server/test-bandwidth.mjs` passed. Live WhatsApp rendering has not been tested.
