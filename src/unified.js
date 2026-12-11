'use strict';
let interactionUntil = 0, volumeError = '';
let quickKind = '', unifiedBlock = false, unifiedHover = '', unifiedSince = 0, unifiedOutside = 0, quickSignature = '', volumeLevel = null, volumeMuted = false, volumeBusy = false, volumePending = null, volumeOld = 65, agentData = [], agentPath = '', agentError = '';
let glassState = { awaySince: null, passive: false };

function paintGlass(x, y, r) {
    glassState = IslandState.glassStep(glassState, {
        now: performance.now(),
        stage,
        enabled: state.settings.passiveGlass !== false,
        x,
        y,
        rect: r
    });
    body.dataset.passiveGlass = String(glassState.passive);
}
const liveTargets = { liveMusic: 'music', liveFocus: 'focus', liveAgents: 'agents', liveNotice: 'notice', core: 'full' };

function openModule(t) {
    selectTab(t);
    requestExpand(true);
}

function quickOpen(k) {
    if (!['music', 'focus', 'agents', 'notice'].includes(k))
        return;
    quickKind = k;
    quickSignature = '';
    windowState('quick');
    $('quick').hidden = false;
    unifiedPaint();
}

function unifiedCursor(x, y) {
    const r = $('island').getBoundingClientRect();
    paintGlass(x, y, r);
    const inside = x >= r.left && x <= r.right && y >= r.top && y <= r.bottom, now = Date.now();
    if (!inside) {
        if (document.querySelector('input:active') || performance.now() < interactionUntil)
            return;
        unifiedHover = '';
        if (unifiedBlock)
            unifiedBlock = false;
        unifiedOutside ||= now;
        if (stage !== 'tab' && !pinned && !composeBusy && !calBusy && now - unifiedOutside >= 650) {
            windowState('tab');
        }
        return;
    }
    unifiedOutside = 0;
    if (unifiedBlock || !state.settings.hover || stage === 'full')
        return;
    const el = document.elementFromPoint(x, y)?.closest('button');
    const k = liveTargets[el?.id] || '';
    if (k !== unifiedHover) {
        unifiedHover = k;
        unifiedSince = now;
    }
    if (k && now - unifiedSince >= (k === 'full' ? 750 : 260)) {
        if (k === 'full') {
            windowState('full');
        }
        else if (stage !== 'quick' || quickKind !== k) {
            quickOpen(k);
        }
        unifiedHover = '';
    }
}

function unifiedPaint() {
    const s = state.settings.mediaEnabled ? mediaActive() : null, t = state.timer, core = $('core'), bot = $('bot');
    if (!core)
        return;
    const cls = 'bot core ' + [...bot.classList].filter(c => c !== 'bot').join(' ');
    if (core.className !== cls)
        core.className = cls;
    core.style.setProperty('--gx', bot.style.getPropertyValue('--gx'));
    core.style.setProperty('--gy', bot.style.getPropertyValue('--gy'));
    $('liveMusic').hidden = !(s?.playing || quickKind === 'music');
    $('liveFocus').hidden = !(t.ends || quickKind === 'focus');
    $('liveAgents').hidden = !(agentData.some(a => a.active) || quickKind === 'agents');
    $('liveNotice').hidden = $('nudge').hidden || assistantState.kind === 'info';
    $('agentCount').textContent = agentData.filter(a => a.active).length + ' IA';
    const art = artHtml(s);
    if ($('liveCover').dataset.art !== art) {
        $('liveCover').innerHTML = art;
        $('liveCover').dataset.art = art;
    }
    $('miniTime').textContent = M.fmt(M.remaining(t));
    const total = (t.mode === 'focus' ? state.settings.focus : state.settings.rest) * 60, ring = Math.max(0, Math.min(100, 100 * M.remaining(t) / total));
    $('miniRing').style.setProperty('--ring', ring + '%');
    $('island').style.setProperty('--compact-width', Math.max(122, $('compact').scrollWidth + 4) + 'px');
    $('quick').hidden = stage !== 'quick';
    for (const [id, k] of Object.entries(liveTargets))
        $(id).setAttribute('aria-expanded', String(stage === 'quick' && k === quickKind));
    if (stage === 'quick')
        quickPaint(s, ring);
}
const quickButton = (action, icon, label, disabled = false, main = false) => `<button class="round-control ${main ? 'main-control' : ''}" data-quick-action="${action}" title="${label}" aria-label="${label}" ${disabled ? 'disabled' : ''}>${ico(icon)}</button>`;

function mediaPosition(s) {
    return s ? Math.max(0, Math.min(s.duration || Infinity, (Number(s.position) || 0) + (s.playing ? Math.max(0, (Date.now() - mediaAt) / 1000) : 0))) : 0;
}

function quickPaint(s, ring) {
    const q = $('quick'), t = state.timer;
    let sig = JSON.stringify([
        quickKind,
        s?.source,
        s?.title,
        s?.artist,
        s?.playing,
        s?.art,
        s?.duration,
        s?.seek,
        s?.previous,
        s?.next,
        s?.toggle,
        mediaBusy,
        mediaError,
        t.mode,
        !!t.ends,
        agentData,
        assistantState
    ]);
    const changed = quickSignature !== sig;
    const interacting = q.querySelector('input:active,button:active') || performance.now() < interactionUntil;
    if (changed && !interacting) {
        quickSignature = sig;
        if (quickKind === 'music') {
            q.innerHTML = s ? `<div class="quick-module quick-module-music"><div class="quick-side"><button class="quick-cover scenic-cover" data-quick-action="open-music" aria-label="Abrir módulo Música">${artHtml(s)}<span class="open-mark">${ico('open')}</span></button></div><div class="quick-body"><div class="quick-copy"><strong>${esc(s.title || 'Sin título')}</strong><small>${esc(s.artist || s.album || mediaLabel(s))}</small><div class="quick-status">${s.playing ? '● Reproduciendo' : 'Ⅱ En pausa'}</div></div><div class="quick-time"><span id="qElapsed">—</span><input id="qSeek" aria-label="Posición de reproducción" class="quick-range" type="range" min="0" max="${Math.max(1, Math.floor(s.duration || 0))}" ${!s.seek || !s.duration ? 'disabled' : ''}><span>${s.duration ? M.fmt(Math.floor(s.duration)) : '—'}</span></div><div class="quick-controls sleek-controls">${quickButton('previous', 'prev', 'Anterior', !s.previous || mediaBusy)}${quickButton('toggle', s.playing ? 'pause' : 'play', s.playing ? 'Pausar' : 'Reproducir', !s.toggle || mediaBusy, true)}${quickButton('next', 'next', 'Siguiente', !s.next || mediaBusy)}</div></div><div class="volume-rail side-volume"><span id="qVolText">—</span><input id="qVolume" class="quick-range" type="range" min="0" max="100" aria-label="Volumen general de Windows" title="Volumen general de Windows"><button data-quick-action="mute" title="Silenciar volumen general" aria-label="Silenciar volumen general">${ico('volume')}</button></div></div><p class="quick-error" ${mediaError ? '' : 'hidden'}>${esc(mediaError)}</p><p id="qVolumeDiagnostic" class="quick-error" hidden></p>` : empty('No hay sesión multimedia disponible.');
            $('island').style.setProperty('--quick-height', '224px');
        }
        else if (quickKind === 'focus') {
            q.innerHTML = `<div class="quick-module quick-module-focus"><div class="quick-side"><button class="focus-link quick-focus-link" data-quick-action="open-focus" aria-label="Abrir módulo Enfoque"><div class="live-ring" id="qFocusRing"></div><span class="open-mark">${ico('open')}</span></button></div><div class="quick-body"><div class="quick-focus-time"><strong id="qFocusTime"></strong><small>${t.ends ? (t.mode === 'focus' ? 'En concentración' : 'En descanso') : 'En pausa'}</small></div><div class="quick-controls sleek-controls">${quickButton('timer', t.ends ? 'pause' : 'play', t.ends ? 'Pausar' : 'Reanudar', false, true)}${quickButton('reset', 'reset', 'Reiniciar')}</div><p class="quick-foot">${t.completed} sesiones completadas · el tiempo continúa al cerrar.</p></div></div>`;
            $('island').style.setProperty('--quick-height', '148px');
        }
        else if (quickKind === 'agents') {
            const active = agentData.filter(a => a.active);
            q.innerHTML = `<div class="quick-module quick-module-agents"><div class="quick-side"><button class="quick-emblem" data-quick-action="open-agents" aria-label="Abrir módulo de agentes">${ico('agents')}<span class="open-mark">${ico('open')}</span></button></div><div class="quick-body">${active.length ? active.slice(0, 2).map(a => `<div class="quick-line"><strong>${esc(a.name)}</strong><small>${esc(a.status)}</small></div>`).join('') : `<div class="quick-line"><strong>Sin agentes activos</strong><small>Abre el módulo para revisar conectores y estados.</small></div>`}<div class="quick-chipline">${active.slice(0, 3).map(a => `<span class="pill">${a.usage != null ? esc(String(a.usage)) + '%' : a.windows?.length ? esc(String(Math.round(a.windows[0].used))) + '%' : 'activo'}</span>`).join('') || '<span class="pill">Monitor local</span>'}</div></div></div>`;
            $('island').style.setProperty('--quick-height', '150px');
        }
        else {
            q.innerHTML = `<div class="quick-module quick-module-notice"><div class="quick-side"><button class="quick-emblem" data-quick-action="open-notice" aria-label="Abrir detalle del aviso">${ico('spark')}<span class="open-mark">${ico('open')}</span></button></div><div class="quick-body"><div class="quick-line"><strong>${esc(assistantState.label)}</strong><small>${esc(assistantState.text)}</small></div><div class="quick-chipline"><span class="pill">${esc(assistantState.action || 'Ver detalle')}</span></div></div></div>`;
            $('island').style.setProperty('--quick-height', '136px');
        }
    }
    if ($('qElapsed') && !$('qSeek')?.matches(':active'))
        $('qElapsed').textContent = M.fmt(Math.floor(mediaPosition(s)));
    if ($('qSeek') && !$('qSeek').matches(':active') && performance.now() >= interactionUntil)
        $('qSeek').value = Math.floor(mediaPosition(s));
    if ($('qFocusTime'))
        $('qFocusTime').textContent = M.fmt(M.remaining(t));
    if ($('qFocusRing'))
        $('qFocusRing').style.setProperty('--ring', ring + '%');
    paintVolume();
}

function paintVolume() {
    for (const id of ['qVolume', 'fullVolume']) {
        const e = $(id);
        if (e) {
            e.disabled = volumeLevel === null;
            if (!e.matches(':active') && performance.now() >= interactionUntil)
                e.value = volumeMuted ? 0 : volumeLevel ?? 0;
        }
    }
    for (const id of ['qVolumeDiagnostic', 'volumeDiagnostic']) {
        const e = $(id);
        if (e) {
            e.textContent = volumeError;
            e.hidden = !volumeError;
        }
    }
    for (const id of ['qVolText', 'fullVolText']) {
        const e = $(id);
        if (e && !document.querySelector('input:active')) {
            e.textContent = volumeLevel === null ? '—' : (volumeMuted ? '0' : volumeLevel) + '%';
            e.title = volumeError || 'Volumen general de Windows';
        }
    }
}

async function volumeRequest(action = 'get', value) {
    if (volumeBusy) {
        if (action !== 'get')
            volumePending = [action, value];
        return;
    }
    volumeBusy = true;
    try {
        if (api) {
            const r = await api.volume({ action, value });
            if (!r.ok)
                throw Error(r.error);
            volumeLevel = r.volume;
            volumeMuted = r.muted;
            volumeError = '';
        }
        else {
            if (action === 'set') {
                volumeLevel = value;
                volumeMuted = false;
            }
            else if (action === 'mute')
                volumeMuted = !volumeMuted;
            else
                volumeLevel ??= 65;
        }
    }
    catch (e) {
        volumeError = String(e.message || e);
        if (action === 'get')
            volumeLevel = null;
    }
    finally {
        volumeBusy = false;
        paintVolume();
        if (volumePending) {
            const args = volumePending;
            volumePending = null;
            volumeRequest(...args);
        }
    }
}

function timerQuick(action) {
    const t = state.timer;
    if (action === 'reset')
        resetTimer();
    else if (t.ends) {
        t.left = M.remaining(t);
        t.ends = 0;
    }
    else {
        t.ends = Date.now() + t.left * 1000;
    }
    save();
    quickSignature = '';
    unifiedPaint();
}

function agentIdentity(name) {
    const kind = name === 'Claude Code' ? 'claude' : name === 'Codex' ? 'codex' : 'other';
    return `<span class="agent-emblem agent-${kind}" aria-hidden="true">${kind === 'claude' ? '✳' : kind === 'codex' ? '&gt;_' : ico('agents')}</span>`;
}

function agents() {
    const active = agentData.filter(a => a.active).length;
    const fmtDate = v => v ? new Date(v).toLocaleString('es-MX') : '—';
    const meter = (label, value) => `<div class="agent-meter"><span>${esc(label)}</span><b>${Math.round(value)}%</b></div><div class="progress"><i style="width:${Math.max(0, Math.min(100, value))}%"></i></div>`;
    const names = [...new Set(['Claude Code', 'Codex', ...agentData.map(a => a.name)])];
    const tasks = agentData.reduce((n, a) => n + a.tasks.length, 0);
    const cards = names.map(name => {
        const rows = agentData.filter(a => a.name === name), running = rows.filter(a => a.active).length;
        return `<article class="card agent-card"><div class="agent-header">${agentIdentity(name)}<div class="grow"><h2>${esc(name)}</h2><small class="muted">${rows.length ? rows.length + ' fuentes / sesiones' : 'Sin datos recibidos'}</small></div><span class="agent-state ${running ? 'is-active' : ''}"><i></i>${running ? running + ' activos' : rows.length ? 'Sin actividad reciente' : 'No conectado'}</span></div>${rows.map(a => `<details class="agent-detail" open><summary>${esc(a.project || a.source)} · ${esc(a.status)}</summary><p class="status">${esc(a.model || '')} ${esc(a.detail || '')} · ${esc(fmtDate(a.updatedAt))}</p>${a.windows.map(w => meter(w.label, w.used) + `<small class="muted">Reinicio: ${esc(fmtDate(w.reset ? w.reset * 1000 : null))}</small>`).join('')}${a.context !== null ? meter('Contexto', a.context) : ''}${a.usage !== null ? meter('Uso informado', a.usage) : ''}<div class="agent-resources">${a.cost !== null ? `<span>Coste estimado <b>US$${a.cost.toFixed(3)}</b></span>` : ''}${a.tokens !== null ? `<span>Tokens históricos <b>${a.tokens.toLocaleString()}</b></span>` : ''}${a.resetCredits !== null ? `<span>Créditos de reinicio <b>${a.resetCredits}</b></span>` : ''}${a.creditsBalance ? `<span>Saldo informado <b>${esc(a.creditsBalance)}</b></span>` : ''}</div>${a.tasks.length ? `<div class="agent-tasks">${a.tasks.map(t => `<div><strong>${esc(t.title)}</strong><small>${esc(t.status)} · ${esc(t.project)}</small></div>`).join('')}</div>` : ''}</details>`).join('')}</article>`;
    }).join('');
    return `<div class="eyebrow">AGENT HUB</div><h1>Agentes IA</h1><p class="sub">Tu actividad y recursos, en un solo lugar.</p><div class="agent-overview"><div><small>En ejecución</small><strong>${active}</strong></div><div><small>Servicios con datos</small><strong>${new Set(agentData.map(a => a.name)).size}</strong></div><div><small>Tareas informadas</small><strong>${tasks}</strong></div></div>${cards}${agentData.length ? '' : '<p class="agent-help-text">Configura tus servicios en Ajustes → Servicios de IA. Aquí solo aparecerán los datos recibidos.</p>'}`;
}

function agentSettings() {
    return `<div class="card settings-group agent-settings" id="agentSettings"><div class="eyebrow">CONEXIONES</div><h2>Servicios de IA</h2><p class="status">Configura los conectores aquí. El módulo Agentes IA queda reservado a actividad y recursos.</p><details class="agent-method"><summary>${agentIdentity('Claude Code')}<span><b>Claude Code</b><small>Hooks y Status Line</small></span></summary><p class="status">Prepara los archivos, ejecuta Conectar-Claude.bat y reinicia Claude Code. Se guarda un respaldo.</p><button class="secondary" data-agent-prepare>Preparar conexión</button> <button class="secondary" data-agent-help="claudeDocs">Guía oficial</button> <button class="secondary" data-agent-help="claude">Ver consumo</button></details><details class="agent-method"><summary>${agentIdentity('Codex')}<span><b>Codex</b><small>App Server y Hooks</small></span></summary><p class="status">Prepara los archivos, ejecuta Conectar-Codex.bat y después Consultar-Codex.bat con el CLI autenticado.</p><button class="secondary" data-agent-prepare>Preparar conexión</button> <button class="secondary" data-agent-help="codexDocs">Guía oficial</button> <button class="secondary" data-agent-help="codex">Ver consumo</button></details><details class="agent-method"><summary>${agentIdentity('Otro')}<span><b>Otros agentes</b><small>JSON local</small></span></summary><p class="status">Usa el ejemplo de metadatos. No incluye tokens ni contraseñas.</p><button class="secondary" data-agent-prepare>Preparar archivos</button> <button class="secondary" data-agent-folder>Carpeta de datos</button></details><p class="status" id="agentConnectResult" role="status">Los datos se actualizan al recibir eventos o ejecutar la consulta.</p></div>`;
}

async function agentRefresh() {
    if (!api)
        return;
    try {
        const r = await api.agents.status();
        const old = JSON.stringify(agentData);
        agentData = r.agents;
        agentPath = r.path;
        agentError = r.error || '';
        if (old !== JSON.stringify(agentData) && expanded && tab === 'agents' && !content.querySelector('details[open].agent-method'))
            render();
        unifiedPaint();
    }
    catch {
        agentError = 'Monitor local no disponible';
    }
}
