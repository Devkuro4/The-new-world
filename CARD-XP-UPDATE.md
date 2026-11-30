# Card progression, duplicate copies and merge update

Cumulative patch based on the preceding card XP/deck-add fix and the current repository botEngine.ts (blob 976ffc63b278cfed433883d6ecee133450102c56).

- Wild captures retain encountered levels; duplicates use separate UIDs, levels, XP and HP. The three-owner limit counts distinct players. Existing owners can claim further copies; pack draws also permit duplicates.
- Collection pages show 12 distinct variants, one artwork each. The caption lists all copy indices and levels. Image labels show up to six levels per variant and a count of remaining copies; battle deck remains individual slots.
- `.merge 2 5 9` consumes three matching variant copies and Spirit Orbs from the existing player wallet. `.merge` shows costs, `.orbs` shows balance. Highest level and XP are retained. Upgrades use the repository's existing six-tier ladder: Common, Uncommon, Rare, Super Rare, SS Rare, Ultra Rare. Costs: 50, 75, 100, 200, 400 respectively. Upgrades reuse source artwork and sprite and gain 12% base HP/ATK/ARC/DEF per tier step, with the original moves. Collectible-only cards remain collectible-only. No external art or assets required.
- Existing progression, reward-last layout and deck modification fixes retained. No SQL migration required; merge state and orb balance are persisted by the same bot state save path.
- Tested with Node: duplicate merge, card XP, battle, economy, PvP, tower, progression, integration, deck swap, reward text, wild, search, settings, expeditions. Native Canvas rendering and live WhatsApp/Supabase not verified.

Extract over repository root and commit/push. Back up existing bot state before deployment.
