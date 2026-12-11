'use strict';
const MAX = 8 * 1024 * 1024;

function bridgeConfig(o) {
    let u;
    try {
        u = new URL(String(o.url || '').trim());
    }
    catch {
        throw Error('Pega la URL /exec de tu aplicación web de Apps Script.');
    }
    if (u.protocol !== 'https:' || u.hostname !== 'script.google.com' || u.port || u.username || u.password || u.search || u.hash || !/^\/macros\/s\/[\w-]+\/exec$/.test(u.pathname))
        throw Error('Usa la URL HTTPS de implementación /exec, no /dev ni la URL del editor.');
    const calendarId = String(o.calendarId || '').trim(), token = String(o.token || '').trim();
    if (!calendarId || calendarId.length > 512 || /\s|:\/\//.test(calendarId))
        throw Error('Introduce el ID del calendario (no una URL).');
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(token))
        throw Error('La clave del puente debe tener entre 32 y 128 caracteres seguros.');
    return { url: u.href, calendarId, token };
}

async function bridgeRequest(config, action, payload = {}, fetcher = fetch) {
    const c = bridgeConfig(config), signal = AbortSignal.timeout(25000);
    let r;
    try {
        r = await fetcher(c.url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action, calendarId: c.calendarId, token: c.token, ...payload }),
            redirect: 'manual',
            signal
        });
        if ([301, 302, 303].includes(r.status)) {
            const u = new URL(r.headers.get('location'), c.url);
            if (u.protocol !== 'https:' || u.hostname !== 'script.googleusercontent.com' || u.port || u.username || u.password)
                throw Error('redirect');
            r = await fetcher(u.href, { method: 'GET', redirect: 'error', signal });
        }
    }
    catch {
        throw Error('No se pudo contactar el puente de Apps Script. Revisa la conexión y la implementación /exec.');
    }
    if (!r.ok)
        throw Error(`Apps Script respondió HTTP ${r.status}. Revisa la implementación y los permisos.`);
    let data;
    try {
        let n = 0, parts = [];
        for await (const chunk of r.body) {
            n += chunk.length;
            if (n > MAX)
                throw Error('size');
            parts.push(Buffer.from(chunk));
        }
        data = JSON.parse(Buffer.concat(parts).toString('utf8'));
    }
    catch {
        throw Error('El puente no devolvió JSON válido. Revisa la implementación y el acceso de la aplicación web.');
    }
    if (data?.ok !== true) {
        const msgs = {
            AUTH: 'Clave incorrecta o puente sin configurar.',
            CALENDAR: 'El ID no está autorizado o la cuenta no puede acceder al calendario.',
            WRITE_DISABLED: 'La creación está desactivada en el puente.',
            TASK_DISABLED: 'Google Tasks no está habilitado en el puente.',
            TASK_LIST: 'La lista de tareas no está autorizada.',
            INVALID: 'Datos de evento o intervalo inválidos.',
            FAILED: 'Apps Script no pudo completar la operación. Revisa permisos y ejecuciones.'
        };
        throw Error(msgs[data?.code] || 'El puente rechazó la solicitud.');
    }
    return data;
}

async function bridgeSync(config, now = new Date(), fetcher = fetch) {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const r = await bridgeRequest(config, 'list', { start: start.toISOString(), end: end.toISOString() }, fetcher);
    if (!Array.isArray(r.events))
        throw Error('El puente no devolvió eventos válidos.');
    const events = r.events.slice(0, 2000).filter(e => e && typeof e.id === 'string' && typeof e.title === 'string' && Number.isFinite(Date.parse(e.start)) && Number.isFinite(Date.parse(e.end))).map(e => ({ id: e.id, title: e.title.slice(0, 1000), start: e.start, end: e.end, allDay: e.allDay === true })).sort((a, b) => a.start.localeCompare(b.start));
    return {
        events,
        warnings: r.truncated ? ['Se alcanzó el límite de eventos.'] : [],
        writable: r.writable === true,
        taskWrite: r.taskWrite === true
    };
}
module.exports = { bridgeConfig, bridgeRequest, bridgeSync };
