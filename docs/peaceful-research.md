# Peaceful machines: research behind the rules

Citations behind `tools/peaceful_rules.json` (single source of truth; the owner's decisions are in
[peaceful-machine.md](peaceful-machine.md), the evaluated result in `tools/peaceful-catalog.md`). Sources: vanilla packs on disk
(`reference/vanilla/current`, newest slice wins) and the Minecraft Wiki (Bedrock Edition). Labels: **[disk]** read from vanilla
data; **[wiki]** wiki only, not tested in game; **[owner]** seen in game.

## Mobs on Peaceful

Which mobs stay, go or breed: `bedrock-mobs` `references/spawning.md` "Peaceful difficulty". Per-mob class (absent / breedable =
EASY / LIMITED) is the rules' `peaceful_mobs`. Facts the skill lacks and the rules need:

- Camel husks, skeleton horses, zombie horses neither despawn nor spawn: treated as absent (cannot breed). Phantoms never
  spawn: absent. Creaking despawns. The zombie nautilus spawns on its own only in Java (MC-304858); on Bedrock it comes with
  drowned riders: LIMITED, only drops rotten flesh.
- Sulfur cube: passive, "can now spawn in Peaceful" (preview 26.30.28), does not breed (it splits on death).
- A Raid Omen ends without a raid, so no raid drops and no Hero of the Village; Hero gifts are Java only, so no Bedrock item is lost.
- Sculk shriekers give no Darkness (no wardens): ancient city chests are safe runs. Dispensers cannot place wither skulls.
- Trial spawners: the wiki says they stay idle on Peaceful (tagged "verify for Bedrock", MC-278006 is Java). Owner decided to
  sell keys instead of rewards (peaceful-machine.md).
- Breeding: the armadillo breeds with spider eyes (so the machine sells them), frog with slime balls (wandering trader),
  nautilus (tame with pufferfish, then any fish), trader llama. Cannot breed: polar bear, dolphin, parrot, bat, squid, fish,
  happy ghast, sulfur cube; golems are built (their drops are EASY anyway). Mule (horse + donkey) and allay (duplication) count as breedable.
- Piglin bartering gives dried ghasts and ender pearls: LIMITED (owner).
- Equipment: held items drop at 8.5 % on Bedrock (drowned trident lowered from 25 % in 1.21.120); a loot table's
  `slot_drop_chance` 1.0 overrides it (drowned off-hand nautilus shell) [disk]. Drowned spawn with a trident 6.25 %.
- Charged-creeper heads: the one-head-per-explosion limit is Java only, so Bedrock gives every head [wiki "Head"].

## Yields per attempt (no Looting)

From disk unless noted. The engine computes loot expected values itself; `yield_overrides` apply only where it cannot.

| Item | Mechanic per attempt | Yield | Note |
|---|---|---|---|
| blaze rod / ghast tear | kill, 0-1 by player | 0.5 | |
| breeze rod | breeze kill, 1-2 | 1.5 | |
| spider eye, phantom membrane | kill, 0-1 by player | 0.5 | witch spider eye 0.29 |
| bone | skeleton, 0-2 | 1.0 | |
| rotten flesh | zombie, 0-2 | 1.0 | override: the engine would pick camel husk 2.5 |
| prismarine shard / crystals | guardian 0-2 / 40 % | 1.0 / 0.4 | |
| totem, ominous bottle | evoker; captain (by player) | 1.0 | |
| nether star | wither | 1.0 | data id `netherStar` |
| wither skeleton skull | 2.5 % by player | 0.025 | |
| trident | **override** per drowned holding one | 0.085 | 6.25 % spawn with it x 8.5 % = 0.0053 per random drowned |
| nautilus shell | drowned off-hand 8 % | 0.08 | override (equipment) |
| creeper discs (12) | **override** per creeper shot by a skeleton type | 1.0 | data gives one of 12 per kill; the buyer chooses |
| lava chicken disc | baby zombie/husk on a chicken, by player | 1.0 | override documents the attempt |
| tears disc | ghast killed by its reflected fireball | 1.0 | |
| trial key / ominous key | completed trial / ominous spawner | 0.5 / 0.3 | wiki; spawner config is not in loot data |
| heads (skeleton, zombie, creeper, piglin) | mob killed by a charged creeper | 1.0 | |
| froglights (3) | tiny magma cube eaten by a frog (ochre temperate, verdant cold, pearlescent warm) | 1.0 | `entities/frog.json` |
| resin clump | one hit on a creaking at night (2-3 placed) | 2.5 | [wiki] |
| wither rose | one mob killed by the Wither | 1.0 | [wiki] |

Vault numbers [disk]: entrance-chest trial key 6.9 %, corridor pot 2.8 %; a normal vault returns about 1.42 emeralds and a
trident 2.1 % per opening; an ominous vault returns about 5.3 emeralds, heavy core 7.5 %, ominous bottle 15 %. Each player
opens each vault once [wiki].

## What the machines leave out (and why nothing is lost)

- Excluded as sold: ender pearl (cleric), gunpowder, slime ball, nautilus shell, glowstone, name tag (wandering trader), saddle,
  arrows, iron gear, emerald, book, banner. As EASY: carrots, potatoes, glowstone dust (mining), rabbit foot and string (breedable
  rabbits, cats, striders). As crafted: coal/iron/gold/copper from ores, golden gear, magma cream, sugar, glass bottle, stick.
- By owner decision: raw fish (their own mechanic works), heavy core (the ominous key is sold), echo shard and disc fragment
  (chest only), Dragon's Breath, dragon egg, elytra. Chest-, vault- and archaeology-only discs are excluded (otherside, pigstep,
  relic, precipice, creator, creator music box, bounce).
- Not items: zombie sieges, raids (every drop is covered), witch huts (witch drops are EASY or sold), monster spawners, Bad Omen.
- The ominous banner (raid and patrol captains, pillager outpost watchtowers; not craftable on Bedrock) shares
  `minecraft:banner` with ordinary banners, so the engine excludes it as sold. Left out: decorative, and a trade table cannot
  obviously give the ominous variant.

## Stages

Four machines, earlier stages never need items of later ones; each recipe's W is a proof obtainable on Peaceful without a
machine (table and reasons: peaceful-machine.md "Part 2 decisions"). Order: overworld, nether, trial, end. Unlock chain that
orders them: blaze rod -> blaze powder -> brewing stand, eyes of ender -> End; ghast tear -> end crystal, dried ghast; breeze rod
-> mace, wind charges; spider eye -> fermented potions, armadillo breeding; phantom membrane -> slow falling; prismarine ->
sea lanterns, conduit; nether star -> beacon; trial keys -> vault loot.

## Pricing

Price in emeralds = `ceil(B[class] * M[stage] / yield)` for the item's quantity, calibrated on vanilla SELL offers of mob-drop
items (never on buy offers), then capped at 128 and overridden where the owner decided (`price_overrides`: skulls 16, nether
star 128, trident 32, totem 32, breeze rod 5, wither rose 16, resin 9 for 1).

- Anchors (emeralds per kill): cleric ender pearl 2.5; wandering gunpowder 0.25; fletcher arrows 0.06; wandering slime ball 4
  (trader premium); wandering nautilus shell 0.4; leatherworker saddle 6 (ravager); cleric redstone 3 (witch); this mod's Shulker
  machine shell 6.
- B (emeralds per attempt): junk_drop 0.25, common_mob 1, nether_mob 2, trial_mob 2, trial_reward 3, rare_mob 8, music_disc 8,
  boss_byproduct 0.5, boss 32. M: overworld 1, nether 1.25, trial 1.5, end 2.
- Two cases the formula got absurd and overrides fix: the trident at the random-drowned rate (about 189 emeralds) uses the
  per-holder yield 0.085; creeper discs at 1/12 would cost 96, so yield 1.0.
- Vault check: a trial key costs more than the 1.4 emeralds a normal vault returns, an ominous key more than the 6.4 an ominous
  vault returns, so buying keys never makes emeralds.
