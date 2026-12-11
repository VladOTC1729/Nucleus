const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path');
const { Calendars, feedUrl, download, parseICS } = require('../src/calendars');
const Google = require('../src/google');
test('feed URLs normalize webcal and reject unsafe protocols / credentials', () => {
    assert.equal(feedUrl('webcal://example.org/cal.ics'), 'https://example.org/cal.ics');
    for (const u of ['file:///tmp/x', 'http://example.org', 'https://u:p@example.org'])
        assert.throws(() => feedUrl(u));
});
test('feed transport accepts HTTPS response, rejects errors and oversize', async () => {
    assert.equal(await download('https://example.org/cal', async () => new Response('BEGIN:VCALENDAR\nEND:VCALENDAR')), 'BEGIN:VCALENDAR\nEND:VCALENDAR');
    await assert.rejects(download('https://example.org/cal', async () => new Response('', { status: 403 })), /403/);
    await assert.rejects(download('https://example.org/cal', async () => new Response('', { headers: { 'content-length': String(9 * 1024 * 1024) } })), /grande/);
});
test('Google calendars list pagination and names', async () => {
    const g = new Google('', {}, {});
    let n = 0;
    g.get = async (u) => {
        n++;
        assert.equal(u.pathname, '/calendar/v3/users/me/calendarList');
        return n === 1 ? { items: [{ id: 'a', summary: 'Personal', primary: true }], nextPageToken: 'p2' } : { items: [{ id: 'b', summary: 'Work', summaryOverride: 'Trabajo' }, { id: 'd', deleted: true }] };
    };
    const items = await g.listCalendars();
    assert.deepEqual(items.map(c => c.name), ['Personal', 'Trabajo']);
    assert.equal(n, 2);
});
test('calendar accounts are isolated, persisted, and removable', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nucleus-cal-'));
    const safe = {
        isEncryptionAvailable: () => true,
        encryptString: s => Buffer.from(s),
        decryptString: b => b.toString()
    };
    try {
        const g = new Google(dir, safe, {});
        await g.init();
        g.config = { client_id: 'mock', client_secret: 'mock' };
        g.sync = async (o) => ({ events: [{ id: o.calendar }], errors: [] });
        const c = new Calendars(dir, safe, {}, g);
        await c.init();
        const status = await c.addAccount('Trabajo');
        const a = status.accounts[1];
        assert.equal(a.name, 'Trabajo');
        assert.equal(a.configured, true);
        c.client(a.id).sync = async (o) => ({ events: [{ id: 'other:' + o.calendar }], errors: [] });
        assert.deepEqual((await c.sync({ type: 'google', account: 'legacy', calendar: 'one' })).events, [{ id: 'one' }]);
        assert.deepEqual((await c.sync({ type: 'google', account: a.id, calendar: 'two' })).events, [{ id: 'other:two' }]);
        const c2 = new Calendars(dir, safe, {}, g);
        await c2.init();
        assert.equal(c2.status().accounts[1].name, 'Trabajo');
        await c2.removeAccount(a.id);
        assert.equal(c2.status().accounts.length, 1);
    }
    finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
});
let library;
test('ICS recurring and all-day events (requires npm install)', async (t) => {
    try {
        library = (await import('ical.js')).default;
    }
    catch (e) {
        t.skip('ical.js no instalado; ejecutar npm install en Windows');
        return;
    }
    const text = [
        'BEGIN:VCALENDAR',
        'VERSION:2.0',
        'PRODID:-//Nucleus//Test//ES',
        'BEGIN:VEVENT',
        'UID:a',
        'DTSTART;VALUE=DATE:20261127',
        'DTEND;VALUE=DATE:20261128',
        'SUMMARY:Todo el día',
        'END:VEVENT',
        'BEGIN:VEVENT',
        'UID:b',
        'DTSTART:20261127T120000Z',
        'DTEND:20261127T130000Z',
        'RRULE:FREQ=DAILY;COUNT=3',
        'SUMMARY:Reunión',
        'END:VEVENT',
        'END:VCALENDAR',
        ''
    ].join('\r\n');
    const r = await parseICS(text, new Date(2026, 10, 27, 0), library);
    assert.equal(r.events.filter(e => e.title === 'Reunión').length, 3);
    assert.equal(r.events.find(e => e.id.startsWith('a:')).allDay, true);
});
