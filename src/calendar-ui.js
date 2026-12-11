/* Calendar settings and source selection. Demo data never touches Google. */
const CAL_DEMO = !window.nucleus;
const calDemoList = [
    { id: 'demo-personal', name: 'Personal', type: 'demo' },
    { id: 'demo-work', name: 'Trabajo', type: 'demo' },
    { id: 'demo-study', name: 'Estudios', type: 'demo' }
];
let calStatus = { accounts: [], items: [], persistent: true }, calLists = {}, calBusy = false, calError = '', calReady = false, calMethod = '', calDraft = {};

function calInitState() {
    if (!state.settings.calendars)
        state.settings.calendars = {
            firstLaunch: true,
            active: CAL_DEMO ? { type: 'demo', id: 'demo-personal', name: 'Personal' } : state.events.length || state.settings.google.calendar !== 'primary' ? {
                type: 'google',
                account: 'legacy',
                calendar: state.settings.google.calendar,
                name: 'Google · calendario anterior'
            } : null,
            cache: {}
        };
    state.settings.calendars.cache ??= {};
    if (CAL_DEMO && state.settings.calendars.active?.type !== 'demo' && state.settings.calendars.active !== null)
        state.settings.calendars.active = null;
}

function calKey(s) {
    return !s ? '' : s.type === 'google' ? JSON.stringify(['google', s.account, s.calendar]) : JSON.stringify([s.type, s.id]);
}

function calActive() {
    return state.settings.calendars.active;
}

function calName() {
    return calActive()?.name || 'Sin calendario';
}

function calSources() {
    let out = CAL_DEMO ? calDemoList.map(x => ({ ...x })) : calStatus.items.map(x => ({ ...x }));
    for (const a of calStatus.accounts) {
        if (!a.connected)
            continue;
        for (const c of calLists[a.id] || [])
            out.push({
                type: 'google',
                account: a.id,
                calendar: c.id,
                name: c.name,
                accountName: a.name,
                color: c.color,
                writable: c.writable && a.eventWrite,
                taskWrite: a.taskWrite
            });
    }
    let s = calActive();
    if (s?.type === 'google' && calStatus.accounts.some(a => a.id === s.account && a.connected) && !calLists[s.account] && !out.some(x => calKey(x) === calKey(s)))
        out.push({ ...s, writable: false, taskWrite: false });
    return out;
}

function calDemoEvents(id) {
    const names = {
        'demo-personal': ['Leer 20 minutos', 'Comprar alimentos', 'Tiempo personal'],
        'demo-work': ['Revisión de proyecto', 'Reunión de equipo', 'Preparar entrega'],
        'demo-study': ['Repasar apuntes', 'Sesión de estudio', 'Entregar actividad']
    }[id] || [];
    return names.map((title, i) => {
        let d = new Date();
        d.setDate(d.getDate() + (i === 2 ? 1 : 0));
        d.setHours(9 + i * 3, 0, 0, 0);
        return {
            id: id + '-' + i,
            title,
            start: d.toISOString(),
            end: new Date(+d + 3600000).toISOString(),
            allDay: false
        };
    });
}
const calMethods = [
    ['ics', '↗', 'Conexión rápida mediante URL', 'ICS · sin Google Cloud'],
    ['bridge', '⌘', 'Conexión mediante Calendar ID', 'Apps Script · eventos y Google Tasks opcionales'],
    ['oauth', '◇', 'Conexión avanzada OAuth', 'Google · lectura o escritura autorizada'],
    ['file', '⇧', 'Importar calendario', 'Archivo local .ics']
];

function calMenu() {
    return `<div class="cal-methods"><div class="section-head"><h2>Conectar calendario</h2></div>${calMethods.map(([id, icon, title, desc]) => `<button type="button" class="cal-method ${calMethod === id ? 'selected' : ''}" data-cal-method="${id}" aria-expanded="${calMethod === id}"><span class="cal-method-icon ${id}">${icon}</span><span class="grow"><strong>${title}</strong><small>${desc}</small></span><span aria-hidden="true">${calMethod === id ? '⌄' : '›'}</span></button>`).join('')}</div>`;
}

function calDraftValue(key) {
    return esc(calDraft[key] || '');
}

function calPanel() {
    const sources = calSources(), active = calActive(), key = calKey(active), disabled = calBusy ? 'disabled' : '';
    return `<div class="card settings-group calendar-manager"><div class="calendar-heading"><div><div class="eyebrow">CONEXIONES</div><h2>Mis calendarios</h2></div><span class="tag">${sources.length} fuentes</span></div><p class="status">${CAL_DEMO ? 'Demostración: agendas ficticias, sin conexión a tus cuentas.' : 'Conecta varias agendas y elige cuál utiliza Nucleus. ICS: lectura. OAuth y Apps Script: escritura opcional.'}</p><label class="setting full">Calendario activo<select id="calendarSelect" ${disabled}><option value="">Sin calendario</option>${sources.map((s, i) => `<option value="${i}" ${calKey(s) === key ? 'selected' : ''}>${esc(s.name)}${s.accountName ? ' · ' + esc(s.accountName) : s.type === 'ics' ? ' · enlace ICS' : s.type === 'file' ? ' · archivo ICS' : s.type === 'bridge' ? ' · Calendar ID' : s.type === 'demo' ? ' · demo' : ''}</option>`).join('')}</select></label><div class="calendar-current"><span class="signal"></span><div class="grow"><strong>${esc(calName())}</strong><small>${calBusy ? 'Actualizando…' : active ? (state.syncAt ? 'Última lectura: ' + new Date(state.syncAt).toLocaleString('es-MX') : 'Pendiente de actualizar') : 'Elige una agenda'}</small></div><button class="secondary" data-cal="refresh" ${!active || calBusy ? 'disabled' : ''}>Actualizar</button></div>${calError ? `<p class="calendar-error" role="alert">${esc(calError)}</p>` : ''}${!calStatus.persistent ? ' <p class="status">El cifrado no está disponible: las nuevas conexiones solo duran esta sesión.</p>' : ''}${calMenu()}${calMethod ? `<div class="cal-method-detail" id="calMethodDetail"><div class="section-head"><h2>${calMethods.find(x => x[0] === calMethod)[2]}</h2><button class="secondary" type="button" data-cal-method="">Cerrar</button></div>${CAL_DEMO ? '<p class="status">Vista de prueba. Las conexiones reales requieren Nucleus para Windows.</p>' : ''}${calMethod === 'ics' ? `<p class="status">Google: Configuración → Integrar calendario → Dirección secreta en formato iCal. No uses el ID, la URL pública de visualización ni el enlace embed. No hace falta publicar el calendario. Outlook/iCloud: enlace ICS o webcal. Para Apple Calendar, un calendario iCloud publicado es visible para quien tenga el enlace; no publiques una agenda sensible.</p><button type="button" class="secondary" data-cal-help="apple">Abrir iCloud Calendar</button><button type="button" class="secondary" data-cal-help="google">Abrir Google Calendar</button><form id="calFeed" class="calendar-form"><label class="setting">Nombre<input name="name" required maxlength="70" placeholder="Ej. Personal" value="${calDraftValue('name')}"></label><label class="setting">Dirección secreta iCal / ICS<input name="url" type="password" required maxlength="4096" placeholder="https://… o webcal://…" autocomplete="off" value="${calDraftValue('url')}"></label><button class="primary" ${CAL_DEMO || calBusy ? 'disabled' : ''}>Probar y añadir suscripción</button></form>` : calMethod === 'bridge' ? `<p class="status">Instala el puente incluido (Nucleus-Calendar.gs) en Apps Script. Configura una clave y los IDs permitidos, implementa como aplicación web y copia su URL /exec. No necesitas configurar Google Cloud manualmente.</p><button type="button" class="secondary" data-cal-help="script">Abrir Apps Script</button><form id="calBridge" class="calendar-form"><label class="setting">Nombre<input name="name" required maxlength="70" value="${calDraftValue('name')}" placeholder="Ej. Trabajo"></label><label class="setting">Calendar ID<input name="calendarId" required maxlength="512" value="${calDraftValue('calendarId')}" placeholder="usuario@gmail.com o …@group.calendar.google.com"></label><label class="setting">URL del puente /exec<input name="url" required type="url" maxlength="4096" value="${calDraftValue('url')}" placeholder="https://script.google.com/macros/s/…/exec"></label><label class="setting">Clave privada del puente<input name="token" required type="password" autocomplete="off" maxlength="128" value="${calDraftValue('token')}" placeholder="Clave de 32 caracteres o más"></label><button class="primary" ${CAL_DEMO || calBusy ? 'disabled' : ''}>Probar y conectar</button></form>` : calMethod === 'oauth' ? `${CAL_DEMO ? '<p class="status">Importa un JSON OAuth de escritorio y autoriza tu cuenta en la aplicación instalada.</p>' : `<div class="section-head"><h2>Cuentas de Google</h2></div>${calStatus.accounts.map(a => `<div class="calendar-account"><div class="grow"><strong>${esc(a.name)}</strong><small>${a.connected ? 'Conectada · ' + (calLists[a.id]?.length ?? 0) + ' calendarios · ' + (a.eventWrite ? 'Eventos: escritura' : 'Eventos: lectura') + ' · ' + (a.taskWrite ? 'Tasks: escritura' : 'Tasks: sin permiso') : a.configured ? 'Lista para autorizar' : 'Importa credenciales OAuth'}</small></div><div class="controls"><button class="secondary" data-cal="configure" data-id="${esc(a.id)}" ${disabled}>JSON OAuth</button><button class="primary" data-cal="connect" data-id="${esc(a.id)}" ${!a.configured || calBusy ? 'disabled' : ''}>${a.connected ? 'Reconectar solo lectura' : 'Conectar solo lectura'}</button><button class="secondary" data-cal="connectWrite" data-id="${esc(a.id)}" ${!a.configured || calBusy ? 'disabled' : ''}>Autorizar eventos y Tasks</button>${a.connected ? `<button class="secondary" data-cal="list" data-id="${esc(a.id)}" ${disabled}>Buscar agendas</button><button class="secondary" data-cal="disconnect" data-id="${esc(a.id)}" ${disabled}>Desconectar</button>` : ''}${a.id !== 'legacy' ? `<button class="secondary" data-cal="removeAccount" data-id="${esc(a.id)}" ${disabled}>Quitar</button>` : ''}</div></div>`).join('')}<form id="calAccount" class="form-row"><input name="name" required maxlength="70" placeholder="Nombre de otra cuenta Google"><button class="secondary" ${disabled}>Añadir cuenta</button></form>`}` : `<p class="status">Importa una copia de un calendario exportado. Los cambios posteriores del proveedor no se sincronizan.</p><form id="calFile" class="form-row"><input name="name" maxlength="70" placeholder="Nombre del archivo (opcional)" value="${calDraftValue('name')}"><button class="primary" ${CAL_DEMO || calBusy ? 'disabled' : ''}>Elegir archivo .ics</button></form>`}</div>` : ''}${!CAL_DEMO && calStatus.items.length ? `<div class="section-head"><h2>Conexiones guardadas</h2></div>${calStatus.items.map(x => `<div class="calendar-current"><div class="grow"><strong>${esc(x.name)}</strong><small>${x.type === 'file' ? 'Archivo importado · copia local' : x.type === 'bridge' ? 'Apps Script · Calendar ID' : 'Suscripción iCalendar'}</small></div><button class="secondary" data-cal="removeFeed" data-id="${esc(x.id)}" ${disabled}>Quitar</button></div>`).join('')}` : ''}</div>`;
}

function calApplyCache(s) {
    const cache = state.settings.calendars.cache[calKey(s)];
    state.events = cache?.events || [];
    state.syncAt = cache?.at || 0;
}

async function calRefresh({ silent = false } = {}) {
    const s = calActive();
    if (!s || calBusy)
        return;
    calBusy = true;
    calError = '';
    if (!silent)
        render();
    try {
        const r = CAL_DEMO ? { events: calDemoEvents(s.id), warnings: [] } : await api.cal.sync(s);
        if (calKey(calActive()) !== calKey(s))
            return;
        state.events = r.events;
        if (s.type === 'bridge') {
            const item = calStatus.items.find(x => x.id === s.id);
            if (item) {
                item.writable = r.writable === true;
                item.taskWrite = r.taskWrite === true;
            }
        }
        state.syncAt = Date.now();
        state.settings.calendars.cache[calKey(s)] = { events: r.events, at: state.syncAt };
        calError = (r.warnings || []).join(' · ');
        save();
        if (!silent)
            say(calError || `Agenda ${s.name} actualizada.`, 'tasks', calError ? 'attention' : 'good');
    }
    catch (e) {
        calError = 'No se pudo actualizar esta agenda. ' + String(e.message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
        if (!silent)
            say('No pude actualizar la agenda seleccionada.', 'settings', 'attention');
    }
    finally {
        calBusy = false;
        render();
    }
}

async function calSelect(s) {
    if (calBusy || composeBusy)
        return;
    composeListKey = '';
    composeLists = [];
    composeDraft.list = '';
    composeError = '';
    state.settings.calendars.active = s;
    state.settings.calendars.firstLaunch = false;
    calError = '';
    calApplyCache(s);
    save();
    render();
    if (s)
        await calRefresh();
    else
        say('Calendario desactivado.', 'settings');
}

async function calLoadList(id) {
    calLists[id] = await api.cal.list(id);
}

async function calBoot() {
    calInitState();
    if (CAL_DEMO) {
        calStatus.items = [];
        calReady = true;
        if (calActive())
            await calRefresh({ silent: true });
        return;
    }
    try {
        calStatus = await api.cal.status();
        google = calStatus.accounts.find(a => a.id === 'legacy') || google;
        for (const a of calStatus.accounts.filter(a => a.connected)) {
            try {
                await calLoadList(a.id);
            }
            catch (e) {
                calError = 'No se pudieron listar todas las agendas: ' + e.message;
            }
        }
        if (!calActive() && state.settings.calendars.firstLaunch !== false && calStatus.accounts[0]?.connected) {
            const c = calLists.legacy?.find(c => c.primary);
            state.settings.calendars.active = {
                type: 'google',
                account: 'legacy',
                calendar: state.settings.google.calendar === 'primary' ? (c?.id || 'primary') : state.settings.google.calendar,
                name: c?.name || 'Google principal'
            };
        }
        if (calActive()?.type === 'google') {
            const active = calActive();
            const match = (calLists[active.account] || []).find(x => x.id === active.calendar || (active.calendar === 'primary' && x.primary));
            if (match)
                state.settings.calendars.active = {
                    ...active,
                    calendar: match.id,
                    name: match.name,
                    accountName: calStatus.accounts.find(a => a.id === active.account)?.name
                };
        }
        state.settings.calendars.firstLaunch = false;
        save();
        calReady = true;
        if (calActive() && !calSources().some(x => calKey(x) === calKey(calActive()))) {
            await calSelect(null);
        }
        else if (calActive())
            await calRefresh({ silent: true });
    }
    catch (e) {
        calError = String(e.message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
    }
    finally {
        calReady = true;
        render();
    }
}

async function calAction(action, arg) {
    if (calBusy || composeBusy)
        return;
    if (['connect', 'connectWrite', 'disconnect', 'configure', 'removeAccount', 'removeFeed'].includes(action)) {
        composeListKey = '';
        composeLists = [];
        composeDraft.list = '';
    }
    if (action === 'refresh')
        return calRefresh();
    if (CAL_DEMO)
        return;
    calBusy = true;
    calError = '';
    api.pin(true).catch(() => { });
    render();
    let next = null;
    try {
        if (action === 'list')
            await calLoadList(arg);
        else {
            calStatus = await api.cal[action](arg);
            if (['connect', 'connectWrite', 'configure'].includes(action)) {
                const a = calStatus.accounts.find(x => x.id === arg);
                if (a?.connected) {
                    await calLoadList(arg);
                    if (['connect', 'connectWrite'].includes(action) && (!calActive() || calActive()?.account === arg)) {
                        const c = calLists[arg].find(x => x.id === calActive()?.calendar) || calLists[arg].find(x => x.primary) || calLists[arg][0];
                        if (c)
                            next = { type: 'google', account: arg, calendar: c.id, name: c.name, accountName: a.name };
                    }
                }
                else
                    delete calLists[arg];
            }
            if (['addFeed', 'addBridge', 'import'].includes(action)) {
                const item = calStatus.items.at(-1);
                if (item && !calActive())
                    next = item;
                calDraft = {};
            }
            if (['removeAccount', 'disconnect', 'configure', 'connect', 'connectWrite'].includes(action)) {
                if (['removeAccount', 'disconnect'].includes(action))
                    delete calLists[arg];
                if (calActive()?.account === arg) {
                    state.settings.calendars.active = null;
                    calApplyCache(null);
                }
                for (const k of Object.keys(state.settings.calendars.cache)) {
                    try {
                        if (JSON.parse(k)[1] === arg)
                            delete state.settings.calendars.cache[k];
                    }
                    catch { }
                }
            }
            if (action === 'removeFeed') {
                for (const k of Object.keys(state.settings.calendars.cache)) {
                    try {
                        if (JSON.parse(k)[1] === arg)
                            delete state.settings.calendars.cache[k];
                    }
                    catch { }
                }
            }
        }
        if (calActive() && !calSources().some(x => calKey(x) === calKey(calActive()))) {
            state.settings.calendars.active = null;
            calApplyCache(null);
        }
        google = calStatus.accounts.find(a => a.id === 'legacy') || google;
        if (['configure', 'disconnect'].includes(action) && arg === 'legacy' && !google.connected)
            state.remoteTasks = [];
        save();
    }
    catch (e) {
        calError = String(e.message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
    }
    finally {
        calBusy = false;
        api.pin(pinned).catch(() => { });
        render();
    }
    if (next && !calError)
        await calSelect(next);
    else if (['connect', 'connectWrite'].includes(action) && calActive() && !calError)
        await calRefresh();
}
