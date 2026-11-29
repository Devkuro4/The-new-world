# Command responsiveness update
Apply over the existing project. Includes the previous three-provider and bandwidth patch.
- Concurrent WhatsApp auth writes are coalesced; callers still wait for durable cloud storage.
- Group metadata refresh starts in background during the last 20 seconds of the original 60-second cache lifetime. Group update events invalidate cached and pending lookups; reconnect clears them.
- Local state snapshots are coalesced for 1.5 seconds instead of 250 ms. This increases the abrupt-crash local save window; explicit graceful shutdown flush remains unchanged. Cloud batching remains unchanged.
- Card artwork cache: up to 64 entries / 8 MiB, six hours, shared concurrent fetches.
- Optional diagnostics: set PIECK_LATENCY_LOG=on in Render, then inspect [Latency] entries for metadata, engine, delivery, and total milliseconds. These omit message content and user identifiers. Early returns may have zero values for stages not reached; delivery for music includes its download time.
- For fastest plain command responses, leave COMMAND_IMAGES off (default); explicit menu and card images still work.
Tests: coalescing concurrency and errors, TypeScript syntax. Live WhatsApp/Render latency has not been measured. Cloud network latency still affects durable auth writes.
