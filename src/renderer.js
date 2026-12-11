'use strict';
const M = window.NucleusModel, api = window.nucleus, $ = id => document.getElementById(id), body = document.body, content = $('content');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ico = n => `<svg aria-hidden="true"><use href="#i-${n}"/></svg>`;
const uuid = () => crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`;
let state = M.defaults();
try {
    const old = JSON.parse(localStorage.getItem('nucleus-v1') || 'null');
    if (old)
        state = {
            ...state,
            ...old,
            settings: { ...state.settings, ...old.settings },
            timer: { ...state.timer, ...old.timer }
        };
}
catch { }
state.settings.google = { calendar: 'primary', sheet: '', range: 'Tareas!A1:Z1000', columns: {}, ...state.settings.google };
let tab = 'home', expanded = false, pinned = false, google = { configured: false, connected: false }, busy = false, syncError = '', msg = 'Estoy aquí para ayudarte a organizar tu día.', msgTab = 'home', lastActivity = Date.now(), moodTimeout, nudgeTimeout, lastPosition = null, lastDay = M.dayKey(), gazeTimeout, animationTimeout, celebrateTimeout;
let assistantState = {
    kind: 'info',
    label: 'NUCLEUS',
    text: msg,
    hint: 'Puedo avisarte de lo importante para que no se te pase.',
    action: 'Ver detalle',
    target: 'home'
};
let sleepPeekAt = 0, sleepPeekTimer = 0;
const bots = () => ['bot', 'core'].map(id => $(id)).filter(Boolean);
const mainBot = () => $('bot');
const anySleeping = () => bots().some(b => b.classList.contains('sleeping'));
let wasListening = false;

function listeningNow() {
    return !!(state.settings.mediaEnabled && mediaSessions.some(s => s.playing));
}

function syncListening() {
    const playing = listeningNow();
    if (playing !== wasListening) {
        if (playing) {
            const slept = anySleeping();
            clearTimeout(sleepPeekTimer);
            sleepPeekTimer = 0;
            for (const b of bots())
                b.classList.remove('sleeping', 'checking');
            if (slept)
                animateBot('waking', 570);
        }
        else
            lastActivity = Date.now();
        wasListening = playing;
    }
    for (const b of bots())
        b.classList.toggle('listening', playing);
    return playing;
}

function botPresence() {
    return state.timer.ends ? M.fmt(M.remaining(state.timer)) : anySleeping() ? 'Descansando' : listeningNow() ? 'Escuchando música' : 'En línea';
}

function resetSleepPeek() {
    clearTimeout(sleepPeekTimer);
    sleepPeekTimer = 0;
    sleepPeekAt = Date.now() + 9000 + Math.floor(Math.random() * 9000);
}

function sleepPeek() {
    if (!anySleeping())
        return;
    const list = bots();
    list.forEach(b => {
        b.classList.add('checking');
        b.classList.remove('tracking');
        b.style.setProperty('--gx', '0px');
        b.style.setProperty('--gy', '0px');
    });
    clearTimeout(sleepPeekTimer);
    sleepPeekTimer = setTimeout(() => {
        list.forEach(b => b.classList.remove('checking'));
        if (anySleeping())
            resetSleepPeek();
    }, 1300);
}
calInitState();

function save() {
    try {
        localStorage.setItem('nucleus-v1', JSON.stringify(state));
    }
    catch { }
}

function history() {
    return state.history[M.dayKey()] ??= {};
}

function count(h) {
    return history()[h.id] || 0;
}

function allTasks() {
    return [...state.remoteTasks.map(t => ({ ...t, remote: true })), ...state.tasks];
}

function pending() {
    return allTasks().filter(t => !t.done);
}

function todayEvents() {
    return state.events.filter(e => e.allDay ? (e.start <= M.dayKey() && (e.end || e.start) > M.dayKey()) : M.dayKey(new Date(e.start)) === M.dayKey());
}

function upcoming() {
    return state.events.filter(e => e.allDay ? e.start >= M.dayKey() : Date.parse(e.start) > Date.now());
}

function eventTime(e) {
    return e.allDay ? 'Todo el día' : new Date(e.start).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' });
}

function nextEvent() {
    return upcoming()[0];
}

function animateBot(name, duration) {
    const list = bots();
    if (list.some(b => b.classList.contains('celebrate')))
        return;
    clearTimeout(animationTimeout);
    for (const b of list) {
        b.classList.remove('waking', 'greeting', 'wink', 'checking');
        void b.offsetWidth;
        b.classList.add(name);
    }
    animationTimeout = setTimeout(() => list.forEach(b => b.classList.remove(name)), duration);
}

function wake() {
    lastActivity = Date.now();
    const slept = anySleeping();
    clearTimeout(sleepPeekTimer);
    sleepPeekTimer = 0;
    for (const b of bots())
        b.classList.remove('sleeping', 'checking');
    if (slept)
        animateBot('waking', 570);
}

function messageMeta(text, target = tab, kind = 'info', meta = {}) {
    let label = meta.label || 'NUCLEUS', hint = meta.hint || '', action = meta.action || '';
    if (kind === 'attention')
        label = meta.label || 'ATENCIÓN';
    if (kind === 'good')
        label = meta.label || 'AL DÍA';
    if (!action)
        action = ({
            home: 'Ver inicio',
            tasks: 'Abrir tareas',
            habits: 'Ver hábitos',
            focus: 'Ir a enfoque',
            music: 'Abrir música',
            agents: 'Ver agentes',
            settings: 'Revisar ajustes'
        }[target] || 'Ver detalle');
    if (!hint) {
        hint = ({
            home: 'Tu resumen se actualiza según tus tareas, hábitos y agenda.',
            tasks: 'Atiéndelo ahora o programa el siguiente paso antes de olvidarlo.',
            habits: 'Un gesto pequeño a tiempo vale más que ponerse al día después.',
            focus: 'Mantén bloques cortos y descansos claros para sostener el ritmo.',
            music: 'Controla lo que escuchas sin salir de tu flujo.',
            settings: 'Aquí puedes ajustar las conexiones y el comportamiento de Nucleus.'
        }[target] || 'Nucleus te acompaña con avisos cortos y útiles.');
        if (/agenda|calendario|evento/i.test(text))
            hint = 'Hay movimiento en tu agenda. Revísalo para llegar con tiempo.';
        if (/tarea|pendiente|tablero/i.test(text))
            hint = 'Empieza por lo más pequeño para ganar impulso y cerrar pendientes.';
        if (/hábito|agua|estir|progreso/i.test(text))
            hint = 'Registrar ahora el progreso hace más fácil sostener la constancia.';
        if (/sesión|descanso|enfoque/i.test(text))
            hint = 'Aprovecha el momento: enfócate ahora y deja el descanso listo después.';
        if (/música|pista|reproducción/i.test(text))
            hint = 'Puedes cambiar o pausar la música desde la isla sin romper el contexto.';
        if (/sincron|actualiz|conect|guard/i.test(text))
            hint = 'La información ya quedó al día y lista para seguir trabajando.';
    }
    return {
        kind: kind || 'info',
        label,
        text,
        hint,
        action,
        target
    };
}

function paintAssistant() {
    const s = assistantState;
    msg = s.text;
    msgTab = s.target || tab;
    const a = $('assistant'), n = $('nudge'), ab = $('assistantAction');
    a.dataset.kind = s.kind || 'info';
    n.dataset.kind = s.kind || 'info';
    $('messageLabel').textContent = s.label || 'NUCLEUS';
    $('message').textContent = s.text || '';
    $('messageHint').textContent = s.hint || '';
    $('nudgeLabel').textContent = s.label || 'NUCLEUS';
    $('nudgeText').textContent = s.text || '';
    $('nudgeHint').textContent = s.hint || '';
    if (s.action) {
        ab.hidden = false;
        ab.textContent = s.action;
    }
    else
        ab.hidden = true;
}

function guide(target = tab, override = '') {
    const countPending = pending().length;
    const next = nextEvent();
    const maps = {
        home: override || (next ? `Tienes en vista: ${next.title}` : countPending ? `Tienes ${countPending} pendiente${countPending === 1 ? '' : 's'} para hoy.` : 'Tu espacio está despejado por ahora.'),
        tasks: override || (countPending ? `Elige una tarea y conviértela en el siguiente paso claro.` : 'Puedes capturar una nueva actividad cuando la necesites.'),
        habits: override || 'Pequeñas repeticiones construyen grandes avances.',
        focus: override || (state.timer.ends ? 'Tu sesión está corriendo. Mantén el foco.' : 'Activa una sesión cuando quieras entrar en modo concentración.'),
        agents: override || 'Consulta el estado de los agentes conectados.',
        music: override || (mediaActive() ? (mediaActive().playing ? 'La música está sonando.' : 'Tu reproductor está en pausa.') : 'Abre un reproductor para controlarlo desde la isla.'),
        settings: override || 'Aquí puedes personalizar conexiones, avisos y comportamiento de Nucleus.'
    };
    assistantState = messageMeta(maps[target] || override || msg, target, 'info', {});
    $('assistant').hidden = false;
    paintAssistant();
}

function say(text, target = tab, kind = '', notify = false, meta = {}) {
    if (kind)
        wake();
    assistantState = messageMeta(text, target, kind || 'info', meta);
    paintAssistant();
    $('assistant').hidden = false;
    $('nudge').hidden = false;
    clearTimeout(nudgeTimeout);
    api?.nudge(true).catch(() => { });
    nudgeTimeout = setTimeout(() => {
        $('nudge').hidden = true;
        api?.nudge(false).catch(() => { });
    }, 14000);
    if (kind) {
        body.dataset.mood = kind;
        clearTimeout(moodTimeout);
        moodTimeout = setTimeout(() => delete body.dataset.mood, 5000);
    }
    if (notify && state.settings.notifications && !M.quiet(new Date().getHours(), state.settings.quietStart, state.settings.quietEnd))
        api?.notify(text).catch(() => { });
}

function react(text, target = tab, meta = {}) {
    wake();
    const list = bots();
    clearTimeout(celebrateTimeout);
    clearTimeout(animationTimeout);
    for (const b of list) {
        b.classList.remove('celebrate', 'waking', 'greeting', 'wink', 'checking');
        void b.offsetWidth;
        b.classList.add('celebrate');
    }
    celebrateTimeout = setTimeout(() => list.forEach(b => b.classList.remove('celebrate')), 2150);
    say(text, target, 'good', false, meta);
}
let stage = 'tab', demoFlow = IslandState.initial(), demoPointer = { x: -1, y: -1 }, demoHold = 0;

function windowState(v) {
    stage = typeof v === 'string' ? v : v ? 'full' : 'tab';
    if (stage === 'peek')
        stage = 'tab';
    if (stage !== 'quick')
        quickKind = '';
    expanded = stage === 'full';
    body.dataset.stage = stage;
    body.dataset.expanded = String(expanded);
    if (stage !== 'tab') {
        glassState = { awaySince: null, passive: false };
        body.dataset.passiveGlass = 'false';
    }
    if (stage === 'tab') {
        pinned = false;
        $('pin').setAttribute('aria-pressed', 'false');
    }
    else {
        const sleeping = anySleeping();
        wake();
        if (!sleeping)
            animateBot('greeting', 580);
    }
    render();
    mediaMini();
    unifiedPaint();
}

function requestExpand(v) {
    if (!v)
        unifiedBlock = true;
    if (api)
        api.expand(v).catch(() => { });
    else {
        demoFlow = IslandState.force(demoFlow, v ? 'full' : 'tab', !v);
        windowState(demoFlow.stage);
    }
}

function islandHold() {
    if (api)
        api.hold().catch(() => { });
    else
        demoHold = Date.now() + 1800;
}

function selectTab(t) {
    if (![
        'home',
        'tasks',
        'habits',
        'focus',
        'music',
        'agents',
        'settings'
    ].includes(t))
        return;
    tab = t;
    body.dataset.tab = t;
    document.querySelectorAll('#nav button').forEach(b => b.classList.toggle('active', b.dataset.tab === t));
    wake();
    animateBot('greeting', 580);
    render();
    guide(t);
}

function gaze(x, y) {
    const g = $('bot'), r = (expanded ? g : $('core')).getBoundingClientRect(), dx = x - r.x - r.width / 2, dy = y - r.y - r.height / 2, dist = Math.hypot(dx, dy) || 1;
    const moved = !lastPosition || Math.hypot(x - lastPosition.x, y - lastPosition.y) > 2;
    lastPosition = { x, y };
    if (!moved)
        return;
    const area = $('island').getBoundingClientRect(), near = x >= area.left - 8 && x <= area.right + 8 && y >= area.top - 8 && y <= area.bottom + 8;
    if (near)
        wake();
    if (anySleeping() || !near)
        return;
    g.classList.add('tracking');
    g.style.setProperty('--gx', `${dx / dist * Math.min(3.5, dist / 30)}px`);
    g.style.setProperty('--gy', `${dy / dist * Math.min(3, dist / 30)}px`);
    clearTimeout(gazeTimeout);
    gazeTimeout = setTimeout(() => {
        g.style.setProperty('--gx', '0px');
        g.style.setProperty('--gy', '0px');
        g.classList.remove('tracking');
    }, 1800);
}
if (api) {
    api.onState(windowState);
    api.onCursor(p => {
        gaze(p.x, p.y);
        unifiedCursor(p.x, p.y);
    });
    api.onPosition(v => body.dataset.position = v);
}
else {
    body.classList.add('preview');
    document.addEventListener('pointermove', e => {
        demoPointer = { x: e.clientX, y: e.clientY };
        gaze(e.clientX, e.clientY);
    });
    document.addEventListener('pointerleave', () => demoPointer = { x: -1, y: -1 });
    setInterval(() => unifiedCursor(demoPointer.x, demoPointer.y), 70);
    const hint = document.createElement('div');
    hint.className = 'preview-hint';
    hint.textContent = 'DEMO · acerca el cursor al núcleo o a una actividad. Música simulada.';
    body.append(hint);
}
$('islandTab').onclick = () => requestExpand(true);
$('bot').onclick = () => {
    wake();
    requestExpand(!expanded);
};
$('close').onclick = () => requestExpand(false);
$('pin').onclick = () => {
    pinned = !pinned;
    $('pin').setAttribute('aria-pressed', String(pinned));
    api?.pin(pinned);
};
$('nav').onclick = e => {
    const b = e.target.closest('button[data-tab]');
    if (b)
        selectTab(b.dataset.tab);
};
$('nudgeOpen').onclick = () => {
    selectTab(msgTab);
    requestExpand(true);
};
$('assistantAction').onclick = () => {
    selectTab(msgTab);
    requestExpand(true);
};
$('peekOpen').onclick = () => requestExpand(true);
$('dismiss').onclick = () => {
    $('assistant').hidden = true;
    $('nudge').hidden = true;
    api?.nudge(false).catch(() => { });
};
document.addEventListener('keydown', e => {
    wake();
    if (e.key === 'Escape') {
        if (expanded && tab === 'tasks' && composeView !== 'closed') {
            if (!composeBusy) {
                e.preventDefault();
                composeClose();
                render();
                $('composeToggle')?.focus();
            }
            return;
        }
        requestExpand(false);
    }
});
document.addEventListener('pointerdown', wake);
const metric = (icon, value, label, target) => `<button class="metric" data-go="${target}">${ico(icon)}<strong>${esc(value)}</strong><small>${esc(label)}</small></button>`;
const empty = s => `<div class="empty">${esc(s)}</div>`;
const eventRow = e => `<div class="row-item">${ico('calendar')}<div class="grow"><strong>${esc(e.title)}</strong><small>${esc(e.allDay ? 'Todo el día' : new Date(e.start).toLocaleString('es-MX', { weekday: 'short', hour: '2-digit', minute: '2-digit' }))}</small></div>${e.link ? `<button class="secondary" data-event="${esc(e.id)}">Abrir</button>` : ''}</div>`;

function home() {
    const h = new Date().getHours(), g = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches', n = nextEvent(), hab = state.habits.filter(x => count(x) >= x.goal).length;
    return `<div class="eyebrow">${esc(new Date().toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' }))}</div><h1>${g}.</h1><p class="sub">Tu día, en un solo lugar.</p><div class="metrics">${metric('list', pending().length, 'Tareas pendientes', 'tasks')}${metric('drop', `${hab}/${state.habits.length}`, 'Hábitos completos', 'habits')}${metric('focus', state.timer.completed, 'Sesiones terminadas', 'focus')}</div><div class="section-head"><h2>Tu agenda de hoy · ${esc(calName())}</h2><button class="secondary" data-go="tasks">Ver todo</button></div>${todayEvents().length ? todayEvents().slice(0, 3).map(eventRow).join('') : empty(calActive() ? 'No hay eventos de hoy en la agenda seleccionada.' : 'Selecciona un calendario desde Ajustes.')}<div class="section-head"><h2>Próxima acción</h2></div><div class="row-item">${ico(n ? 'calendar' : 'spark')}<div class="grow"><strong>${esc(n ? n.title : pending()[0]?.title || 'Organiza tu día a tu ritmo')}</strong><small>${esc(n ? eventTime(n) : 'Una cosa a la vez.')}</small></div></div>`;
}

function tasks() {
    let list = allTasks();
    return `<div class="eyebrow">ORGANIZACIÓN</div><h1>Tareas</h1><p class="sub">${pending().length} pendientes · ${state.remoteTasks.length} de tu tablero · ${state.tasks.length} locales</p>${composePanel()}${list.length ? list.map(t => `<div class="row-item"><button class="check ${t.done ? 'done' : ''}" ${t.remote ? 'disabled title="Se edita desde el tablero original"' : `data-task="${esc(t.id)}"`} aria-label="${t.done ? 'Reabrir' : 'Completar'} tarea">${t.done ? ico('check') : ''}</button><div class="grow"><strong class="${t.done ? 'done-text' : ''}">${esc(t.title)}</strong><small>${esc([t.due, t.remote ? t.status || 'Tablero de tareas' : 'Local'].filter(Boolean).join(' · '))}</small></div>${t.remote ? '<span class="tag">Lectura</span>' : `<button class="icon-btn" data-delete-task="${esc(t.id)}" title="Eliminar tarea local">${ico('close')}</button>`}</div>`).join('') : empty('Todavía no hay tareas. Añade una rápida o conecta tu tablero.')}<div class="section-head"><h2>${esc(calName())} · próximos 7 días</h2><button class="secondary" data-cal="refresh" ${calBusy || !calActive() ? 'disabled' : ''}>${calBusy ? 'Actualizando…' : 'Actualizar'}</button></div>${calError ? `<p class="status">${esc(calError)}</p>` : ''}${syncError ? `<p class="status">${esc(syncError)}</p>` : ''}${state.events.length ? state.events.map(eventRow).join('') : empty('Sin eventos sincronizados.')}`;
}

function habits() {
    return `<div class="eyebrow">BIENESTAR</div><h1>Hábitos</h1><p class="sub">Pequeñas acciones, todos los días.</p><div class="habit-grid">${state.habits.map(h => `<div class="card"><div class="habit-head"><b>${ico(h.icon || 'activity')}${esc(h.name)}</b><span class="muted">${count(h)} de ${h.goal} ${esc(h.unit)}</span></div><div class="progress" role="progressbar" aria-valuemin="0" aria-valuemax="${h.goal}" aria-valuenow="${Math.min(count(h), h.goal)}"><i style="width:${Math.min(100, count(h) / h.goal * 100)}%"></i></div><div class="habit-actions"><button class="primary" data-habit="${esc(h.id)}" data-delta="1">+1</button><button class="secondary" data-habit="${esc(h.id)}" data-delta="-1" ${count(h) === 0 ? 'disabled' : ''}>Deshacer</button><span class="muted">${count(h) >= h.goal ? 'Meta completada' : h.interval ? `Aviso cada ${h.interval} min` : 'Sin avisos'}</span></div></div>`).join('')}</div><div class="section-head"><h2>Nuevo hábito</h2></div><form class="form-row" id="addHabit"><input name="name" required maxlength="45" placeholder="Nombre" aria-label="Nombre del hábito"><input name="goal" type="number" min="1" max="100" required value="1" aria-label="Meta" style="max-width:65px"><button class="secondary">Crear</button></form>`;
}

function focus() {
    let t = state.timer, s = M.remaining(t);
    return `<div class="eyebrow">TIEMPO PARA TI</div><h1>Enfoque</h1><p class="sub">Una sesión, una intención.</p><div class="card focus-box"><div class="clock" id="clock"><div class="clock-inner"><small>${t.mode === 'focus' ? 'Enfoque' : 'Descanso'}</small><strong id="clockValue">${M.fmt(s)}</strong></div></div><div class="focus-info"><h2>${t.mode === 'focus' ? 'Hora de concentrarte' : 'Hora de descansar'}</h2><p>${state.settings.focus} minutos de enfoque, ${state.settings.rest} de descanso. El reloj continúa aunque la isla se contraiga.</p><div class="controls"><button class="primary" data-action="timer">${t.ends ? 'Pausar' : s === (t.mode === 'focus' ? state.settings.focus : state.settings.rest) * 60 ? 'Empezar' : 'Continuar'}</button><button class="secondary" data-action="reset">Reiniciar</button><button class="secondary" data-action="switch">${t.mode === 'focus' ? 'Descanso' : 'Enfoque'}</button></div></div></div><div class="section-head"><h2>Tu progreso</h2></div><div class="row-item">${ico('focus')}<div class="grow"><strong>${t.completed} sesiones completadas</strong><small>Acumuladas en este dispositivo</small></div></div>`;
}
const toggle = (k, name) => `<label class="toggle">${name}<input type="checkbox" data-setting="${k}" ${state.settings[k] ? 'checked' : ''}></label>`;
const num = (k, name, min, max) => `<label class="setting">${name}<input data-setting="${k}" type="number" min="${min}" max="${max}" value="${state.settings[k]}"></label>`;

function settings() {
    const g = state.settings.google;
    return `<div class="eyebrow">PERSONALIZACIÓN</div><h1>Ajustes</h1><p class="sub">Haz de Nucleus tu espacio.</p>${calPanel()}${mediaSettings()}${agentSettings()}<div class="card settings-group"><h2>Comportamiento de la isla</h2>${toggle('hover', 'Desplegar al pasar el cursor')}${toggle('passiveGlass', 'Transparencia cuando no interactúas')}<p class="status">La cápsula se atenúa al alejar el cursor y recupera su contraste al acercarte.</p>${toggle('navLabels', 'Mantener nombres del menú lateral')}${toggle('alwaysOnTop', 'Siempre visible')}${toggle('notifications', 'Notificaciones')}${toggle('startup', 'Iniciar con Windows (versión instalada)')}<label class="toggle">Posición <select data-setting="position"><option value="center" ${state.settings.position === 'center' ? 'selected' : ''}>Superior central</option><option value="right" ${state.settings.position === 'right' ? 'selected' : ''}>Superior derecha</option></select></label></div><div class="card settings-group"><h2>Sesiones y silencio</h2><div class="settings-grid">${num('focus', 'Enfoque · minutos', 1, 180)}${num('rest', 'Descanso · minutos', 1, 60)}${num('quietStart', 'Silencio desde · hora 0–23', 0, 23)}${num('quietEnd', 'Silencio hasta · hora 0–23', 0, 23)}</div></div><div class="card settings-group"><h2>Metas y avisos</h2>${state.habits.map(h => `<div class="settings-grid" style="margin-bottom:8px"><label class="setting">${esc(h.name)} · meta<input type="number" min="1" max="100" data-habit-setting="${esc(h.id)}" data-field="goal" value="${h.goal}"></label><label class="setting">Aviso · minutos (0 = no)<input type="number" min="0" max="720" data-habit-setting="${esc(h.id)}" data-field="interval" value="${h.interval}"></label></div>`).join('')}</div><div class="card settings-group"><h2>Tablero de tareas · Google Sheets</h2><p class="status">${google.connected ? 'Cuenta principal conectada · solo lectura' : 'Conecta la cuenta principal de Google en Mis calendarios.'} El tablero es independiente del calendario activo.</p><div class="settings-grid" style="margin-top:12px"><label class="setting full">URL o ID del tablero de Google Sheets<input data-google="sheet" placeholder="https://docs.google.com/spreadsheets/d/…" value="${esc(g.sheet)}"></label><label class="setting full">Rango con encabezados<input data-google="range" value="${esc(g.range)}"></label>${[
        ['title', 'Columna de título'],
        ['status', 'Columna de estado'],
        ['due', 'Columna de fecha'],
        ['id', 'Columna de ID']
    ].map(([k, n]) => `<label class="setting">${n}<input data-column="${k}" placeholder="Automática" value="${esc(g.columns[k] || '')}"></label>`).join('')}</div><p class="status">${esc(syncError || 'Los datos originales no se modifican.')}</p><button class="secondary" data-action="sync" ${!api || !google.connected || busy ? 'disabled' : ''}>${busy ? 'Actualizando…' : 'Guardar y sincronizar'}</button></div>`;
}

function render() {
    body.dataset.tab = tab;
    body.dataset.navLabels = String(!!state.settings.navLabels);
    $('taskBadge').textContent = pending().length;
    $('connectionLabel').textContent = calActive() ? calName() : 'Modo local';
    paintAssistant();
    const t = state.timer, sec = M.remaining(t);
    $('miniInfo').textContent = t.ends ? `${t.mode === 'focus' ? 'Enfoque' : 'Descanso'} · ${M.fmt(sec)}` : 'Tu espacio personal';
    $('presence').textContent = botPresence();
    if (expanded) {
        const scroll = content.scrollTop;
        content.innerHTML = ({
            home,
            tasks,
            habits,
            focus,
            music,
            agents,
            settings
        }[tab])();
        content.scrollTop = scroll;
        if (tab === 'focus')
            updateClock();
        if (tab === 'music')
            mediaClock();
    }
}

function updateClock() {
    const t = state.timer, s = M.remaining(t), total = (t.mode === 'focus' ? state.settings.focus : state.settings.rest) * 60;
    const c = $('clock');
    if (c) {
        c.style.setProperty('--progress', `${Math.max(0, Math.min(100, 100 * (1 - s / total)))}%`);
        $('clockValue').textContent = M.fmt(s);
    }
}

function resetTimer(mode = state.timer.mode) {
    state.timer = {
        ...state.timer,
        mode,
        ends: 0,
        left: (mode === 'focus' ? state.settings.focus : state.settings.rest) * 60
    };
}

async function sync() {
    if (!api || !google.connected || busy)
        return;
    busy = true;
    syncError = '';
    render();
    try {
        const r = await api.google.sync({ ...state.settings.google, skipCalendar: true });
        if (r.tasks !== null)
            state.remoteTasks = r.tasks;
        syncError = r.errors.join(' · ');
        save();
        say(syncError || 'Tu tablero está actualizado.', 'tasks', syncError ? 'attention' : 'good', false, {
            hint: syncError ? 'Revisa el origen de datos para corregir la sincronización.' : 'Tus tareas remotas ya están listas para consultarse en Nucleus.',
            action: 'Abrir tareas'
        });
    }
    catch (e) {
        syncError = e.message;
        say('No pude actualizar Google. Revisa la conexión.', 'settings', 'attention');
    }
    finally {
        busy = false;
        render();
    }
}

async function googleAction(action) {
    if (!api || busy)
        return;
    busy = true;
    render();
    try {
        google = await api.google[action]();
        if (action === 'disconnect' || (action === 'configure' && !google.connected)) {
            state.events = [];
            state.remoteTasks = [];
            state.syncAt = 0;
            save();
        }
        say(action === 'connect' ? 'Conexión con Google autorizada.' : action === 'disconnect' ? 'Google desconectado.' : 'Credenciales importadas.', 'settings', 'good', false, {
            hint: action === 'disconnect' ? 'Puedes volver a conectar esta cuenta cuando lo necesites.' : 'Ya puedes continuar con la configuración desde Ajustes.',
            action: 'Revisar ajustes'
        });
        syncError = '';
    }
    catch (e) {
        syncError = e.message;
        say('Revisa la configuración de Google.', 'settings', 'attention');
    }
    finally {
        busy = false;
        render();
    }
    if (action === 'connect' && google.connected)
        sync();
}
content.addEventListener('submit', e => {
    e.preventDefault();
    const fcal = new FormData(e.target);
    if (e.target.id === 'calBridge') {
        calDraft = Object.fromEntries(fcal);
        calAction('addBridge', calDraft);
        return;
    }
    if (e.target.id === 'composeForm') {
        composeSubmit(fcal);
        return;
    }
    if (e.target.id === 'calAccount') {
        calAction('addAccount', fcal.get('name'));
        return;
    }
    if (e.target.id === 'calFeed') {
        calDraft = Object.fromEntries(fcal);
        calAction('addFeed', { name: fcal.get('name'), url: fcal.get('url') });
        return;
    }
    if (e.target.id === 'calFile') {
        calAction('import', fcal.get('name'));
        return;
    }
    if (e.target.id === 'addHabit') {
        const f = new FormData(e.target), name = String(f.get('name')).trim(), goal = Math.max(1, Math.min(100, Number(f.get('goal')) || 1));
        if (name) {
            state.habits.push({
                id: uuid(),
                name,
                goal,
                unit: 'veces',
                interval: 0,
                icon: 'activity'
            });
            react('Nuevo hábito listo.', 'habits');
        }
    }
    save();
    render();
});
content.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b)
        return;
    const d = b.dataset;
    if (d.media || d.provider)
        return;
    if (Object.hasOwn(d, 'calMethod')) {
        calMethod = calMethod === d.calMethod ? '' : d.calMethod;
        calDraft = {};
        render();
        return;
    }
    if (d.calHelp) {
        const urls = {
            google: 'https://calendar.google.com/',
            script: 'https://script.google.com/',
            apple: 'https://www.icloud.com/calendar/',
            tasks: 'https://tasks.google.com/'
        };
        if (api)
            api.cal.help(d.calHelp);
        else
            window.open(urls[d.calHelp], '_blank', 'noopener');
        return;
    }
    if (d.compose) {
        composeAction(d.compose);
        return;
    }
    if (d.cal) {
        calAction(d.cal, d.id);
        return;
    }
    if (!Object.keys(d).length)
        return;
    if (d.go) {
        selectTab(d.go);
        return;
    }
    if (d.task) {
        const t = state.tasks.find(x => x.id === d.task);
        if (t) {
            t.done = !t.done;
            if (t.done)
                react('¡Una tarea menos! Buen trabajo.', 'tasks');
        }
    }
    else if (d.deleteTask) {
        state.tasks = state.tasks.filter(t => t.id !== d.deleteTask);
    }
    else if (d.habit) {
        const h = state.habits.find(x => x.id === d.habit);
        if (h) {
            const before = count(h);
            history()[h.id] = Math.max(0, before + Number(d.delta));
            if (Number(d.delta) > 0) {
                state.lastHabit[h.id] = Date.now();
                react(count(h) >= h.goal && before < h.goal ? `¡Meta de ${h.name.toLowerCase()} completada!` : `${h.name}: progreso registrado.`, 'habits');
            }
        }
    }
    else if (d.event) {
        const ev = state.events.find(x => x.id === d.event);
        if (ev?.link) {
            if (api)
                api.google.open(ev.link);
            else if (/^https:\/\/calendar\.google\.com\//.test(ev.link))
                window.open(ev.link, '_blank', 'noopener');
        }
        return;
    }
    else if (d.action) {
        const t = state.timer;
        switch (d.action) {
            case 'timer':
                if (t.ends) {
                    t.left = M.remaining(t);
                    t.ends = 0;
                    say('Sesión en pausa.', 'focus');
                }
                else {
                    t.ends = Date.now() + t.left * 1000;
                    say(t.mode === 'focus' ? 'Empezamos. ¡Tú puedes!' : 'Disfruta tu pausa.', 'focus');
                }
                break;
            case 'reset':
                resetTimer();
                break;
            case 'switch':
                resetTimer(t.mode === 'focus' ? 'rest' : 'focus');
                break;
            case 'sync':
                sync();
                return;
            case 'configure':
            case 'connect':
            case 'disconnect':
                googleAction(d.action);
                return;
        }
    }
    save();
    render();
});
content.addEventListener('input', e => {
    if (e.target.form?.id === 'composeForm')
        composeCapture(e.target.form);
    if (['calFeed', 'calBridge', 'calFile'].includes(e.target.form?.id))
        calDraft = Object.fromEntries(new FormData(e.target.form));
});
content.addEventListener('change', e => {
    const el = e.target, d = el.dataset;
    if (el.id === 'composeKind') {
        composeKind(el.value);
        return;
    }
    if (el.id === 'calendarSelect') {
        calSelect(el.value === '' ? null : calSources()[Number(el.value)]);
        return;
    }
    if (d.setting) {
        const old = state.settings[d.setting];
        let v = el.type === 'checkbox' ? el.checked : el.type === 'number' ? Math.max(Number(el.min), Math.min(Number(el.max), Number(el.value) || 0)) : el.value;
        state.settings[d.setting] = v;
        if ((d.setting === 'focus' || d.setting === 'rest') && old !== v && !state.timer.ends)
            resetTimer();
        api?.settings(state.settings).catch(() => { });
    }
    else if (d.habitSetting) {
        const h = state.habits.find(x => x.id === d.habitSetting);
        if (h)
            h[d.field] = Math.max(Number(el.min), Math.min(Number(el.max), Number(el.value) || 0));
    }
    else if (d.google) {
        state.settings.google[d.google] = el.value.trim();
    }
    else if (d.column) {
        state.settings.google.columns[d.column] = el.value.trim();
    }
    save();
    if (d.setting === 'navLabels')
        body.dataset.navLabels = String(!!state.settings.navLabels);
    if (d.setting || d.habitSetting)
        el.value = el.type === 'checkbox' ? el.value : String(d.setting ? state.settings[d.setting] : state.habits.find(x => x.id === d.habitSetting)[d.field]);
});

function tick() {
    const now = Date.now(), t = state.timer;
    if (t.ends && M.remaining(t, now) === 0) {
        if (t.mode === 'focus') {
            t.completed++;
            resetTimer('rest');
            react('¡Sesión completada! Tómate un descanso.', 'focus');
        }
        else {
            resetTimer('focus');
            react('Descanso terminado. ¿Otra sesión?', 'focus');
        }
        if (state.settings.notifications && !M.quiet(new Date().getHours(), state.settings.quietStart, state.settings.quietEnd))
            api?.notify(msg).catch(() => { });
        save();
        render();
    }
    const listening = syncListening(), list = bots(), sleep = !listening && !t.ends && !list.some(b => b.classList.contains('celebrate')) && now - lastActivity > 30000;
    if (sleep && !anySleeping()) {
        clearTimeout(animationTimeout);
        clearTimeout(gazeTimeout);
        for (const bot of list) {
            bot.classList.remove('waking', 'greeting', 'wink', 'tracking', 'checking');
            bot.style.setProperty('--gx', '0px');
            bot.style.setProperty('--gy', '0px');
            bot.classList.add('sleeping');
        }
        resetSleepPeek();
    }
    else if (!sleep && anySleeping())
        wake();
    if (sleep && now >= sleepPeekAt && !sleepPeekTimer)
        sleepPeek();
    $('presence').textContent = botPresence();
    $('miniInfo').textContent = t.ends ? `${t.mode === 'focus' ? 'Enfoque' : 'Descanso'} · ${M.fmt(M.remaining(t, now))}` : 'Tu espacio personal';
    if (tab === 'focus')
        updateClock();
    unifiedPaint();
    const day = M.dayKey();
    if (day !== lastDay) {
        lastDay = day;
        save();
        render();
    }
}

function reminders() {
    if (!state.settings.notifications || M.quiet(new Date().getHours(), state.settings.quietStart, state.settings.quietEnd))
        return;
    const now = Date.now();
    for (const h of state.habits) {
        if (!h.interval || count(h) >= h.goal)
            continue;
        const last = Math.max(state.lastReminder[h.id] || 0, state.lastHabit[h.id] || 0);
        if (!last) {
            state.lastReminder[h.id] = now;
            continue;
        }
        if (now - last >= h.interval * 60000) {
            state.lastReminder[h.id] = now;
            say(`Atiende esto: ${h.name}`, 'habits', 'attention', true, {
                hint: `Llevas un rato sin registrar ${h.name.toLowerCase()}. Tómate un momento ahora.`,
                action: 'Ver hábitos'
            });
            break;
        }
    }
    for (const ev of upcoming()) {
        if (ev.allDay)
            continue;
        const delta = Date.parse(ev.start) - now, key = 'event:' + calKey(calActive()) + ':' + ev.id + ':' + ev.start;
        if (delta >= 0 && delta <= 5 * 60000 && !state.lastReminder[key]) {
            state.lastReminder[key] = now;
            say(`Próximo evento: ${ev.title}`, 'tasks', 'attention', true, {
                hint: `Empieza a las ${eventTime(ev)}. Revisa si necesitas prepararte o salir con tiempo.`,
                action: 'Ver agenda'
            });
            break;
        }
    }
    save();
}
api?.settings(state.settings).catch(() => { });
calBoot().then(() => {
    if (google.connected && state.settings.google.sheet)
        sync();
});
setInterval(tick, 1000);
setInterval(reminders, 30000);
setInterval(() => {
    if (calReady && calActive())
        calRefresh({ silent: true });
    if (google.connected && state.settings.google.sheet)
        sync();
}, 15 * 60000);
render();
guide('home');
tick();
reminders();
mediaStart();
