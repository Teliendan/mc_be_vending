# Vending: design and vanilla parity

Bedrock 1.26.70, Script API `@minecraft/server` 2.12.0 (`vending_bp/manifest.json`). The final design, with the owner's
decisions and their reasons. Packs, generators and build order: [DEVELOPMENT.md](DEVELOPMENT.md). Open checks: [TODO.md](TODO.md).
Marks: `[in game]` = the owner saw it; unmarked behaviour is proven by offline tests only.

## Machine block

One custom block in two positions: `tel_vending:half` 0 (base: selectable, mineable, owns the loot) and `tel_vending:half` 1 (head: holds the
trader, selection box only while crouch-building). Counterparts: Block of Iron for material, a door for paired ownership, a
villager for trading. All 19 machines (13 villagers, wandering trader, shulker, 4 Loot Machines) come from
`gen_machine_blocks.py`; `gen_extra_machines.py` clones the farmer machine for the non-villager ones.

- Material: pickaxe speed, mining 8, blast resistance 1200 (vanilla iron 5 / 6), head not mineable on its own, nonflammable,
  immovable, solid conductor, iron sounds (BP `minecraft:sound`). A note block on top plays the iron xylophone
  (`instrument_sound {"up": "note.iron_xylophone"}`; vanilla data uses `up`) [in game]. Per-property reasons: each BP's
  `block_materials.json`. Owner: any tool or the bare hand collects a machine; mining 8 and blast 1200 stay, so TNT cannot
  destroy a machine.
- Water: both halves are solid and block water (`liquid_detection` blocking), no waterlogging, like solid workstations.
- Tags: blocks carry only `minecraft:is_pickaxe_item_destructible`. Traders carry only the private family `tel_vending_trader`, never
  `mob`, `villager`, `wandering_trader`, `shulker` or `monster`: mobs ignore machines [in game 1.26.63].
- Placement: Core's `tel_vending:machine` `beforeOnPlayerPlace` cancels before the item is used when the head cell is not air, is above
  the build limit, or holds an actor (hidden machine traders, dropped items, XP, projectiles and spectators do not count).
  The after-place handler then sets the head and spawns the trader, with no fallback path. Machines may touch side by side or
  diagonally; a neighbour's invisible trader never blocks placement, a real mob does [in game].
- Loot: only the base drops one machine item (native `explosion_decay`); the head has an empty table. Breaking either half
  removes the other half and the trader. Cleanup runs from `onBreak` for every destruction (player, explosion,
  `setblock`/`fill ... destroy`), one tick later (`system.run`) with the captured position and permutation, so native
  destruction of the other half happens first. A head lost to anything but a (Creative) player makes the base drop as a
  support-loss drop, like a vanilla door. Creative breaks drop nothing. [in game: Survival mining, Creative breaking]

## Trader and upgrade

The trader (`tel_vending:trader_<profession>`) is an invisible, persistent, damage-immune exchange fixture: no biological villager or
shulker behaviour, no stored stock (no hopper, comparator or chest logic). Spawn eggs are hidden (`is_spawnable: false`, still
summonable). Invisibility removes the shadow and is re-applied on every load. Traders have no hurt, death, step or eat sounds
and no poses, on purpose: they are invisible, take no damage, do not move and are not fed.

- Upgrade Kit (stack 1): use on the base. The item callback is privileged, so the upgrade (`tel_vending:apply_upgrade`, `tel_vending:upgraded`
  block state on both halves) and the Survival payment happen in that callback. Creative keeps the kit; an already-upgraded
  machine costs nothing. [in game: Survival pays once, Creative keeps the kit, a second use says "already upgraded"]
- A successful upgrade also plays `animation.tel_vending.swing` (RP `animations/swing.animation.json`, from `bedrock-scripting`
  `gen_swing_animation.py`): other players and F5 see it, the own first-person view does not; a refused kit does not swing.
  Offline only, not seen in game.
- On `entityLoad` a trader whose head block is not its own machine is removed (orphan); otherwise its shadow and build mode
  are reset. Owner: a minimal check without scanning, and no catch-up for pre-1.0 worlds (such worlds do not matter).

## Build mode: crouch placement against the head

WORKAROUND (`docs/workarounds.md`, row "Crouch placement on vending heads"): the head is entity-backed and entity use cannot
pass through to the block behind. `vending_bp/scripts/build_mode.js` exposes the head's full selection box (`tel_vending:build_mode`)
once per tick while a player crouches, or holds Sneak in Creative flight, and aims at it within 6 blocks with no block in
between. Minecraft itself then places the block or torch (faces, orientation, item use): the script places nothing. The head
keeps full collision and stays unmineable. Standing, looking away or leaving restores the hidden box for trading.

- `hasSneakIntent` = crouch posture OR the raw Sneak button, because Creative descent input did not set the posture.
  [in game 1.26.63: Survival and Creative crouch-building]
- A standing player aiming at the same head wins (the selection box is shared world state), so a standing player can still trade.
- The trader use is cancelled in the transition tick, so an immediate click may need repeating (README known issue).
- Loaded traders reset saved temporary state; heads in unloaded chunks reset when loaded. Multiplayer priority and unload
  are tested offline only (`tests/build_mode.test.mjs`).
- Deferred engine options (re-check after a Minecraft update): native `minecraft:multi_block` with `Block.getParts()` could
  replace the manual head (owner: deferred; needs migration from `tel_vending:half`, item and loot changes, in-game tests).
  `entityStartSneaking`/`entityStopSneaking` cannot replace the tick loop, because `hasSneakIntent` also reads the raw Sneak
  button. 2.12.0 has no native passthrough or per-player selection box; `playerItemAttackEntity` is attack only; an
  `entity_storage` block removes the stored trader from the world, so it cannot host a tradeable trader.
- MCPE-167218 (sneak persists in water) keeps the head selectable while the player touches water: accepted.

## Trades

`tools/gen_trade_tables.py` owns all 38 tables (19 machines, basic + `_cured`). Villager tables keep vanilla's five tiers and
XP thresholds and are a fixed catalogue (owner): every trade of every pick-N group, every "choice" and `random_aux_value`
variant once (repeats are roll weights, dropped), permanent stock, XP on. A new vanilla enchantment is sold at level 1 on
tier 4 until `enchantments.json` gets its values. `random_dye` is removed, so leather armour is sold undyed (tables have no
fixed-colour function); only `enchant_with_levels` (17 offers) stays random, one random enchantment per purchase; a test fails
on any other random element. `_cured` = upgraded: every wanted quantity -30% (floor 1).

- Librarian: the random book becomes one max-level book per non-curse enchantment. Its master tier sells red and yellow
  candles only: the native master group holds just those two (red repeated as weight).
- Wandering trader: every native offer in one tier; upgraded = vanilla prices, basic = dearer sales and -30% buyback payouts
  (minimum 1, so a few one-emerald goods such as a water bottle pay the same in both).
- Shulker: the mod's own 12/24 emeralds basic, 8/16 upgraded.
- Cartographer keeps `in_overworld`, drops `is_mark_variant` (no biome variant on the fixture) and sells all 16 banner colours:
  owner added Light Gray (`banner:7`, no vanilla village sells it) as a copy of the last banner offer, in `OWNER_COLOUR_SETS`;
  kept on regeneration (test `test_cartographer_sells_all_16_banner_colours`).

### How to update trades

After a game update run `tools\refresh_vanilla_ref.ps1` and `python -B tools/fetch_vanilla_data.py` (the enchantment list comes
from `@minecraft/vanilla-data` through `trade_sources.game_enchantments`), then `python mods\vending\tools\gen_trade_tables.py`
(report only) and `... --write --report temp\vending-trade-diff.md`. It reads each profession's newest vanilla trade file,
rebuilds every table and prints what changed per level. A binary-only source (MCB) is read from bedrock-samples JSON
(`python -B tools/fetch_bedrock_samples.py` first; engine rules: `bedrock-modding` `08-trading.md`). "FALLBACK: missing
trades" means an older slice was used. "added beyond vanilla" names the owner's extra colours (it raises if vanilla drops the
banner offers). Never compare against the unversioned `behavior_packs/vanilla/` trade files: that is the pre-1.14 economy.
`node tests/run.mjs --suite catalogs` checks the shipped tables equal the generator output; `--suite generated` checks every
generated pack file.

## Trade screen hitch with many offers

[in game, 1.26.70, PC] Opening the screen hitches, and the hitch grows with the offer count: Wandering Trader machine (102
offers) about 2 s every time, Shepherd (86) and Librarian (51) mostly on the first opening, small machines none. A probe with
test traders showed only the offer count matters (25 offers: none). Engine detail: `bedrock-modding` `08-trading.md`.
Owner: accept it, report it to Mojang, no offer cuts. Rejected: categories on one machine (scripts cannot open or switch the
trade screen), split machines, the old one-offer screen (`new_screen: false`, unusable for 102 offers). It is a known issue
in README and a limitation of the Wandering Trader wiki record. Keep the offer lists of new machines short.

## Known limits

- The head must be pure air (owner); vanilla doors also accept replaceable plants and snow.
- The actor check looks at the head cell only: a wide mob in a neighbouring column is not detected.
- Commands without `destroy` mode, `/clone` and structures that place or clear blocks bypass the pair logic; an actorless
  machine is not repaired.
