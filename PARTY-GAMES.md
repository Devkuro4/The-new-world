# Pieck — Multiplayer Game Room

Run `.games` to see the new games. All run locally (no Groq calls, external dictionary requests, or mandatory media uploads).

## Starting any game

- `.wordbomb start 5` creates a lobby for five players. Replace `wordbomb` with any command below.
- The creator is automatically entered. Others use `.wordbomb join`. Duplicate joins are rejected.
- Pieck auto-starts when the requested player count is reached. The creator or bot owner can use `begin` once the minimum is met. A five-minute lobby expiry starts if enough players have joined; otherwise the lobby closes.
- Use `status`, `end` (or `stop`), and `leaderboard`. Only the creator or bot owner can end a game. Permanent seats are used for targeting.
- New games have independent group sessions, with one new party game at a time in each group. A new party game cannot overlap active Mafia/Hot Potato. Existing games and card-battle assets remain unchanged.
- Winners receive 250 ordinary bot wallet coins and 40 XP each. Tied winners share the win, receiving the same reward individually. This is not Card Battle currency. Group-specific win/game records persist through the existing state store.
- Sessions have a 30-minute hard cap. Inactivity is handled per game: Word Bomb eliminates a timed-out player immediately; red light, combat, and deduction modes eliminate after two missed eligible phases. For fast-answer quiz/riddle rounds, participants are not penalized for being beaten to a correct answer. No player is kicked out of WhatsApp itself.

| Game | Command | Players | Rules |
|---|---|---:|---|
| Find the Impostor | `.impostor` | 4–20 | Civilian secret word and impostor role are DM'd privately. `clue <hint>` within 60s, then `vote <seat>` within 60s. Unique plurality catches impostor; ties favor impostor. |
| Red Light, Green Light | `.redlight` | 3–30 | `move` once per green, red moves eliminate. Random 3–6s phases; first to five moves or last active survivor wins. Twelve cycles maximum. |
| Survival Island | `.survival` | 5–20 | 30s simultaneous action rounds: `gather`, `shelter`, `raid <seat>`, `share <seat>`, `ally <seat>`. Weather, supplies and HP determine survival. |
| Word Bomb | `.wordbomb` | 3–20 | `word <word>` containing the random letters within 10s, with no repeats. Offline CMU pronunciation dictionary (may contain names and not every English word). Last survivor wins. |
| Murder Mystery | `.mystery` | 5–12 | Fictional randomized suspect profiles and staged evidence. Secret roles sent by DM; two 45s `inspect` investigation rounds, then 60s `accuse <seat>` vote. |
| Treasure Hunt | `.treasure` | 2–30 | Five local riddles, 30s each. First correct `answer <solution>` scores. Optional `hint` reveals a public clue. Highest positive score wins. |
| Anime Quiz Battle | `.quizbattle` | 2–30 | Five random local anime questions, including character powers, opening titles and general trivia. `answer <A/B/C/D>` within 30s. First correct scores. Text-only; no audio or silhouette assets in this version. |
| Battle Royale | `.royale` | 5–30 | 30s rounds: `loot`, `attack <seat>`, `defend`, `ally <seat>`, `heal`. Gear, supplies, alliances, betrayal and shrinking arena damage. |

In Survival and Royale, mutual `ally` choices form an alliance that persists until betrayal, replacement or elimination. Both games cap at ten rounds; if several survive, highest HP wins (ties are shared). Role games cancel if private role delivery fails, rather than exposing secrets in public. Timers get bounded delivery grace on WhatsApp.

## Test

`npm run test:games` runs deterministic game checks and existing Mafia/Hot Potato checks with a mocked WhatsApp transport. The full TypeScript application was syntax-transpiled, not fully type-checked or tested on live WhatsApp. No Render deployment or remote GitHub changes were made.

The bundled `server/data/party-words.txt` is derived from CMUdict; the license is in `server/data/party-words-LICENSE.txt`.

## How to play

Use `.game info` or `.games info` for the ten multiplayer guides, or `<game command> info` (for example `.wordbomb info`). Guides are text-only, do not change game sessions or timers, and award no XP.
