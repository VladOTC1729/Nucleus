const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const Google = require('../src/google');
const { Calendars, feedUrl } = require('../src/calendars');
const EVENT = 'https://www.googleapis.com/auth/calendar.events', TASK = 'https://www.googleapis.com/auth/tasks';
test('OAuth requires new scopes; sends real event and task payloads to correct endpoints', async () => {
    const g = new Google('', {}, {});
    g.tokens = { scope: 'https://www.googleapis.com/auth/calendar.readonly' };
    await assert.rejects(g.createEvent('cal', {}), /Autoriza/);
    await assert.rejects(g.taskLists(), /Autoriza/);
    g.tokens.scope = EVENT + ' ' + TASK;
    let calls = [];
    g.get = async (u, b) => {
        calls.push([String(u), b]);
        return b ? { id: 'created' } : { items: [{ id: 'list', title: 'Mis tareas' }] };
    };
    assert.deepEqual(await g.taskLists(), [{ id: 'list', title: 'Mis tareas' }]);
    await g.createEvent('a@b', { title: 'Reunión', start: '2026-11-27T12:00:00Z', end: '2026-11-27T13:00:00Z' });
    await g.createTask('a/b', { title: 'Tarea', due: '2026-11-28' });
    assert.match(calls[1][0], /calendars\/a%40b\/events$/);
    assert.equal(calls[1][1].summary, 'Reunión');
    assert.match(calls[2][0], /lists\/a%2Fb\/tasks$/);
    assert.equal(calls[2][1].due, '2026-11-28T00:00:00.000Z');
});
test('active source validation prevents writing to ICS or unlisted calendars and lists', async () => {
    const g = {
        listCalendars: async () => [{ id: 'allowed', writable: true }, { id: 'read', writable: false }],
        createEvent: async () => ({ id: 'event' }),
        taskLists: async () => [{ id: 'list' }],
        createTask: async () => ({ id: 'task' })
    };
    const c = new Calendars('', {}, {}, g);
    const o = { title: 'Test', start: '2026-11-27T12:00:00Z', end: '2026-11-27T13:00:00Z' };
    await assert.rejects(c.createEvent({ ...o, selection: { type: 'ics', id: 'feed' } }), /solo lectura/);
    await assert.rejects(c.createEvent({ ...o, selection: { type: 'google', account: 'legacy', calendar: 'read' } }), /no permite/);
    assert.equal((await c.createEvent({ ...o, selection: { type: 'google', account: 'legacy', calendar: 'allowed' } })).id, 'event');
    const t = { selection: { type: 'google', account: 'legacy' }, title: 'Test', list: 'list', due: '2026-11-28' };
    await assert.rejects(c.createTask({ ...t, list: 'unknown' }), /no disponible/);
    await assert.rejects(c.createTask({ ...t, due: '2026-02-30' }), /inválidos/);
    assert.equal((await c.createTask(t)).id, 'task');
});
test('Apps Script Tasks requires flag, token, calendar and allowed list', () => {
    const props = {
        NUCLEUS_TOKEN: 'a'.repeat(64),
        ALLOWED_CALENDARS: 'x@gmail.com',
        ENABLE_TASKS: 'false',
        ALLOWED_TASK_LISTS: 'allowed'
    };
    let writes = 0;
    const ctx = vm.createContext({
        PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] }) },
        ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType: () => JSON.parse(s) }) },
        CalendarApp: { getCalendarById: () => ({}) },
        Tasks: {
            Tasklists: {
                list: () => ({ items: [{ id: 'allowed', title: 'Personal' }, { id: 'private', title: 'Other' }] })
            },
            Tasks: {
                insert: (data, list) => {
                    writes++;
                    assert.equal(list, 'allowed');
                    assert.equal(data.due, '2026-11-28T00:00:00.000Z');
                    return { id: 'task' };
                }
            }
        }
    });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Nucleus-Calendar.gs'), 'utf8'), ctx);
    const req = (x) => ctx.doPost({
        postData: { contents: JSON.stringify({ token: props.NUCLEUS_TOKEN, calendarId: 'x@gmail.com', ...x }) }
    });
    assert.equal(req({ action: 'taskLists' }).code, 'TASK_DISABLED');
    props.ENABLE_TASKS = 'true';
    assert.equal(req({ action: 'taskLists', token: 'bad' }).code, 'AUTH');
    assert.deepEqual(req({ action: 'taskLists' }).lists, [{ id: 'allowed', title: 'Personal' }]);
    assert.equal(req({ action: 'createTask', list: 'private', title: 'Task' }).code, 'TASK_LIST');
    assert.equal(req({ action: 'createTask', list: 'allowed', title: 'Task', due: '2026-11-28' }).id, 'task');
    assert.equal(writes, 1);
});
test('Apple webcal normalizes to HTTPS', () => assert.equal(feedUrl('webcal://p01-caldav.icloud.com/published/2/example'), 'https://p01-caldav.icloud.com/published/2/example'));
