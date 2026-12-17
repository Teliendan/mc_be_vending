import assert from 'node:assert/strict';
import test from 'node:test';
import {runtime, scene} from './support/runtime.mjs';

test('upgrade and one kit payment finish synchronously on the same trader', async () => {
    const r = await runtime(), s = scene(), m = s.machine();
    r.components.item['tel_vending:upgrade_kit'].onUseOn({block: m.base, source: s.player});
    assert.equal(r.deferred.length, 0);
    assert.equal(s.held, undefined);
    assert.equal(s.actors.length, 1);
    assert.deepEqual(s.events, ['tel_vending:apply_upgrade']);
    for (const block of [m.base, m.head]) assert.equal(block.permutation.getState('tel_vending:upgraded'), true);
    s.held = {typeId: 'tel_vending:upgrade_kit', amount: 1};
    r.components.item['tel_vending:upgrade_kit'].onUseOn({block: m.base, source: s.player});
    assert.equal(s.held.amount, 1);
    assert.equal(s.events.length, 1);
    assert.deepEqual(s.swings, ['animation.tel_vending.swing'], 'one swing for the upgrade, none for the refused second kit');
});
test('Creative does not consume a kit', async () => {
    const r = await runtime(), s = scene({mode: 'Creative'}), m = s.machine();
    r.components.item['tel_vending:upgrade_kit'].onUseOn({block: m.base, source: s.player});
    assert.equal(s.held.amount, 1);
    assert.equal(m.base.permutation.getState('tel_vending:upgraded'), true);
});
test('using the kit on the upper half does not upgrade', async () => {
    const r = await runtime(), s = scene(), m = s.machine();
    r.components.item['tel_vending:upgrade_kit'].onUseOn({block: m.head, source: s.player});
    assert.equal(s.events.length, 0); assert.equal(s.held.amount, 1);
});
test('a loaded trader without its machine block is removed', async () => {
    const r = await runtime(), s = scene(), m = s.machine();
    m.head.setType('minecraft:air');
    r.callbacks.entityLoad({entity: m.trader});
    assert.equal(m.trader.isValid, false);
});
