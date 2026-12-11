const test = require('node:test'), assert = require('node:assert/strict');
const { bridgeConfig, bridgeRequest, bridgeSync } = require('../src/calendar-bridge');
const { feedUrl, download } = require('../src/calendars');
const c = {
    url: 'https://script.google.com/macros/s/abc123/exec',
    calendarId: 'x@gmail.com',
    token: 'a'.repeat(64)
};
test('Google URL diagnosis rejects view links and accepts private ICS', () => {
    assert.throws(() => feedUrl('x@gmail.com'), /ID/);
    assert.throws(() => feedUrl('https://calendar.google.com/calendar/embed?src=x'), /no es iCal/);
    assert.equal(feedUrl('https://calendar.google.com/calendar/ical/x%40gmail.com/private-key/basic.ics'), 'https://calendar.google.com/calendar/ical/x%40gmail.com/private-key/basic.ics');
});
test('404 and HTML diagnostics do not disclose URL', async () => {
    const u = 'https://calendar.google.com/calendar/ical/x/private-SECRET/basic.ics';
    await assert.rejects(download(u, async () => new Response('', { status: 404 })), e => /404.*Dirección secreta/.test(e.message) && !e.message.includes('SECRET'));
    await assert.rejects(download(u, async () => new Response('<html>Login</html>')), /no contiene iCalendar/);
});
test('bridge validates endpoint and token', () => {
    assert.deepEqual(bridgeConfig(c), c);
    for (const url of [
        'https://evil.test/macros/s/x/exec',
        'https://script.google.com/macros/s/x/dev',
        'https://script.google.com/macros/s/x/exec?token=hi'
    ])
        assert.throws(() => bridgeConfig({ ...c, url }));
    assert.throws(() => bridgeConfig({ ...c, token: 'short' }));
});
test('bridge token goes only to script in POST and redirect drops body', async () => {
    let n = 0;
    const r = await bridgeSync(c, new Date('2026-11-27T12:00:00Z'), async (url, opts) => {
        n++;
        if (n === 1) {
            assert.equal(opts.method, 'POST');
            assert.equal(JSON.parse(opts.body).token, c.token);
            return new Response('', {
                status: 302,
                headers: { location: 'https://script.googleusercontent.com/macros/echo?user_content_key=abc' }
            });
        }
        assert.equal(opts.method, 'GET');
        assert.equal(opts.body, undefined);
        return Response.json({
            ok: true,
            writable: true,
            events: [{ id: '1', title: 'Evento', start: '2026-11-27', end: '2026-11-28', allDay: true }]
        });
    });
    assert.equal(n, 2);
    assert.equal(r.events[0].allDay, true);
    assert.equal(r.writable, true);
});
test('bridge refuses unsafe redirect and redacts token', async () => {
    await assert.rejects(bridgeRequest(c, 'list', {}, async () => new Response('', { status: 302, headers: { location: 'https://evil.test' } })), e => !e.message.includes(c.token));
    await assert.rejects(bridgeRequest(c, 'list', {}, async () => Response.json({ ok: false, code: 'AUTH' })), /Clave incorrecta/);
});
test('Apps Script rejects unauthorized IDs, never exposes GET data, defaults to read-only', () => {
    const vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
    const props = { NUCLEUS_TOKEN: c.token, ALLOWED_CALENDARS: c.calendarId, ENABLE_CREATE: 'false' };
    let accesses = 0, creates = 0;
    const cal = {
        getEvents: () => [],
        getTimeZone: () => 'UTC',
        createEvent: () => {
            creates++;
            return { getId: () => 'created' };
        }
    };
    const ctx = vm.createContext({
        PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] }) },
        ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
        CalendarApp: { getCalendarById: () => {
                accesses++;
                return cal;
            } }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Nucleus-Calendar.gs'), 'utf8'), ctx);
    const req = (over = {}) => ctx.doPost({
        postData: {
            contents: JSON.stringify({ ...c, action: 'list', start: '2026-11-27T12:00:00Z', end: '2026-11-28T12:00:00Z', ...over })
        }
    });
    assert.equal(ctx.doGet().code, 'AUTH');
    assert.equal(req({ token: 'bad' }).code, 'AUTH');
    assert.equal(req({ calendarId: 'unlisted' }).code, 'CALENDAR');
    assert.equal(accesses, 0);
    assert.equal(req().ok, true);
    assert.equal(req({ action: 'create', title: 'Test' }).code, 'WRITE_DISABLED');
    assert.equal(creates, 0);
    props.ENABLE_CREATE = 'true';
    assert.equal(req({ action: 'create', title: 'Test' }).ok, true);
    assert.equal(creates, 1);
});
