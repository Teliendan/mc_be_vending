# Vending: design, vanilla parity and open checks

Target Bedrock 1.26.52 / Script API 2.8.0. Final design only; history is in git
(review and implementation: workspace commits `288b0f7`, `5029b4e`; mod `a5bd9bb`).
Crouch placement against the head: [INTERACTIONS.md](INTERACTIONS.md).
Creative flight uses the held Sneak input as well as crouch posture.

## Machine block

One custom block in two positions: `vm:half` 0 (base: selectable, mineable, owns
the loot) and `vm:half` 1 (head: holds the trader, selection box only while
crouch-building). Counterparts: Block of Iron for material, door for paired
ownership, villager for trading. All 15 machines share `gen_machine_blocks.py`;
`gen_extra_machines.py` clones the farmer machine for wandering trader and shulker.

- Material: pickaxe speed, mining 8, blast resistance 1200 (vanilla iron 5/6),
  head not mineable on its own, nonflammable, immovable, solid conductor, iron
  sounds (BP `minecraft:sound`), `instrument_sound {"up": "note.iron_xylophone"}` (a note block placed
  on the machine plays iron xylophone, as on Block of Iron; vanilla data uses
  `up`). Policies with reasons: each BP's `block_materials.json`.
- Water: both halves are solid and block water (`liquid_detection` blocking), no
  waterlogging, like solid workstations.
- Placement: Core's `vm:machine` `beforeOnPlayerPlace` cancels before the item is
  used when the head cell is not air, is above the build limit, or holds an actor
  (hidden machine traders, dropped items, XP, projectiles and spectators do not count). The after-place
  handler then sets the head and spawns the trader with no fallback path. Machines may touch
  side-by-side or diagonally; a neighbouring machine's invisible trader never blocks placement.
- Loot: only the base drops one machine item (native `explosion_decay`); the head
  has an empty table. Breaking either half removes the other half and the trader.
  Cleanup runs from the block's `onBreak` for every destruction (player, explosion,
  `setblock`/`fill ... destroy`), one tick later (`system.run`) with the captured
  position and permutation, so native destruction of the other half happens first.
  Head lost to anything but a (Creative) player: the base drops as a support-loss drop
  (`setblock ... destroy`), like a vanilla door. Creative breaks drop nothing.

## Trader and upgrade

The trader (`vm:trader_<profession>`) is an invisible, persistent, damage-immune
exchange fixture: only the private `vm_trader` family (owner 2026-11-11), no biological villager/shulker behaviour, no
stored stock (no hopper/comparator/chest logic). Spawn eggs hidden
(`is_spawnable:false`, still summonable). Invisibility removes the mob shadow and
is re-applied on every load.

- Upgrade Kit (stack 1): use on the base. The item callback is privileged, so the
  upgrade (`vm:apply_upgrade`, `vm:upgraded` block state on both
  halves) and the Survival payment happen in that callback. Creative keeps the kit;
  an already-upgraded machine (base block state `vm:upgraded`) costs nothing.
- On `entityLoad` a trader whose head block is not its own machine is removed
  (orphan); otherwise its shadow and build mode are reset. No pre-1.0.0 catch-up
  (owner 2026-11-11: no such worlds matter).

## Trades

`tools/gen_trade_tables.py` owns all 30 tables. Villager tables keep vanilla's five
tiers and XP thresholds and are a fixed catalogue: every trade of every pick-N
group, every "choice" and `random_aux_value` variant once (repeats = roll weights,
dropped), permanent stock, XP on. `random_dye` is removed (undyed);
only `enchant_with_levels` stays random; a test fails on any other random element. `_cured` = upgraded: every wants quantity -30% (floor 1).
Librarian: random book replaced by one max-level book per non-curse game
enchantment (`enchantments.json` = level/treasure/tier policy). Wandering trader:
every native offer in one tier; upgraded = vanilla prices, basic = dearer sales and
-30% buyback payouts (minimum 1, bucket/bottle inputs stay native). Shulker:
custom 12/24 basic, 8/16 upgraded. Cartographer keeps `in_overworld`, drops
`is_mark_variant` (the fixture has no biome variant) and sells all 16 banner colours:
`OWNER_COLOUR_SETS` adds Light Gray (`banner:7`), which no vanilla village type sells,
as a copy of the last banner offer (same tier, prices, XP, stock), next to the others.

### How to update trades

After a game update, run `tools\refresh_vanilla_ref.ps1` and `python -B tools/fetch_vanilla_data.py` (the
enchantment list: the 1.26.70 editor script no longer embeds it, so `trade_sources.game_enchantments` reads
`@minecraft/vanilla-data`), then
`python mods\vending\tools\gen_trade_tables.py` (report only) and
`... --write --report temp\vending-trade-diff.md` to regenerate. It reads each
profession's newest vanilla trade file and the game's enchantment list, rebuilds
every table, and prints what changed per machine level. Flags to read: a
binary-only source (MCB: since 1.26 every trade file without item functions
ships binary) is read from Mojang's bedrock-samples JSON
(`python -B tools/fetch_bedrock_samples.py` first), else from the same slice in an
old launcher install, both only if item IDs equal the binary's, else an older slice
(FALLBACK: missing trades); "added beyond vanilla" names the owner's extra colours
(cartographer `banner:7`; it raises if vanilla drops the banner offers); a NEW enchantment is sold at level 1 on tier 4 until `enchantments.json`
gets its values. Never compare against the unversioned `behavior_packs/vanilla/` trade files: that
is the lowest layer, the pre-1.14 economy (tiers 0/10/60/160/310, `banner:0`-`:15` at 3 emeralds),
which every newer `vanilla_<version>` slice overrides; Mojang's merged bedrock-samples pack equals the
newest slices (checked 1.26.65, 2026-11-23). `node tests/run.mjs --suite catalogs` checks the shipped tables
equal the generator output; `--suite generated` does the same for every generated pack file (`tools/build.py`).

## Owner decisions

- 2026-10-05: crouch-build against the head; standing traders win shared selection.
- 2026-10-05: display goods and recipe ingredients ([GRAPHICS_CONCEPT.md](GRAPHICS_CONCEPT.md)).
- 2026-10-10: any tool or hand collects a machine; mining 8 / blast 1200 kept.
- 2026-10-23: placement checked before payment; synchronous kit upgrade; hidden eggs.
- 2026-10-23: orphan traders are removed on load (minimal check, no scanning).
- 2026-10-23: trades follow current vanilla via the regenerating generator, new enchantments included.
- 2026-10-23: fixed catalogue; leather undyed; vanilla random enchanting (`enchant_with_levels`) kept as the one exception.
- 2026-12-09: regenerated for 1.26.70 (commit `b550f3f`): the Wandering Trader machine sells Ice Crystal and Icicle;
  Frostbite counts as absent on Peaceful, so the Overworld Loot Machine sells Ice Balls (class common_mob, stage
  overworld, by the existing rules).
- 2026-11-23: Cartographer sells all 16 banner colours, including Light Gray, which no vanilla village type sells; kept on regeneration (`OWNER_COLOUR_SETS`, test `test_cartographer_sells_all_16_banner_colours`).

## Known limits

- Head must be pure air (owner policy); vanilla doors also accept replaceable plants/snow.
- Actor check uses the head cell only: a wide mob standing in a neighbouring column is not detected.
- Basic wandering 1-emerald buybacks pay the same as upgraded (minimum 1).
- Leather armour is sold undyed: trade tables have no fixed-colour function, only `random_dye`.
- Gear vanilla enchants at random (`enchant_with_levels`, 17 offers) keeps a random enchantment per purchase.
- Commands without `destroy` mode, `/clone` and structures that place or clear blocks bypass the pair logic; an actorless machine is not repaired.

## In-game checks still worth doing

- Owner checks verified in game (owner, 1.26.63, 2026-11-17): an old upgraded machine keeps its texture and prices, a kit on it says "already upgraded", crouch-build still finds heads.
- Placement under a block, at the build limit and with a mob in the head cell: no item used.
- Kit: Survival pays once, Creative keeps it, second use is free; upgrade survives reload.
- Note block on top of a machine plays iron xylophone.
- `/setblock` a machine's head to air, leave and re-enter: the trader is gone.
- New offers: suspicious stew 0-5, bed/banner colours, librarian candles and the four new books.
- Controlled strong blast on a machine vs an iron door: drops match one item.
- VD-01 (`onBreak`): V-1 and V-2 verified in game (owner, 1.26.63, 2026-11-17); V-3 to V-5 (destroy-mode commands) not tested yet. V-1 Survival mine base: one item, head and trader gone. V-2 Creative break head or base: gone, no item (an item means `entitySource` is not the player). V-3 `/setblock <head|base> air destroy`: one item, rest gone. V-4 `/fill` over both halves `air destroy`: one item, trader gone. V-5 plain `/setblock <head> air`: base stays, trader gone after re-entering. No content-log script error.

## Bedrock 26.60 impact (2026-10-27, documented only)

Source review against the 26.60 changelog and API 2.11.0 / 2.12.0-beta declarations; nothing tested in game.

- Verdict: no break. Traders are entity format 1.13.0 and machines block format 1.26.50 (no `collision_box`), so the 26.60 schema tightening does not apply; nothing the script uses was removed from the API.
- Moved to 1.26.70 (2026-12-10, documented only, not yet loaded in game): traders were entity format 1.13.0, now 1.26.70 (the 1.26.50+ and 1.26.60 entity schemas apply). `minecraft:pushable` (rejected from 1.26.50) is dropped: leaving both `pushable_by_entity` and `pushable_by_block` out is the same "not pushable". `damage_sensor` `deals_damage` is the vanilla string `"no"` instead of the legacy boolean `false`. `economy_trade_table` keeps `display_name`, `table`, `new_screen`, `persist_trades` (all in vanilla villager_v2); the 26.60 tightening only concerns `cured_discount`/`max_cured_discount`, which are unused. Machine blocks are 1.26.70 with `base_time_to_destroy` 8 (same value), no `collision_box`; `selection_box` keeps origin/size at 1.26.70. Manifests need 1.26.70 and `@minecraft/server` 2.12.0.
- Native `minecraft:multi_block` redesign (with `Block.getParts()`, stable trait): deferred, owner decision. It could replace the manual head placement/removal in `main.js` but needs migration from `vm:half`, item and loot changes and in-game tests.
- Crouch-placement workaround (`workarounds.md` row 13) is still needed: no native entity-to-block passthrough or per-player selection box in 2.11.0 or 2.12.0-beta; `playerItemAttackEntity` is attack only; `entity_storage` removes the stored trader from the world, so it cannot host a tradeable trader.
- Deferred: `entityStartSneaking`/`entityStopSneaking` (stable 2.11.0) could gate the build-mode loop, but `hasSneakIntent` also reads the raw Sneak button for Creative flight; wait. Re-check the single-object `selection_box` permutation (`tools/gen_machine_blocks.py`) before any bump to block format 1.26.60.
- Optional cleanup, owner's call: `vending_bp/manifest.json` declares `@minecraft/server-ui` 2.1.0 but no script imports it.
- MCPE-167218 (sneaking persists in water) keeps the head selectable in build mode while touching water; desired.
- Owner checks on 26.60: smoke test (place, trade, upgrade, crouch-place a torch, break); crouch in water while aiming at a head; the pending Creative crouch-build checks in `TODO.md`.

## Trade screen hitch with many offers (2026-12-10, observed by the owner)

Bedrock 1.26.70, PC. Opening a machine's trade screen hitches, and the hitch grows with the offer count. Wandering Trader Machine (102 offers): about 2 s on every opening. Villager machines (Shepherd 86, Librarian 51): longer on the first opening, shorter on later ones. Small machines (End loot machine): basically none. A comparison build with the old 1.13.0 trader entity format hitched the same, so the 1.26.70 format move did not cause it. No script runs on opening: it is the engine's `minecraft:economy_trade_table` screen with `new_screen: true`. Vanilla traders show about 10 offers.

- Owner decision: live with it and report it to Mojang; no design change, no offer cuts.
- Probe (owner in game, 1.26.70, 2026-12-13; eight test traders, freshly summoned): only the offer count matters.
  25 offers or the old one-offer screen (`new_screen: false`): no hitch. `persist_trades`, the legacy price formula,
  one or five tiers, no enchanted books: no improvement. Options weighed: categories on one machine (add-ons cannot
  switch the list inside the trade screen and scripts cannot open it, so close, pick, click again), split machines,
  the old one-offer screen (unusable for 102 offers). Owner decision 2026-12-13: accept the hitch for now as a known
  issue. Details: `bedrock-modding` reference 08-trading.md.
- Listed as a known issue in `README.md` and as a limitation on the Wandering Trader Machine wiki record. No release note: change notes have no known-issue type, and `release/known-issues.md` is only for defects new in a release (this one predates 1.26.70).
- Keep the offer lists of any new machine short; the cost scales with offers.

## Gaps found in the vanilla audit (2026-12-16, game 1.26.70; offline tests only, not seen in game)

- Upgrade Kit: a successful upgrade also plays `animation.vm.swing` (RP `animations/swing.animation.json`, written by
  `.claude/skills/bedrock-scripting/scripts/gen_swing_animation.py`). Other players and F5 see it, the own first-person view does not. A refused kit does not swing.
- Traders have no hurt, death, step or eat sounds and no poses, on purpose: they are invisible, take no damage from any cause, do not move and are not fed.
