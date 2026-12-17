import { message } from "./messages.js";
import { world, system, BlockPermutation } from "@minecraft/server";
import { createBuildModeController, hasSneakIntent } from "./build_mode.js";

// ---------------------------------------------------------------------------
// Vending machine: block + hidden trader
//
// A machine is one custom block occupying two positions -- tel_vending:half 0 (solid,
// selectable, breakable) and tel_vending:half 1 (solid, normally selection_box:false so
// clicks reach the trader; selectable while crouching to build against it) --
// with an invisible tel_vending:trader_<prof> entity
// standing inside the upper half. The entity owns the trade table; the block
// owns collision, placement and breaking.
//
// Progression is ENGINE-owned. The trader levels itself from the five tiers in
// its trade table, exactly like a villager. Script never reads or writes a
// tier -- it cannot.
// ---------------------------------------------------------------------------

const BLOCK_PREFIX = "tel_vending:machine_";
const TRADER_PREFIX = "tel_vending:trader_";
const TRADER_FAMILY = "tel_vending_trader";
const buildMode = createBuildModeController(world);

world.afterEvents.worldLoad.subscribe(() => {
    for (const id of ["overworld", "nether", "the_end"]) {
        for (const trader of world.getDimension(id).getEntities({ families: [TRADER_FAMILY] })) buildMode.resetTrader(trader);
    }
    system.runInterval(() => buildMode.update(), 1);
});

// Suppress trading during the tick in which crouching starts, before the
// selectable head state reaches the client. Subsequent use is native placement.
world.beforeEvents.playerInteractWithEntity.subscribe((event) => {
    if (event.target.typeId.startsWith(TRADER_PREFIX) && hasSneakIntent(event.player)) event.cancel = true;
});

function professionOf(blockTypeId) {
    return blockTypeId.substring(BLOCK_PREFIX.length);
}

// The trader stands at the centre of the UPPER half.
function traderSpot(baseBlock) {
    const l = baseBlock.location;
    return { x: l.x + 0.5, y: l.y + 1, z: l.z + 0.5 };
}

// The trader is hidden by an empty model, but the engine still draws a mob's
// ground shadow under it. Invisibility is the one thing that removes that
// shadow; it does not affect trading. The effect is re-applied every time the
// entity loads, so it never runs out on an old machine.
const INVISIBLE_TICKS = 20000000;

function hideShadow(trader) {
    trader.addEffect("invisibility", INVISIBLE_TICKS, { showParticles: false });
}

world.afterEvents.entityLoad.subscribe(({ entity }) => {
    if (!entity.typeId.startsWith(TRADER_PREFIX)) return;
    // Owner decision: a trader whose block is not its machine's head is an
    // orphan. Only a block actually read can condemn it.
    const l = entity.location;
    const head = entity.dimension.getBlock({ x: Math.floor(l.x), y: Math.floor(l.y), z: Math.floor(l.z) });
    if (!head) return;
    if (head.typeId !== BLOCK_PREFIX + entity.typeId.slice(TRADER_PREFIX.length) || head.permutation.getState("tel_vending:half") !== 1) {
        entity.remove();
        return;
    }
    hideShadow(entity);
    buildMode.resetTrader(entity);
});

// The upgraded look (gold + emerald corners) is a block state on both halves.
// It is only ever set, never cleared: breaking the machine removes it anyway.
function showUpgraded(head) {
    for (const block of [head.below(), head]) {
        if (block.typeId !== head.typeId || block.permutation.getState("tel_vending:upgraded") === true) continue;
        block.setPermutation(block.permutation.withState("tel_vending:upgraded", true));
    }
}

// Machine headroom: the upper block, unless the base is at the build ceiling.
function blockAbove(block) {
    try {
        return block.above();
    } catch (error) {
        if (error.name === "LocationOutOfWorldBoundariesError") return undefined;
        throw error;
    }
}

// Native placement checks the base cell; this checks the upper cell. It must be
// air (owner policy) with no actor standing in it.
function headroom(base) {
    const head = blockAbove(base);
    if (!head?.isAir) return undefined;
    const blocked = base.dimension.getEntities({ location: head.location, volume: { x: 1, y: 1, z: 1 } })
        // Hidden traders belong to solid machine heads. A neighbouring trader can
        // appear in this volume query; its owning block already enforces space.
        .some(entity => !entity.typeId.startsWith(TRADER_PREFIX) &&
            entity.typeId !== "minecraft:item" && entity.typeId !== "minecraft:xp_orb" &&
            !entity.getComponent("minecraft:projectile") &&
            !(entity.typeId === "minecraft:player" && entity.getGameMode() === "Spectator"));
    return blocked ? undefined : head;
}

// Scripted arm swing (RP animations/swing.animation.json): the engine does not swing for a custom item's onUseOn. Others and
// F5 see it, the player's own first-person view does not (bedrock-scripting arm-swing.md).
const SWING = "animation.tel_vending.swing";
const SWING_OPTIONS = { controller: "tel_vending.swing", stopExpression: "query.all_animations_finished", blendOutTime: 0 };

// One-off burst of green villager sparkles over the whole machine.
function sparkle(baseBlock) {
    const l = baseBlock.location;
    for (let i = 0; i < 24; i++) {
        const spot = { x: l.x + Math.random(), y: l.y + Math.random() * 2.2, z: l.z + Math.random() };
        baseBlock.dimension.spawnParticle("minecraft:villager_happy", spot);
    }
}

function tradersAt(dimension, baseBlock, profession) {
    // Traders have no movement/physics components. A neighbouring machine can
    // be one block away: search 0.1 around the trader spot.
    return dimension.getEntities({
        type: TRADER_PREFIX + profession,
        location: traderSpot(baseBlock),
        maxDistance: 0.1,
    });
}

// --- placement: raise the upper half and spawn the trader ------------------
// tel_vending:machine beforeOnPlayerPlace already cancelled placement without headroom
// in this tick, and an item always places the base (tel_vending:half 0).
world.afterEvents.playerPlaceBlock.subscribe(({ block }) => {
    if (!block.typeId.startsWith(BLOCK_PREFIX)) return;
    block.above().setPermutation(BlockPermutation.resolve(block.typeId, { "tel_vending:half": 1 }));
    hideShadow(block.dimension.spawnEntity(TRADER_PREFIX + professionOf(block.typeId), traderSpot(block)));
});

// --- destruction: the block's onBreak, deferred one tick --------------------
function removeMachine(dimension, location, oldPermutation, { dropBase }) {
    const typeId = oldPermutation.type.id;
    const half = oldPermutation.getState("tel_vending:half");
    const base = { location: { ...location, y: location.y - half } };
    const counterpartLocation = { ...location, y: location.y + (half === 0 ? 1 : -1) };
    try {
        // A preceding handler may already have placed another machine here.
        // Its trader belongs to the new machine, not to this destruction event.
        const current = dimension.getBlock(location);
        if (current?.typeId.startsWith(BLOCK_PREFIX)) return;
        const counterpart = dimension.getBlock(counterpartLocation);
        if (counterpart?.typeId === typeId && counterpart.permutation.getState("tel_vending:half") === 1 - half) {
            if (half === 1 && dropBase) {
                // The upper half has no loot. Its surviving base falls as a
                // native support-loss drop, outside the original blast context.
                const { x, y, z } = counterpartLocation;
                dimension.runCommand(`setblock ${x} ${y} ${z} air destroy`);
            } else {
                counterpart.setType("minecraft:air");
            }
        }
    } catch (error) {
        if (error.name !== "LocationInUnloadedChunkError" && error.name !== "LocationOutOfWorldBoundariesError") throw error;
    }
    for (const trader of tradersAt(dimension, base, professionOf(typeId))) {
        trader.remove();
    }
}

// --- custom components -----------------------------------------------------
system.beforeEvents.startup.subscribe((init) => {
    init.blockComponentRegistry.registerCustomComponent("tel_vending:machine", {
        beforeOnPlayerPlace(event) {
            if (!headroom(event.block)) event.cancel = true;
        },
        // Every destruction of either half: player, explosion, `setblock`/`fill ... destroy`.
        // Deferred one tick: native destruction (also of the other half in the same blast or
        // fill) finishes first, and nothing is read from the event's block afterwards.
        onBreak(event) {
            const dimension = event.dimension;
            const location = { ...event.block.location };
            const oldPermutation = event.brokenBlockPermutation;
            // Survival cannot mine the head; only a Creative player breaks it, and Creative
            // breaks never refund. Any other cause of head loss drops the base natively.
            const dropBase = event.entitySource?.typeId !== "minecraft:player";
            system.run(() => removeMachine(dimension, location, oldPermutation, { dropBase }));
        },
    });
    init.itemComponentRegistry.registerCustomComponent("tel_vending:upgrade_kit", {
        // Right-click the base with it. One kit per machine. The flag is the tel_vending:upgraded
        // block state of both halves, so it travels with the machine and dies with it.
        // Custom item onUseOn is privileged: finish in this callback.
        onUseOn(event) {
            const block = event.block;
            const player = event.source;
            // Only the base: the head is selectable only while building against it.
            if (!block.typeId.startsWith(BLOCK_PREFIX) || block.permutation.getState("tel_vending:half") !== 0) return;
            const head = block.above();
            const trader = tradersAt(block.dimension, block, professionOf(block.typeId))[0];
            if (!trader) return;

            if (block.permutation.getState("tel_vending:upgraded") === true) {
                player.sendMessage(message("upgraded"));
                return;
            }

            trader.triggerEvent("tel_vending:apply_upgrade");
            // The kit is the used item; it does not stack and has no off-hand use.
            if (player.getGameMode() !== "Creative") player.getComponent("minecraft:equippable").setEquipment("Mainhand");
            showUpgraded(head);
            sparkle(block);
            block.dimension.playSound("random.anvil_use", traderSpot(block), { volume: 0.8, pitch: 1.2 });
            player.sendMessage(message("upgrade"));
            player.playAnimation(SWING, SWING_OPTIONS);
        },
    });
});
