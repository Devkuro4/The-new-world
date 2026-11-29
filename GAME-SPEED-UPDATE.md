# Pieck — Multiplayer & response-speed update

Applied directly to the supplied The-new-world-main (21).zip source project.

## Hot Potato
- `.hotpotato start`, `.hotpotato join`, `.hotpotato begin`, `.hotpotato pass <number or mention>`, `.hotpotato status`, `.hotpotato end` / `stop`.
- `.potato` and `.hotppotato` are aliases. Host or bot owner may end a game; duplicate joins are rejected. Starts require three players.
- Each holder receives 10 seconds after the outgoing notice is sent (bounded delivery grace if WhatsApp is slow). Each successful pass resets the countdown. A hidden random 3–6 pass limit also triggers an explosion. A timeout eliminates the holder. Last surviving player wins.
- Lobby: 5 minutes. Total session cap: 15 minutes including the lobby.

## Mafia
- Choose `.mafia start bot [7–20]` or `.mafia start player`. Duplicate joins are rejected. Automatic host starts at the chosen player count. Player host uses `.mafia begin`.
- Cinematic opening, private role DMs, then separate Night announcement with the group closed. Night actions have 60 seconds. At Dawn, the group reopens for voting for 180 seconds. All votes submitted early can resolve the phase early. Tied or empty votes do not eliminate a player by verdict. Two consecutive missed voting phases eliminate an inactive player, not remove them from WhatsApp.
- The verdict and next Night are separate messages. The chat closes for each new Night. Ending, winning or timing out reopens the group, with persisted retries if an open operation fails. A human host may force-end by DM if the group is closed. Failed private role delivery cancels the game and reopens the group. Pieck must have WhatsApp admin permission. Lobby: 5 minutes. Total session cap: 60 minutes including lobby.

## Performance and tags
- Decorative command thumbnails default to off (COMMAND_IMAGES=on opts in; games remain text-only). Explicit media, profile art and reaction GIFs remain supported.
- Command processing separated from AI conversations; quick games bypass slow command queues. Batched state writes and cached group metadata reduce repeat work. Pending state is flushed at shutdown and planned failover.
- LID mentions use verified phone-JID mappings when available. If WhatsApp does not expose a mapping, the visible tag uses a short @member-XXXX label while retaining the original LID in mention metadata. Some WhatsApp clients may not render an unknown-LID fallback as a clickable tag. No phone number is guessed.

## Verification
`npm run test:games` runs focused game/mention/transport regression tests with mocked network and canvas dependencies. These tests passed in the editing environment. All TS/TSX source files passed syntax parsing. Full dependency build and live WhatsApp testing were not run here; verify on deployment.
