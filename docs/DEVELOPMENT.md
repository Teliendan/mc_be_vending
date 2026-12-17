# Vending Machines: development

Villager-style vending machines: engine-levelled trade tables on invisible fixture entities. Namespace `tel_vending:` (was `vm:` up to 0.9.2; saved worlds: workspace `tools/migrate_world.py`).
Design and owner decisions: [VANILLA_PARITY.md](VANILLA_PARITY.md); Loot Machines: [peaceful-machine.md](peaceful-machine.md).
Doc index: [README.md](README.md).

## Packs

One Core plus one data-only pack per feature, all sharing `vending_rp/`:

| Pack | Content |
|---|---|
| `vending_bp` | Core: `scripts/main.js`, `build_mode.js`, Upgrade Kit. Every feature pack depends on it. |
| `vending_villagers_bp` | the 13 villager profession machines |
| `vending_wandering_bp` | wandering trader machine |
| `vending_shulker_bp` | shulker machine + `tel_vending:shulker_core` |
| `vending_loot_bp` | the four Loot Machines (Overworld, Nether, Trial, End): mob loot a Peaceful world cannot produce |
| `vending_rp` | shared resources |

A new feature = a new small BP depending on Core + an entry in `tools/gen_extra_machines.py`. Deploy with `.\mods deploy
vending`; build the add-on with `.\mods package vending`.

## Generators (`tools/`)

`python tools/build.py` runs the seven JSON generators in the one order that works (`--art` adds the texture and pack icon
generators). Suite `generated` checks that this reproduces the shipped files exactly: there is no `tools/generators.json`, so
`.\mods regen` does not apply. Run single generators only for a quick look: the shared RP files are wrong until the whole
order has run.

- `gen_trade_tables.py`: every trade table (13 villagers, wandering trader, shulker, 4 Loot Machines; basic + `_cured`) from the
  installed game. Without `--write` it only prints what would change ("How to update trades" in VANILLA_PARITY). It uses
  `trade_sources.py` (game data), `gen_book_trades.py` + `enchantments.json` (librarian books) and the wandering, shulker and
  loot rules in `gen_extra_machines.py`.
- `gen_machine_blocks.py`, `gen_machine_entities.py`, `gen_machine_recipes.py`: the 13 villager machines (blocks carry the
  `tel_vending:upgraded` state for the Upgrade Kit).
- `gen_machine_models.py`: their RP side (empty trader model, client entities, atlases, lang). It rewrites those shared files
  with the villager entries only; `build.py` runs `gen_extra_machines.py` after it.
- `gen_extra_machines.py`: the non-villager feature packs (wandering trader, shulker, loot), built from the villager
  templates; a new feature is an entry in its MACHINES. `--blocks-only` refreshes block definitions only.
- `gen_peaceful_catalog.py` (+ `peaceful_sources.py`): evaluates the Loot Machines' catalogue from `peaceful_rules.json` and the
  game data; writes `peaceful_catalog.json` and the audit `peaceful-catalog.md` (`--check` = stale test). `build.py` runs it
  before `gen_extra_machines.py`. `gen_loot_wiki.py` writes the Loot Machines' wiki records (`--check`).
- Art: `make_machine_textures.py`, `vm_make_upgraded_textures.py`, `make_pack_icon.py`; goods and recipe ingredients come from
  `machine_catalog.py` (see Art).
- PBR (Vibrant Visuals): `tools/pbr_spec.json` is the source of every `*.texture_set.json` and `*_mers.tga` in
  `vending_rp/textures/` (chassis like the vanilla vault, gold trim like gold block, glass like vanilla glass, display goods
  copy their vanilla item's MERS with `"E": 0`). Owner: heads never glow, only the emerald status lights on body/top and the
  Shulker Core. Rebuild with `python -I .claude/skills/bedrock-art/scripts/pbr_mers.py build mods/vending/tools/pbr_spec.json`
  from the workspace root; rerun it after any colour-texture change (a moved good or a new colour breaks the selectors);
  `build ... --check` must report 0 differences. Do not edit the sets by hand.

## Prices

Villager machines charge vanilla prices; the Upgrade Kit is their "cure" and cuts every wanted quantity 30% (floor 1). Wandering
machines charge more than vanilla until upgraded. Shulker prices are the mod's own (12/24 emeralds, 8/16 upgraded). Loot Machine
prices: `peaceful_rules.json`.

## Tests

`node tests/run.mjs` (also run by `.\mods verify vending`); `--suite` one of `build-mode`, `lifecycle`, `upgrades`, `placement`,
`catalogs`, `generated`. The build-mode and lifecycle tests cover all 19 machines.

## Art

- Owner: each villager machine's display good is its recipe's signature ingredient (table: `machine_catalog.py`,
  VILLAGER_MACHINES); the workstation is `W` and keeps its unlock. The shaped recipe is `GTG / IWI / EEE`: two gold blocks, two
  iron blocks, three emerald blocks, workstation, signature good. Display choices never change trade tables.
- Lower panels are flush (owner: no simulated recesses). The display window is the full 14 px; goods use the vanilla item
  sprite (white wool: the block texture), are centred by whole pixels balancing bounds (weight 1) and alpha-weighted silhouette
  (0.5), ties right/down (`display_position()`), and are centre-cropped, never scaled. Leather's greyscale sprite gets a baked
  brown tint (160,101,64). Wandering Trader and Shulker share the surfaces.
- Pack icons (`make_pack_icon.py`, 256 px, drawn from the machine textures; background and shading from the shared compositor,
  house style in `bedrock-art` `pack-icons.md`): Core and Resources share one group photo (Librarian in front, Wandering Trader
  and Shulker 10 texels to either side, 2 texels forward of its back edge). Owner: ONE camera for the whole photo, texel steps
  x (2.75, 1.375), y (0, -3.5), z (-2.75, 1.375); 2.75 px per texel is the largest scale that does not hide the back machines'
  inner sides. Rejected: a different projection per machine ("looked shot with different cameras"). Single-machine icons
  (Villagers = Librarian, Wandering, Shulker, Loot = End machine) use a 2:1 isometric camera with the vanilla emerald beside.
  `--review PATH` makes a labelled sheet at 256/64/32 px.

## Clean Content Log with machine packs on or off

Any combination of the four optional packs gives no "does not exist in the registry" lines [in game 1.26.65]. The shared
`vending_rp/blocks.json` named blocks that only the optional packs define, so it is gone: the iron sound is BP
`minecraft:sound {"sound": "iron"}` on each machine base (`property_checks["minecraft:sound"]` in each pack's
`block_materials.json`), and generators do not write `blocks.json`. No `minecraft:destruction_particles` is needed: break
particles come from the material instances [in game].

`tel_vending:machine` stays registered in Core. With Core on and no machine pack the Content Log shows one "Block custom component
'tel_vending:machine' is not being used by a block" line: a documented exception (`vending_bp/verification_exceptions.json`, rule
`block.component_unused`). Rejected: a hidden anchor block in Core (a permanent id reachable by `/give` and `/setblock`, plus
name, wiki and policy surface, for a configuration that does nothing); world events (no synchronous placement cancel, no event
for command or explosion destruction); registering the component in each feature pack (feature packs are data-only and two
packs cannot register one id).

## Texts

Catalog first: `localization/catalog.json` (its `glossary` holds the mod's term rules: machine, upgrade, regional, vanilla
reference), then `.\mods localize build vending` (workspace `docs/localization.md`). Upgrade Kit means discounted prices, not
villager tier progression; profession terms use Mojang's Bedrock labels. All eight non-English locales are AI drafts, none
reviewed by a native speaker.
