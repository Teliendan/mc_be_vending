// WORKAROUND (docs/workarounds.md "Crouch placement on vending heads"): no entity-use-to-block-use passthrough and no per-player selection box (API 2.12).
// Temporarily expose the head as a native placement target. The block owns the
// collision/attachment surface; Minecraft owns placement, orientation and costs.
const MACHINE = "tel_vending:machine_";
const TRADER = "tel_vending:trader_";
const FAMILY = "tel_vending_trader";
const REACH = 6;

// Creative flight can use the Sneak control to descend without the ordinary
// crouching posture. Keep posture for touch/toggle controls and read the input
// as well so the same control bypasses trading while flying.
export function hasSneakIntent(player) {
    return player.isSneaking || player.inputInfo.getButtonState("Sneak") === "Pressed";
}

function loadedBlock(dimension, location) {
    try {
        return dimension.getBlock(location);
    } catch (error) {
        if (error.name === "LocationInUnloadedChunkError" || error.name === "LocationOutOfWorldBoundariesError") return undefined;
        throw error;
    }
}

export function rayBoxEntry(origin, direction, corner, reach = REACH) {
    let near = 0;
    let far = reach;
    for (const axis of ["x", "y", "z"]) {
        const delta = direction[axis];
        if (Math.abs(delta) < 1e-8) {
            if (origin[axis] < corner[axis] || origin[axis] > corner[axis] + 1) return undefined;
            continue;
        }
        const a = (corner[axis] - origin[axis]) / delta;
        const b = (corner[axis] + 1 - origin[axis]) / delta;
        near = Math.max(near, Math.min(a, b));
        far = Math.min(far, Math.max(a, b));
        if (near > far) return undefined;
    }
    return near;
}

function traderHead(trader) {
    const location = trader.location;
    const block = loadedBlock(trader.dimension, {
        x: Math.floor(location.x), y: Math.floor(location.y), z: Math.floor(location.z),
    });
    if (!block || block.typeId !== MACHINE + trader.typeId.slice(TRADER.length)) return undefined;
    return block.permutation.getState("tel_vending:half") === 1 ? block : undefined;
}

function aimedHead(player) {
    const origin = player.getHeadLocation();
    const direction = player.getViewDirection();
    let nearest;
    let nearestDistance = REACH + 1;
    // Test the whole head, including its edges, while it is unselectable. This
    // also works once its full selection box hides the small trader hitbox.
    for (const trader of player.dimension.getEntities({ location: origin, maxDistance: REACH + 2, families: [FAMILY] })) {
        const head = traderHead(trader);
        if (!head) continue;
        const distance = rayBoxEntry(origin, direction, head.location);
        if (distance !== undefined && distance < nearestDistance) {
            nearest = head;
            nearestDistance = distance;
        }
    }
    if (!nearest) return undefined;
    // Keep vanilla raycast shape/occlusion handling: do not select a machine
    // through a wall or an intervening full/partial block.
    const hit = player.getBlockFromViewDirection({ maxDistance: REACH, includeLiquidBlocks: true });
    if (hit) {
        const b = hit.block.location;
        const f = hit.faceLocation;
        const distance = Math.hypot(b.x + f.x - origin.x, b.y + f.y - origin.y, b.z + f.z - origin.z);
        if (distance + 1e-5 < nearestDistance) return undefined;
    }
    return nearest;
}

function headKey(block) {
    const { x, y, z } = block.location;
    return `${block.dimension.id}:${x},${y},${z}`;
}

function setBuildMode(block, enabled) {
    if (!block || !block.typeId.startsWith(MACHINE) || block.permutation.getState("tel_vending:half") !== 1) return;
    if (block.permutation.getState("tel_vending:build_mode") === enabled) return;
    block.setPermutation(block.permutation.withState("tel_vending:build_mode", enabled));
}

export function createBuildModeController(world) {
    const active = new Map();
    return {
        resetTrader(trader) {
            const head = traderHead(trader);
            if (head) setBuildMode(head, false);
        },
        update() {
            const desired = new Map();
            const standing = [];
            for (const player of world.getAllPlayers()) {
                if (!hasSneakIntent(player)) { standing.push(player); continue; }
                const head = aimedHead(player);
                if (head) desired.set(headKey(head), head);
            }
            // Selection boxes are shared world state. A standing player aiming
            // at the same head keeps trade access; building resumes afterwards.
            // Standing aim matters only for a head a builder wants, so with
            // nobody crouching no player runs the entity query.
            if (desired.size) {
                for (const player of standing) {
                    const head = aimedHead(player);
                    if (head) desired.delete(headKey(head));
                }
            }
            for (const [key, previous] of active) {
                if (desired.has(key)) continue;
                const block = loadedBlock(previous.dimension, previous.location);
                if (!block) continue; // restore when the chunk is available again
                setBuildMode(block, false);
                active.delete(key);
            }
            for (const [key, head] of desired) {
                setBuildMode(head, true);
                active.set(key, { dimension: head.dimension, location: { ...head.location } });
            }
        },
    };
}
