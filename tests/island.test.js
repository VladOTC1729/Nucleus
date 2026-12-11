const test = require('node:test'), assert = require('node:assert/strict'), I = require('../src/island-state');
const step = (s, now, inside = true, extra = {}) => I.step(s, { now, inside, ...extra });
test('tab to peek then full after two dwell thresholds', () => {
    let s = step(I.initial(), 0);
    s = step(s, 159);
    assert.equal(s.stage, 'tab');
    s = step(s, 160);
    assert.equal(s.stage, 'peek');
    s = step(s, 170);
    s = step(s, 1119);
    assert.equal(s.stage, 'peek');
    s = step(s, 1120);
    assert.equal(s.stage, 'full');
});
test('outside collapses after grace; pinned stays open', () => {
    let s = I.force(I.initial(), 'full');
    s = step(s, 0, false);
    assert.equal(step(s, 649, false).stage, 'full');
    assert.equal(step(s, 650, false, { pinned: true }).stage, 'full');
    assert.equal(step(s, 650, false).stage, 'tab');
});
test('close does not reopen until pointer leaves', () => {
    let s = I.force(I.initial(), 'tab', true);
    s = step(s, 1000);
    assert.equal(s.blocked, true);
    s = step(s, 1100, false);
    assert.equal(s.blocked, false);
    s = step(s, 1200);
    assert.equal(step(s, 1360).stage, 'peek');
});
test('controls and disabled hover prevent automatic full opening', () => {
    let s = I.force(I.initial(), 'peek');
    s = step(s, 0);
    s = step(s, 1000, true, { trigger: false });
    assert.equal(s.stage, 'peek');
    assert.equal(s.since, null);
    s = step(s, 2000, true, { hover: false });
    assert.equal(s.stage, 'peek');
});
