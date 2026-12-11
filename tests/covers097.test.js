const test = require('node:test'), assert = require('node:assert/strict'), { covers, forTrack } = require('../src/cover-art');
test('12 original unique vector covers are embedded locally', () => {
    assert.equal(covers.length, 12);
    assert.equal(new Set(covers.map(c => c.uri)).size, 12);
    for (const c of covers) {
        assert.match(c.uri, /^data:image\/svg\+xml,/);
        const svg = decodeURIComponent(c.uri.split(',')[1]);
        assert.match(svg, /<svg/);
        assert.doesNotMatch(svg, /<script|<image|<foreignObject/);
    }
});
test('same track has stable art; multiple tracks yield varied covers', () => {
    const t = { title: 'Quiet Morning', artist: 'Nucleus' };
    assert.equal(forTrack(t), forTrack({ ...t }));
    assert.ok(new Set(Array.from({ length: 100 }, (_, i) => forTrack({ title: 'Track ' + i }).name)).size >= 10);
});
