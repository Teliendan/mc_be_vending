# Vending backlog

Open in-game checks below (Content Log cleanup, 2026-12-04). Otherwise ready for release (owner, 2026-11-21, Bedrock 1.26.63).

The 2026-10-25 follow-ups passed the owner's retest: Creative and Survival crouch-building, machines
side by side and diagonally (different professions, upgraded), and a real mob still blocking head placement.
Loot Machines are accepted (`peaceful-machine.md`). Details: [test feedback](TEST_FEEDBACK_2026-10-25.md).

## Later (owner, 2026-11-22)

- Maybe an in-game manual (guide book item or a form opened from an item) explaining the modules and the
  Upgrade Kit; lower priority than Starstone's, since the trade screen explains itself.

## Open in-game checks: Content Log cleanup (2026-12-04, Bedrock 1.26.65)

Deploy first (`.\mods status` in sync); leave and re-enter the world.

1. Content Log on, Core + Villagers only: no `vm:machine_*` "does not exist in the registry" lines, no "not being used by a block".
2. Core + all four packs: no new warnings.
3. Core alone: exactly the one documented `vm:machine` "not being used by a block" line.
4. Place, mine, walk, jump and hit a machine: iron sounds; a note block on top plays the iron xylophone.
5. Break a plain and an upgraded machine base, land on top: particles look as before (panel colours, gold specks).
6. Existing world with plain and upgraded machines: they show, trade, upgrade, break cleanly (no orphan trader); the icon still shows the profession panel.
