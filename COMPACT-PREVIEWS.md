# Pieck compact economy previews

Extract this cumulative patch over the existing bot repository. It includes the previous three-provider speed and media restore patches.

- Keep `COMMAND_IMAGES=on` and `PIECK_BANDWIDTH_GUARD=off` for normal media delivery and monitoring only.
- `LINK_THUMBNAILS=on` (default) tries a compact embedded JPEG preview for bal/balance, daily, bank, work, orbs and ebal only, when the reply has no explicit media.
- The existing public `/pieck` command page is used as the link target. Render normally supplies `RENDER_EXTERNAL_URL`; otherwise set `APP_URL` to the real public HTTPS service URL. Without a valid HTTPS base or a small thumbnail, the original image is sent.
- If the preview send fails, the original image is sent. WhatsApp does not report whether a recipient's client actually displays the preview. If previews are hidden or inconsistent, set `LINK_THUMBNAILS=off` and redeploy; native command images remain enabled.
- Profiles, menu, decks, card artwork, battles, towers, music and GIFs retain their existing native media paths. The old optional PLAY_THUMB card path has been removed so explicit images remain images. Existing media compression and provider configuration are retained.

Validation: `node --experimental-strip-types server/test-compact-preview.mjs` and `node --experimental-strip-types server/test-bandwidth.mjs` passed. Live WhatsApp rendering has not been tested.

## Safe preview relay update
The compact preview is now constructed directly as an extended-text protobuf with an embedded cached JPEG and relayed through Baileys. This avoids automatic URL metadata fetching on that path. Quoted messages and mentions are retained. A rejected preview triggers native-image fallback and a five-minute cooldown for ordinary preview attempts; if the image send also fails, the normal text path is used. The owner-only `.testpreview` command attempts a preview even when `LINK_THUMBNAILS=off` (run in a group). It explicitly labels image/text fallback. A real public HTTPS service URL and cached JPEG are still required. The test cannot verify client rendering automatically, and a network stall or ambiguous relay failure can still delay delivery or cause duplicate messages. Set `LINK_THUMBNAILS=off` to restore ordinary native-image delivery if needed.

Validation: compact preview/protocol payload and fallback mocks, compact spacing, bandwidth and three-provider mocks passed; modified TypeScript syntax checked. No live WhatsApp session or full dependency build was tested.
