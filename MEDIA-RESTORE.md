# Media restore

This patch is based on the three-provider speed update. Media bandwidth tracking is now monitoring-only by default, with no internal audio/image/GIF blocking or usage-based extra compression. Normal image compression, caching, provider-specific quotas, audio size limits, and speed optimizations remain. COMMAND_IMAGES defaults to enabled; LINK_THUMBNAILS=off or COMMAND_IMAGES=off still explicitly disables generic command thumbnails. Commands with mentions may use image captions with mentions.

On Render set PIECK_BANDWIDTH_GUARD=off, COMMAND_IMAGES=on, LINK_THUMBNAILS=on if any of these variables exist with conflicting values. No database migration is needed. No counters are reset. Render's actual bandwidth allowance and API providers' limits still apply. Optional PIECK_BANDWIDTH_GUARD=on re-enables prior estimated thresholds.

Testing: local bandwidth/media-reference regression test and modified TypeScript syntax check. Live WhatsApp delivery and provider calls are not tested.
