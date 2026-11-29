# Pieck community update

Extract over your project; preserve your existing .env and persistent data. No credentials are included.

## Commands
- `.jobs`, `.jobs choose 2`, `.work`, `.daily`, `.bank`, `.trade @member Shield | 2 | 100`, `.trade accept`
- `.guild create Black Lotus`, `.guild invite @member`, `.guild join Black Lotus`, `.guild apply Black Lotus`, `.guild accept @member`, `.guild contribute 1000`, `.guild war challenge Phantom`, `.guild war accept`, `.guild members`, `.guild list`
- `.missions`, `.missions claim`, `.missions weekly`, `.missions claim weekly`, `.event join`, `.event claim`
- `.marry @member`, `.marry accept`, `.friend @member`, `.friend accept`, `.rep @member`, `.gift @member 100`, `.social`, `.birthday MM-DD`, `.titles`, `.title equip 1`, `.achievements`
- Staff: `.active today`, `.active week 2`, `.active month`, `.inactive 14d`, `.activity @member`, `.groupstats`, `.warn @member`, `.resetwarn @member`, `.modlogs`, `.schedule close 15`, `.schedule open 30`, `.schedule announce 5 message`, `.schedule list`, `.schedule cancel 1`.

## Defaults and limitations
Guild creation costs 1,000 coins; wars last 24 hours after acceptance. Jobs and game wins score points. Winning guild receives 5,000 treasury coins and eligible members receive 50 XP; a draw gives no reward. Weekly missions require 10 work shifts or 3 wins. Activity counts messages observed after deployment and never assumes unseen members are inactive or automatically kicks them. Activity lists are staff-only. Gambling uses fictional coins with a 5,000 maximum wager and 10-second cooldown; existing games are retained. Pokémon commands are removed; legacy stored fields remain for compatibility. The existing shop remains, with no new cosmetics system. Moderation warnings require admin review; automatic kick is not implemented. Group schedules are one-time actions, not recurring schedules. The UI conversion covers common headings and newer panels, not every legacy command individually. Live WhatsApp, Render, Supabase and full dependency-backed type/build checks are not verified here.

## Tests
`npm run test:games` and `npm run test:community` passed using local logic and mocked dependencies. TypeScript syntax parsed successfully. Back up persistent state before deployment.

## Completion update
- `.cosmetics` / `.shop cosmetics`: permanent profile cosmetics, 3 backgrounds (8,000 coins each) and 2 frames (5,000 coins each). `.cosmetics buy <id>`, `.cosmetics equip <id>`, `.cosmetics owned`, `.cosmetics unequip background|frame`. Background temporarily overrides the existing cover without deleting it. Prices are initial defaults.
- `.warnpolicy on/off`: per-group, opt-in auto-removal after three manual warnings. Off by default. Fresh WhatsApp permissions, protected owner/admin/moderator/bot checks, and successful removal confirmation required. Failed removals retain warnings. Automatic anti-link/spam removal is not enabled by this setting.
- Shared Japanese-style menu and formatter; full command menu displayed in categories without requiring submenus. Long menus split into messages rather than truncated. Utility and Card Battle mechanics remain unchanged. Some specialized legacy outputs intentionally retain their original formatting.
- Tests: `npm run test:games`, `npm run test:community`, `npm run test:cosmetics` passed. The moderation tests use a mocked WhatsApp connection. Native profile rendering and live WhatsApp verification remain pending. Full build blocked by unavailable npm dependencies (offline installation failed; Vite unavailable).
