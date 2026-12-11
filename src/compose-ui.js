/* Quick capture. External actions never create a local duplicate. */
let composeView = 'closed';
let composeDraft = {
    kind: 'local',
    title: '',
    start: '',
    end: '',
    due: '',
    list: ''
}, composeLists = [], composeListKey = '', composeBusy = false, composeError = '';

function composeCapture(form) {
    const f = new FormData(form);
    for (const k of ['title', 'start', 'end', 'due', 'list'])
        if (f.has(k))
            composeDraft[k] = String(f.get(k));
}

function composeCaps() {
    const a = calActive();
    if (!a)
        return { event: false, task: false };
    if (CAL_DEMO)
        return { event: true, task: true };
    if (a.type === 'bridge') {
        const b = calStatus.items.find(x => x.id === a.id);
        return { event: !!b?.writable, task: !!b?.taskWrite };
    }
    if (a.type === 'google') {
        const c = calSources().find(x => calKey(x) === calKey(a));
        return { event: !!c?.writable, task: !!c?.taskWrite };
    }
    return { event: false, task: false };
}

function composePanel() {
    const open = composeView !== 'closed';
    const options = [
        ['local', 'list', 'Tarea local', 'Guardar en Nucleus'],
        ['event', 'calendar', 'Evento', 'Calendario activo'],
        ['task', 'check', 'Google Task', 'Lista de Google Tasks']
    ];
    const menu = `<div id="composeDisclosure" class="compose-disclosure"><button type="button" id="composeToggle" class="compose-toggle" data-compose="toggle" aria-expanded="${open}" ${open ? 'aria-controls="composeDetails"' : ''} ${composeBusy ? 'disabled' : ''}><span class="compose-plus" aria-hidden="true">+</span><span class="grow">Nueva actividad</span><span class="compose-chevron" aria-hidden="true">⌄</span></button>${open ? `<div id="composeDetails" class="compose-details">${composeView === 'menu' ? options.map(([id, icon, label, desc]) => `<button type="button" class="compose-choice" data-compose="choose-${id}">${ico(icon)}<span class="grow"><strong>${label}</strong><small>${desc}</small></span><span aria-hidden="true">›</span></button>`).join('') : composeFields()}</div>` : ''}</div>`;
    return menu;
}

function composeFields() {
    const a = calActive(), cap = composeCaps(), d = composeDraft, k = d.kind, lists = composeListKey === calKey(a) ? composeLists : [], disabled = composeBusy ? 'disabled' : '';
    let hint = k === 'local' ? 'Se guarda solo en Nucleus.' : k === 'event' ? cap.event ? 'Destino: ' + calName() + ' · horario local de Windows.' : 'La agenda activa no permite escritura. Activa creación en Apps Script o autoriza escritura OAuth.' : cap.task ? 'Destino: Google Tasks de la cuenta de ' + calName() + '; elige una lista. La fecha es opcional y no incluye hora.' : 'Necesitas una conexión Google con permisos de Tasks. ICS no permite crear tareas.';
    return `<form id="composeForm" class="card calendar-form compose-card"><div class="compose-form-head"><button type="button" class="secondary compose-back" data-compose="back" ${disabled}>‹ Tipo</button><strong>${k === 'local' ? 'Tarea local' : k === 'event' ? 'Evento' : 'Google Task'}</strong><span class="tag">${esc(k === 'local' ? 'Nucleus' : calName())}</span></div><label class="setting">Título<input id="taskName" name="title" required maxlength="140" placeholder="¿Qué quieres hacer?" value="${esc(d.title)}" ${disabled}></label>${k === 'event' ? `<div class="settings-grid"><label class="setting">Inicio<input type="datetime-local" name="start" required value="${esc(d.start)}" ${disabled}></label><label class="setting">Fin<input type="datetime-local" name="end" required value="${esc(d.end)}" ${disabled}></label></div>` : k === 'task' ? `<div class="settings-grid"><label class="setting">Lista de Google Tasks<select name="list" required ${disabled}><option value="">Seleccionar lista</option>${lists.map(l => `<option value="${esc(l.id)}" ${d.list === l.id ? 'selected' : ''}>${esc(l.title)}</option>`).join('')}</select></label><label class="setting">Fecha límite (opcional)<input type="date" name="due" value="${esc(d.due)}" ${disabled}></label></div><button type="button" class="secondary" data-compose="lists" ${!cap.task || composeBusy ? 'disabled' : ''}>Buscar listas</button>` : ''}<p class="status">${esc(hint)}${CAL_DEMO && k !== 'local' ? ' · Simulación, no se enviará a Google.' : ''}</p>${composeError ? `<p class="calendar-error" role="alert">${esc(composeError)}</p>` : ''}<div class="controls"><button class="primary" ${composeBusy || calBusy || k === 'event' && !cap.event || k === 'task' && (!cap.task || !lists.length) ? 'disabled' : ''}>${composeBusy ? 'Procesando…' : k === 'local' ? 'Añadir tarea' : k === 'event' ? 'Crear evento' : 'Crear Google Task'}</button>${k !== 'local' && !(k === 'event' ? cap.event : cap.task) ? '<button type="button" class="secondary" data-go="settings">Configurar conexión</button>' : ''}${k === 'task' ? '<button type="button" class="secondary" data-cal-help="tasks">Abrir Google Tasks</button>' : ''}</div></form>`;
}

function composeKind(k) {
    if (composeBusy)
        return;
    composeView = 'form';
    composeDraft.kind = k;
    composeError = '';
    render();
    $('taskName')?.focus();
    if (k === 'task' && composeCaps().task && composeListKey !== calKey(calActive()))
        composeAction('lists');
}

function composeClose() {
    composeView = 'closed';
    composeError = '';
    if (tab === 'tasks')
        content.scrollTop = 0;
}

function composeMenuAction(action) {
    if (composeBusy)
        return;
    if (action === 'toggle') {
        if (composeView === 'closed')
            composeView = 'menu';
        else
            composeClose();
        render();
        if (composeView === 'menu')
            content.querySelector('.compose-choice')?.focus();
        else
            $('composeToggle')?.focus();
    }
    else if (action === 'back') {
        composeView = 'menu';
        render();
        content.querySelector('.compose-choice')?.focus();
    }
    else if (action.startsWith('choose-')) {
        const k = action.slice(7);
        if (['local', 'event', 'task'].includes(k))
            composeKind(k);
    }
}

async function composeAction(action) {
    if (action !== 'lists') {
        composeMenuAction(action);
        return;
    }
    if (action !== 'lists' || composeBusy || !composeCaps().task)
        return;
    const a = calActive(), key = calKey(a);
    composeBusy = true;
    composeError = '';
    api?.pin(true).catch(() => { });
    render();
    try {
        const list = CAL_DEMO ? [{ id: 'demo-list1', title: 'Mis tareas' }, { id: 'demo-list2', title: 'Proyectos' }] : await api.cal.taskLists(a);
        if (key !== calKey(calActive()))
            return;
        composeLists = list;
        composeListKey = key;
        composeDraft.list = list[0]?.id || '';
        if (!list.length)
            composeError = 'No hay listas autorizadas. Revisa la configuración de Google Tasks.';
    }
    catch (e) {
        composeError = String(e.message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '');
    }
    finally {
        composeBusy = false;
        api?.pin(pinned).catch(() => { });
        render();
    }
}

async function composeSubmit(f) {
    if (composeBusy || calBusy)
        return;
    composeError = '';
    const k = composeDraft.kind, a = calActive(), cap = composeCaps(), title = String(f.get('title') || '').trim();
    if (!title || title.length > 140)
        return;
    if (k === 'local') {
        state.tasks.push({ id: uuid(), title, done: false });
        composeDraft.title = '';
        composeClose();
        save();
        react('Tarea añadida.', 'tasks');
        render();
        return;
    }
    if (k === 'event' && !cap.event || k === 'task' && !cap.task)
        return;
    const o = { selection: a, title };
    if (k === 'event') {
        const start = new Date(f.get('start')), end = new Date(f.get('end'));
        if (!Number.isFinite(+start) || !Number.isFinite(+end) || end <= start) {
            composeError = 'Revisa el inicio y fin del evento.';
            render();
            return;
        }
        Object.assign(o, { start: start.toISOString(), end: end.toISOString() });
    }
    else {
        Object.assign(o, { list: f.get('list'), due: f.get('due') || '' });
        if (composeListKey !== calKey(a) || !composeLists.some(l => l.id === o.list))
            return;
    }
    composeBusy = true;
    api?.pin(true).catch(() => { });
    render();
    try {
        let r;
        if (CAL_DEMO) {
            if (k === 'event') {
                const ev = { id: uuid(), title, start: o.start, end: o.end, allDay: false };
                state.events.push(ev);
            }
            r = { id: 'demo' };
        }
        else
            r = await (k === 'event' ? api.cal.createEvent(o) : api.cal.createTask(o));
        if (!r.cancelled) {
            if (!r.id)
                throw Error('La respuesta no confirmó un identificador.');
            composeDraft.title = '';
            composeClose();
            react(CAL_DEMO ? 'Actividad simulada.' : k === 'event' ? 'Evento creado en Google Calendar.' : 'Tarea creada en Google Tasks.', 'tasks');
            if (k === 'event' && !CAL_DEMO) {
                await calRefresh({ silent: true });
            }
            save();
        }
    }
    catch (e) {
        composeError = String(e.message).replace(/^Error invoking remote method '[^']+': (?:Error: )?/, '') + ' Si el envío falló, comprueba Google antes de reintentar.';
        say('No pude confirmar la creación.', 'tasks', 'attention');
    }
    finally {
        composeBusy = false;
        api?.pin(pinned).catch(() => { });
        render();
    }
}
