# Loot Machines (Peaceful resource machines)

Four machines (Overworld, Nether, Trial, End) sell mob loot that a Peaceful world cannot produce. Not enforced to Peaceful: anyone
can craft and use them, from their own pack `vending_loot_bp`; Peaceful is only the motivation. The catalogue comes from
`tools/peaceful_rules.json` (hand-kept, every entry with reason and ref: the single source of truth) evaluated by
`gen_peaceful_catalog.py`; the per-item reason chains and prices are in the generated audit `tools/peaceful-catalog.md`.
Facts and pricing formula behind the rules: [peaceful-research.md](peaceful-research.md).

## Owner decisions

- Neutral mobs: breedable = EASY, anything else = LIMITED. A recipe counts as EASY only when every ingredient is EASY.
  Cobwebs are LIMITED (structure blocks). Piglin bartering is a LIMITED source (re-decide if a Piglin machine appears).
- Anything a villager or vending machine SELLS is excluded; items villagers only buy are not priced from those buy offers
  (vanilla buy prices are far below sell value).
- Several machines by progression stage are fine; each takes the Upgrade Kit like the others. Experimental-toggle content is left out.
- Prices are paid in emeralds only, never blocks, at most 128 (two wants slots of 64). The nether star is the dearest item, 128;
  the two-slot payment takes 64 in each slot and charges both [in game 1.26.63].
- All mob heads cost 16, the wither skeleton skull included (decorative only: the Wither cannot be summoned on Peaceful [in game
  1.26.63]; so the Nether Star and Wither Roses are candidates). Breeze rods cost the same as blaze rods. The trident is
  raised to 32 to stay rare.
- Trial spawners do not spawn mobs on Peaceful (owner): the machine sells trial keys and ominous trial keys in place of their
  rewards, and the ominous bottle (decorative).
- String is an owner exception: sold in the Overworld machine, because its only early EASY source is killing cats.
- Wet sponge is excluded: its main source is monument sponge rooms and elder guardians cannot be farmed. Prismarine shards and
  crystals stay (ordinary guardians respawn).
- The reasons per item go into the player wiki, generated from the rules file (`gen_loot_wiki.py`).

## Part 2 decisions

- Name: "Loot Machine" in the "<X> Machine" pattern: Overworld / Nether / Trial / End Loot Machine, IDs `tel_vending:machine_loot_<stage>`,
  pack `vending_loot_bp`. One pack for all four, the same body as the other machines, only the glass item differs: Overworld
  bone, Nether blaze rod, Trial breeze rod, End nether star.
- Recipe keeps `GTG / IWI / EEE`. T = what the machine sells (and is sold nowhere); W = the stage proof, which must be obtainable on
  Peaceful without any machine:

  | Stage | T | W (proof) | Why |
  |---|---|---|---|
  | Overworld | carved pumpkin | bone block | renewable (composter bone meal, fossils) |
  | Nether | magma block | red nether bricks | crafted from nether wart, which grows only in fortresses and bastions (nether wart block rejected: it also generates in crimson forests); needs no blaze item, so no circularity |
  | Trial | copper grate | trial key | found in chamber entrance chests and corridor pots; the machine also sells keys |
  | End | end crystal | shulker shell | End city, reachable only after the dragon |

  The stage was first called "deep" (proof echo shard) and became "trial" by owner decision.
- After the in-game check: the totem costs 32 (was 12; strong, rare, like the trident); the wither rose 16 (was 1; very hard
  to get); resin clumps 9 for 1 emerald, one block of resin (was 3 for 2; a building material needs several per block).
- Offers are sorted the same in every machine: ordinary loot first, cheapest first, then mob heads, then music discs; families
  (prismarine, trial keys, froglights) stay together at their cheapest member's price (`loot_offer_order`, `LOOT_FAMILIES` in
  `tools/gen_extra_machines.py`).
- Czech names keep the Bedrock term "zkušební komory" for Trial Chambers.

## Changing prices

Prices change only in `tools/peaceful_rules.json` (`price_overrides`), then `python tools/build.py` and
`python -B tools/gen_loot_wiki.py` (then the wiki export). Rerun the catalogue after a game update. Test: suite `catalogs`.
