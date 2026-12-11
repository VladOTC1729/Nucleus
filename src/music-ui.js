'use strict';
let mediaSessions = [], mediaError = '', mediaBusy = false, mediaPolling = null, mediaStarted = false, mediaDemoIndex = 0, mediaDemoPlaying = true, mediaDemoPosition = 42, mediaAt = 0;
const mediaDemoTracks = [
    ['Quiet morning', 'Nucleus · Ambient'],
    ['Blue hour', 'Nucleus · Ambient'],
    ['Deep focus', 'Nucleus · Studio']
];

function mediaLabel(s) {
    if (!s)
        return '';
    const v = s.source.toLowerCase();
    return v.includes('applemusic') ? 'Apple Music' : v.includes('spotify') ? 'Spotify' : v.includes('chrome') ? 'Chrome' : v.includes('edge') ? 'Edge' : v.includes('firefox') ? 'Firefox' : v.includes('youtube') ? 'YouTube Music' : s.source.split('!')[0].slice(0, 55);
}

function mediaActive() {
    return mediaSessions.find(x => state.settings.mediaSource && x.source === state.settings.mediaSource) || (!state.settings.mediaSource ? (mediaSessions.find(x => x.current && x.playing) || mediaSessions.find(x => x.playing) || mediaSessions.find(x => x.current) || mediaSessions[0]) : null);
}

function artHtml(s) {
    const fallback = NucleusCovers.forTrack(s);
    const real = s?.art && /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s.art) ? `<img class="art-real" alt="" src="${esc(s.art)}">` : '';
    return `<span class="cover-stack"><img class="art-local" alt="" src="${fallback.uri}">${real}</span>`;
}
// A corrupt image must not hide the local artwork; capture non-bubbling image errors.
document.addEventListener('error', e => {
    if (e.target?.classList?.contains('art-real'))
        e.target.hidden = true;
}, true);

function mediaDemo() {
    const [title, artist] = mediaDemoTracks[mediaDemoIndex];
    return [
        {
            id: 'demo',
            source: 'YouTube Music · demo',
            title,
            artist,
            album: 'Demostración',
            playing: mediaDemoPlaying,
            current: true,
            previous: true,
            next: true,
            toggle: true,
            position: mediaDemoPosition,
            duration: 220,
            seek: true,
            art: ''
        }
    ];
}

function mediaMini() {
    syncListening();
    const s = state.settings.mediaEnabled ? mediaActive() : null;
    body.dataset.hasMedia = String(!!s);
    body.dataset.playing = String(!!s?.playing);
    $('tabLabel').textContent = s?.playing ? 'Música' : state.timer.ends ? M.fmt(M.remaining(state.timer)) : 'nucleus.';
    $('peekMedia').hidden = !s;
    $('peekToggle').hidden = !s;
    $('peekNext').hidden = !s;
    $('peekToggle').disabled = mediaBusy || !s?.toggle;
    $('peekNext').disabled = mediaBusy || !s?.next;
    $('peekToggle').textContent = s?.playing ? 'Ⅱ' : '▶';
    $('peekToggle').title = s?.playing ? 'Pausar' : 'Reproducir';
    $('miniTitle').textContent = s?.title || '';
    $('miniArtist').textContent = s?.artist || mediaLabel(s);
    const art = artHtml(s);
    if ($('miniArt').dataset.art !== art) {
        $('miniArt').innerHTML = art;
        $('miniArt').dataset.art = art;
    }
}

function mediaSettings() {
    return `<div class="card settings-group"><h2>Música y multimedia</h2>${toggle('mediaEnabled', 'Detectar reproductores de Windows')}<p class="status">Nucleus lee la sesión multimedia del sistema. No solicita contraseñas de música. Puedes escoger una fuente en Música.</p><details class="cover-gallery-details"><summary>Portadas locales · ${NucleusCovers.covers.length} diseños</summary><p class="status">Se eligen según la canción cuando no hay una portada válida.</p><div class="cover-gallery">${NucleusCovers.covers.map(c => `<div><img src="${c.uri}" alt=""><small>${esc(c.name)}</small></div>`).join('')}</div></details></div>`;
}

function music() {
    const s = mediaActive(), sources = [...new Map(mediaSessions.map(x => [x.source, x])).values()];
    return `<div class="music-heading"><div><div class="eyebrow">NOW PLAYING</div><h1>Música</h1></div><label class="setting music-pick">Reproductor activo<select id="mediaSource"><option value="">Automático · sesión actual</option>${state.settings.mediaSource && !sources.some(x => x.source === state.settings.mediaSource) ? `<option selected value="${esc(state.settings.mediaSource)}">Fuente no disponible</option>` : ''}${sources.map(x => `<option value="${esc(x.source)}" ${x.source === state.settings.mediaSource ? 'selected' : ''}>${esc(mediaLabel(x))} · ${esc(x.title)}</option>`).join('')}</select></label></div><div class="card music-player-card">${s ? `<div class="music-card music-redesign"><div class="album-art">${artHtml(s)}</div><div class="grow"><div class="eyebrow">${esc(mediaLabel(s))}</div><h2>${esc(s.title || 'Sin título')}</h2><p class="muted">${esc(s.artist || s.album || '')} <span class="play-label">· ${s.playing ? 'Reproduciendo' : 'En pausa'}</span></p><input id="fullSeek" type="range" class="quick-range full-seek" min="0" max="${Math.max(1, Math.floor(s.duration || 0))}" aria-label="Posición de reproducción" ${!s.seek || !s.duration ? 'disabled' : ''}><div class="music-time"><span id="mediaElapsed">—</span><span>${s.duration ? M.fmt(Math.floor(s.duration)) : '—'}</span></div><div class="music-controls"><button class="round-control" data-media="previous" ${!s.previous || mediaBusy ? 'disabled' : ''} aria-label="Anterior">${ico('prev')}</button><button class="round-control main-control" data-media="toggle" ${!s.toggle || mediaBusy ? 'disabled' : ''}>${ico(s.playing ? 'pause' : 'play')}</button><button class="round-control" data-media="next" ${!s.next || mediaBusy ? 'disabled' : ''} aria-label="Siguiente">${ico('next')}</button><div class="wave" aria-hidden="true"><i></i><i></i><i></i><i></i></div></div><div class="full-volume"><button class="round-control" data-volume-mute aria-label="Silenciar volumen general">${ico('volume')}</button><input id="fullVolume" type="range" min="0" max="100" aria-label="Volumen general de Windows" class="quick-range" value="${volumeLevel ?? 0}" ${volumeLevel === null ? 'disabled' : ''}><span id="fullVolText">${volumeLevel ?? '—'}%</span></div><small class="muted">Volumen general de Windows</small><p class="status" id="volumeDiagnostic" hidden></p>${!s.seek ? '<p class="status">Este reproductor no ofrece desplazamiento de posición a Windows.</p>' : ''}</div></div>` : empty(state.settings.mediaEnabled ? 'Abre tu reproductor y comienza una canción. Windows debe mostrar sus controles multimedia.' : 'Detección desactivada en Ajustes.')}<div class="music-state-row"><div class="music-state" role="status">${esc(mediaError || (mediaBusy ? 'Enviando comando…' : s ? (api ? 'Sesión de Windows' : 'Demostración sin audio') : 'Esperando una sesión multimedia.'))}</div><button class="secondary" data-media="refresh" ${mediaBusy ? 'disabled' : ''}>Actualizar</button></div></div><div class="card settings-group"><h2>Abrir servicio</h2><p class="status">Inicia sesión en tu propio navegador o reproductor. Nucleus no reproduce ni descarga audio.</p><div class="music-providers"><button class="secondary" data-provider="apple">Apple Music</button><button class="secondary" data-provider="youtube">YouTube Music</button><button class="secondary" data-provider="spotify">Spotify</button></div></div>`;
}

function mediaClock() {
    const s = mediaActive(), e = $('mediaElapsed'), p = $('fullSeek');
    if (!s || !p || !e)
        return;
    const n = Math.floor(mediaPosition(s));
    if (!p.matches(':active') && performance.now() >= interactionUntil) {
        p.value = n;
        e.textContent = s.duration ? M.fmt(n) : '—';
    }
}
let mediaLastSignature = '';

function mediaRender() {
    mediaMini();
    unifiedPaint();
    const s = mediaActive(), sig = JSON.stringify([
        s?.source,
        s?.title,
        s?.artist,
        s?.art,
        s?.playing,
        s?.seek,
        s?.previous,
        s?.next,
        s?.toggle,
        s?.duration,
        mediaError,
        mediaBusy,
        mediaSessions.map(x => x.source)
    ]);
    if (expanded && tab === 'music' && sig !== mediaLastSignature && !content.querySelector('select:focus,input:active,button:active') && performance.now() >= interactionUntil) {
        mediaLastSignature = sig;
        render();
    }
    mediaClock();
    paintVolume();
}

async function mediaRefresh(force = false) {
    if (mediaPolling)
        return mediaPolling;
    if (mediaBusy && !force)
        return;
    if (!state.settings.mediaEnabled) {
        mediaSessions = [];
        mediaError = '';
        mediaRender();
        return;
    }
    mediaPolling = (async () => {
        await Promise.resolve();
        try {
            if (api) {
                const r = await api.media.request({ action: 'list', preferred: state.settings.mediaSource });
                if (!r.ok)
                    throw Error(r.error);
                mediaSessions = Array.isArray(r.sessions) ? r.sessions : [];
            }
            else {
                if (mediaDemoPlaying && mediaAt)
                    mediaDemoPosition = Math.min(220, mediaDemoPosition + (Date.now() - mediaAt) / 1000);
                mediaSessions = mediaDemo();
            }
            mediaAt = Date.now();
            if (!mediaBusy && !mediaError)
                mediaError = '';
        }
        catch (e) {
            mediaError = e.message;
        }
        finally {
            mediaPolling = null;
            mediaRender();
        }
    })();
    return mediaPolling;
}

async function mediaCommand(action, value) {
    if (action === 'refresh') {
        mediaError = '';
        await mediaRefresh();
        return;
    }
    const initial = mediaActive();
    if (!initial || mediaBusy)
        return;
    mediaBusy = true;
    mediaError = '';
    for (const b of document.querySelectorAll('[data-media]:not([data-media=refresh]),#quick [data-quick-action=previous],#quick [data-quick-action=toggle],#quick [data-quick-action=next]'))
        b.disabled = true;
    try {
        if (mediaPolling)
            await mediaPolling;
        const s = mediaActive();
        if (!s || s.source !== initial.source)
            throw Error('La sesión cambió. Selecciona el reproductor nuevamente.');
        if (api) {
            const r = await api.media.request({
                action,
                source: s.source,
                title: s.title,
                value,
                preferred: state.settings.mediaSource || s.source
            });
            if (!r.ok)
                throw Error(r.error);
        }
        else {
            if (action === 'toggle') {
                if (mediaDemoPlaying)
                    mediaDemoPosition += Math.max(0, (Date.now() - mediaAt) / 1000);
                mediaDemoPlaying = !mediaDemoPlaying;
            }
            else if (action === 'seek') {
                mediaDemoPosition = value;
            }
            else {
                mediaDemoIndex = (mediaDemoIndex + (action === 'next' ? 1 : 2)) % 3;
                mediaDemoPosition = 0;
            }
            mediaAt = Date.now();
        }
        await new Promise(r => setTimeout(r, 250));
        await mediaRefresh(true);
    }
    catch (e) {
        mediaError = e.message;
    }
    finally {
        mediaBusy = false;
        mediaLastSignature = '';
        quickSignature = '';
        mediaRender();
        setTimeout(mediaRender, 400);
    }
}

function mediaStart() {
    if (mediaStarted)
        return;
    mediaStarted = true;
    mediaRefresh();
    setInterval(mediaRefresh, 4500);
    setInterval(() => {
        mediaRender();
    }, 1000);
    $('peekToggle').onclick = () => {
        islandHold();
        mediaCommand('toggle');
    };
    $('peekNext').onclick = () => {
        islandHold();
        mediaCommand('next');
    };
    $('peekOpen').onclick = () => {
        if (mediaActive())
            selectTab('music');
        requestExpand(true);
    };
    content.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b)
            return;
        if (b.dataset.media)
            mediaCommand(b.dataset.media);
        if (b.dataset.provider) {
            const urls = {
                apple: 'https://music.apple.com/',
                youtube: 'https://music.youtube.com/',
                spotify: 'https://open.spotify.com/'
            };
            if (api)
                api.media.open(b.dataset.provider);
            else if (urls[b.dataset.provider])
                window.open(urls[b.dataset.provider], '_blank', 'noopener');
        }
    });
    content.addEventListener('change', e => {
        if (e.target.id === 'mediaSource') {
            state.settings.mediaSource = e.target.value;
            save();
            mediaRender();
            mediaRefresh();
        }
        else if (e.target.dataset.setting === 'mediaEnabled')
            setTimeout(mediaRefresh, 0);
    });
}
