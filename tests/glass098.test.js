const test = require('node:test'), assert = require('node:assert/strict'), I = require('../src/island-state');
const rect = { left: 100, right: 220, top: 14, bottom: 68 };
const run = (s, now, extra = {}) => I.glassStep(s, {
    now,
    stage: 'tab',
    x: 400,
    y: 200,
    rect,
    ...extra
});
test('passive glass waits, then fades and immediately restores on approach', () => {
    let s = run({}, 0);
    s = run(s, 1199);
    assert.equal(s.passive, false);
    s = run(s, 1200);
    assert.equal(s.passive, true);
    s = run(s, 1201, { x: 240, y: 75 });
    assert.deepEqual(s, { awaySince: null, passive: false });
});
test('quick and full panels never passive; settings can disable effect', () => {
    for (const opt of [{ stage: 'full' }, { stage: 'quick' }, { enabled: false }])
        assert.deepEqual(run({ awaySince: 0, passive: true }, 2000, opt), { awaySince: null, passive: false });
});
test('near outside bounds restores appearance without changing expansion state', () => {
    assert.equal(run({ awaySince: 0 }, 2000, { x: 70, y: 40 }).passive, false);
    assert.equal(run({ awaySince: 0 }, 2000, { x: 67, y: 40 }).passive, true);
    assert.equal(I.initial().stage, 'tab');
});
test('existing profiles default to passive glass enabled', () => {
    assert.equal(require('../src/model').defaults().settings.passiveGlass, true);
});
