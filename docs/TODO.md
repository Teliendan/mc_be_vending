# Vending: status

Released 0.9.2 on Bedrock 1.26.70; no release blocker. Known issues: README "Known issues" and VANILLA_PARITY "Known limits",
"Trade screen hitch".

## Open in-game checks

| Check | How | Why still open |
|---|---|---|
| Destroy-mode commands | `/setblock <head or base> air destroy`: one item, rest gone. `/fill` over both halves `air destroy`: one item, trader gone. Plain `/setblock <head> air`, leave and re-enter: base stays, trader gone | never tested in game (offline tests pass) |
| Upgrade Kit swing | use a kit while a second player watches, and in F5 | unreleased change, offline only |
| Machines on a map | hold a map near machines: they show grey | unreleased change (`changes/map-colors.md`) |

## Later (owner)

- Maybe an in-game manual (guide item or form) explaining the modules and the Upgrade Kit; lower priority than Starstone's,
  since the trade screen explains itself.
