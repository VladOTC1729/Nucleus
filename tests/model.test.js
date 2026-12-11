const { test } = require('node:test');
const assert = require('node:assert/strict');
const m = require('../src/model');
test('timer timestamp and pause', () => {
    assert.equal(m.remaining({ ends: 2000, left: 60 }, 1000), 1);
    assert.equal(m.remaining({ ends: 2000, left: 60 }, 3000), 0);
    assert.equal(m.remaining({ ends: 0, left: 60 }, 3000), 60);
    assert.equal(m.fmt(1500), '25:00');
});
test('quiet hours across midnight', () => {
    assert.equal(m.quiet(23, 22, 8), true);
    assert.equal(m.quiet(7, 22, 8), true);
    assert.equal(m.quiet(12, 22, 8), false);
    assert.equal(m.quiet(12, 12, 12), false);
});
test('tasks auto mapping and statuses', () => {
    assert.deepEqual(m.parseTasks([
        ['ID', 'Título', 'Estado', 'Fecha límite'],
        ['T1', 'Estudiar', 'Completada', '2026-11-30'],
        ['T2', 'Escribir', 'Pendiente', ''],
        ['T3', '', 'Pendiente', '']
    ]), [
        { id: 'T1', title: 'Estudiar', done: true, status: 'Completada', due: '2026-11-30' },
        { id: 'T2', title: 'Escribir', done: false, status: 'Pendiente', due: '' }
    ]);
});
test('custom columns and unknown title', () => {
    assert.equal(m.parseTasks([['Work', 'Flag'], ['Build', 'TRUE']], { title: 'Work', status: 'Flag' })[0].done, true);
    assert.throws(() => m.parseTasks([['Unknown'], ['x']]));
});
test('daily history uses local date', () => assert.equal(m.dayKey(new Date(2026, 10, 27, 1)), '2026-11-27'));
