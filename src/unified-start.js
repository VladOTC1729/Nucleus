'use strict';
for (const b of document.querySelectorAll('#nav button')) {
    const txt = [...b.childNodes].find(n => n.nodeType === 3 && n.textContent.trim());
    if (txt) {
        const span = document.createElement('span');
        span.className = 'nav-text';
        span.textContent = txt.textContent;
        b.replaceChild(span, txt);
    }
    b.setAttribute('aria-label', b.querySelector('.nav-text')?.textContent || b.dataset.tab);
    b.title = b.getAttribute('aria-label');
}
for (const [id, k] of Object.entries(liveTargets))
    $(id).onclick = () => k === 'full' ? requestExpand(true) : quickOpen(k);
$('quick').addEventListener('click', e => {
    const a = e.target.closest('[data-quick-action]')?.dataset.quickAction;
    if (!a)
        return;
    if (a.startsWith('open-'))
        openModule(a === 'open-notice' ? msgTab : a.slice(5));
    else if (a === 'timer' || a === 'reset')
        timerQuick(a);
    else if (a === 'mute')
        volumeRequest('mute');
    else
        mediaCommand(a);
});
document.addEventListener('pointerdown', e => {
    if (e.target.closest('#quick, #content')) {
        interactionUntil = performance.now() + 350;
        islandHold();
    }
});
for (const host of [$('quick'), content]) {
    host.addEventListener('input', e => {
        const id = e.target.id;
        if (['qVolume', 'fullVolume'].includes(id)) {
            interactionUntil = performance.now() + 450;
            $(id === 'qVolume' ? 'qVolText' : 'fullVolText').textContent = e.target.value + '%';
        }
        if (['qSeek', 'fullSeek'].includes(id)) {
            interactionUntil = performance.now() + 450;
            $(id === 'qSeek' ? 'qElapsed' : 'mediaElapsed').textContent = M.fmt(Number(e.target.value));
        }
    });
    host.addEventListener('change', e => {
        const id = e.target.id;
        interactionUntil = performance.now() + 350;
        if (['qVolume', 'fullVolume'].includes(id))
            volumeRequest('set', Number(e.target.value));
        if (['qSeek', 'fullSeek'].includes(id))
            mediaCommand('seek', Number(e.target.value));
    });
}
content.addEventListener('click', async (e) => {
    const prep = e.target.closest('[data-agent-prepare]'), help = e.target.closest('[data-agent-help]');
    if (prep) {
        const out = $('agentConnectResult');
        try {
            if (!api)
                throw Error('Disponible en Windows.');
            const folder = await api.agents.prepare();
            if (out)
                out.textContent = 'Archivos preparados en ' + folder;
        }
        catch (err) {
            if (out)
                out.textContent = err.message;
        }
        return;
    }
    if (help) {
        api?.agents.help(help.dataset.agentHelp).catch(() => { });
        return;
    }
    if (e.target.closest('[data-agent-folder]'))
        api?.agents.folder().catch(() => { });
    if (e.target.closest('[data-volume-mute]'))
        volumeRequest('mute');
});
let lastRegion = '';

function reportRegion() {
    const r = $('island').getBoundingClientRect(), v = { x: r.x, y: r.y, width: r.width, height: r.height }, k = JSON.stringify(v);
    if (k !== lastRegion) {
        lastRegion = k;
        api?.region(v).catch(() => { });
    }
    requestAnimationFrame(reportRegion);
}
reportRegion();
setInterval(unifiedPaint, 200);
setInterval(() => volumeRequest(), 5000);
setInterval(agentRefresh, 4000);
volumeRequest();
agentRefresh();
unifiedPaint();
