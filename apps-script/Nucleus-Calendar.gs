/** Nucleus 0.6 · Puente personal. No expone datos por GET. */

function setupNucleus() {
    const p = PropertiesService.getScriptProperties();
    if (!p.getProperty('NUCLEUS_TOKEN'))
        p.setProperty('NUCLEUS_TOKEN', Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''));
    if (!p.getProperty('ALLOWED_CALENDARS'))
        p.setProperty('ALLOWED_CALENDARS', CalendarApp.getDefaultCalendar().getId());
    if (!p.getProperty('ENABLE_CREATE'))
        p.setProperty('ENABLE_CREATE', 'false');
    if (!p.getProperty('ENABLE_TASKS'))
        p.setProperty('ENABLE_TASKS', 'false');
    if (!p.getProperty('ALLOWED_TASK_LISTS'))
        p.setProperty('ALLOWED_TASK_LISTS', '');
}

function authorizeNucleusTasks() {
    const r = Tasks.Tasklists.list({ maxResults: 100 });
    for (const l of (r.items || []))
        console.log(l.title + ' : ' + l.id);
}

function output_(o) {
    return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function equals_(a, b) {
    a = String(a || '');
    b = String(b || '');
    let d = a.length ^ b.length;
    for (let i = 0; i < Math.max(a.length, b.length); i++)
        d |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return d === 0;
}

function doGet() {
    return output_({ ok: false, code: 'AUTH' });
}

function doPost(e) {
    try {
        const raw = e && e.postData && e.postData.contents;
        if (!raw || raw.length > 8192)
            return output_({ ok: false, code: 'INVALID' });
        const q = JSON.parse(raw), p = PropertiesService.getScriptProperties(), token = p.getProperty('NUCLEUS_TOKEN');
        if (!token || token.length < 32 || !equals_(q.token, token))
            return output_({ ok: false, code: 'AUTH' });
        const ids = (p.getProperty('ALLOWED_CALENDARS') || '').split(/[\n,]/).map(x => x.trim()).filter(Boolean);
        if (!ids.includes(q.calendarId))
            return output_({ ok: false, code: 'CALENDAR' });
        const cal = CalendarApp.getCalendarById(q.calendarId);
        if (!cal)
            return output_({ ok: false, code: 'CALENDAR' });
        const writable = p.getProperty('ENABLE_CREATE') === 'true';
        const taskWrite = p.getProperty('ENABLE_TASKS') === 'true';
        if (q.action === 'taskLists' || q.action === 'createTask') {
            if (!taskWrite || typeof Tasks === 'undefined')
                return output_({ ok: false, code: 'TASK_DISABLED' });
            const allowed = (p.getProperty('ALLOWED_TASK_LISTS') || '').split(/[\n,]/).map(x => x.trim()).filter(Boolean);
            if (q.action === 'taskLists') {
                let page, lists = [];
                do {
                    const r = Tasks.Tasklists.list({ maxResults: 100, ...(page ? { pageToken: page } : {}) });
                    lists = lists.concat((r.items || []).filter(l => allowed.includes(l.id)).map(l => ({ id: l.id, title: l.title })));
                    page = r.nextPageToken;
                } while (page && lists.length < 2000);
                return output_({ ok: true, lists });
            }
            if (!allowed.includes(q.list))
                return output_({ ok: false, code: 'TASK_LIST' });
            const title = typeof q.title === 'string' ? q.title.trim() : '';
            const due = typeof q.due === 'string' ? q.due : '';
            if (!title || title.length > 140 || due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(+new Date(due)) || new Date(due).toISOString().slice(0, 10) !== due))
                return output_({ ok: false, code: 'INVALID' });
            const task = Tasks.Tasks.insert({ title, ...(due ? { due: due + 'T00:00:00.000Z' } : {}) }, q.list);
            return output_({ ok: true, id: task.id });
        }
        const start = new Date(q.start), end = new Date(q.end);
        if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start || end - start > 8 * 86400000)
            return output_({ ok: false, code: 'INVALID' });
        if (q.action === 'list') {
            const found = cal.getEvents(start, end), tz = cal.getTimeZone();
            const events = found.slice(0, 2000).map(ev => {
                const a = ev.getStartTime(), b = ev.getEndTime(), allDay = ev.isAllDayEvent();
                return {
                    id: ev.getId() + ':' + a.toISOString(),
                    title: ev.getTitle() || 'Sin título',
                    start: allDay ? Utilities.formatDate(a, tz, 'yyyy-MM-dd') : a.toISOString(),
                    end: allDay ? Utilities.formatDate(b, tz, 'yyyy-MM-dd') : b.toISOString(),
                    allDay
                };
            });
            return output_({ ok: true, events, writable, taskWrite, truncated: found.length > 2000 });
        }
        if (q.action === 'create') {
            if (!writable)
                return output_({ ok: false, code: 'WRITE_DISABLED' });
            const title = typeof q.title === 'string' ? q.title.trim() : '';
            if (!title || title.length > 140 || end - start > 7 * 86400000)
                return output_({ ok: false, code: 'INVALID' });
            const ev = cal.createEvent(title, start, end);
            return output_({ ok: true, id: ev.getId() });
        }
        return output_({ ok: false, code: 'INVALID' });
    }
    catch (err) {
        return output_({ ok: false, code: 'FAILED' });
    }
}
