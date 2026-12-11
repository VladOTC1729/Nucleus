const { app, BrowserWindow, screen, ipcMain, Tray, Menu, Notification, dialog, shell, safeStorage, globalShortcut } = require('electron');
const path = require('node:path');
const Google = require('./google');
const { Calendars } = require('./calendars');
const Island = require('./island-state');
const { requestMedia } = require('./media');
let region = { x: 330, y: 14, width: 140, height: 56 };
let win, tray, google, calendars, flow = Island.initial(), pinned = false, hidden = false, hover = true, position = 'center', ignore = null, timer, ready = false, nudge = false, holdUntil = 0;
const gotLock = app.requestSingleInstanceLock();
if (!gotLock)
    app.quit();

function bounds(stage) {
    const a = screen.getPrimaryDisplay().workArea;
    const width = Math.min(800, a.width), height = Math.min(550, a.height);
    return {
        width,
        height,
        x: position === 'right' ? a.x + a.width - width : a.x + Math.round((a.width - width) / 2),
        y: a.y + 4
    };
}

function place() {
    if (win && !win.isDestroyed())
        win.setBounds(bounds(flow.stage));
}

function applyFlow(next) {
    const changed = next.stage !== flow.stage;
    flow = next;
    if (changed) {
        if (flow.stage === 'tab')
            pinned = false;
        place();
        win.webContents.send('window:state', flow.stage);
    }
}

function setStage(stage, blocked = false) {
    flow = Island.force(flow, stage, blocked);
    if (stage === 'tab')
        pinned = false;
    win.webContents.send('window:state', stage);
}

function show() {
    hidden = false;
    win.showInactive();
    setStage('full');
    win.focus();
}

function hide() {
    hidden = true;
    pinned = false;
    setStage('tab');
    win.hide();
}

function hit(x, y, b) {
    const stage = flow.stage, w = stage === 'tab' ? 112 : stage === 'peek' ? Math.min(410, b.width - 20) : Math.min(780, b.width - 20), h = stage === 'tab' ? 28 : stage === 'peek' ? 94 : Math.min(496, b.height - 24), left = position === 'right' && stage !== 'tab' ? b.width - w - 10 : (b.width - w) / 2;
    const inside = x >= left && x <= left + w && y >= 14 && y <= 14 + h;
    const notice = stage === 'peek' && nudge && x >= (position === 'right' ? b.width - 380 : (b.width - 370) / 2) && x <= (position === 'right' ? b.width - 10 : (b.width + 370) / 2) && y >= 108 && y <= 164;
    return { inside: inside || notice, trigger: inside && (stage !== 'peek' || x < left + w - 110) };
}

function mouseTick() {
    if (!ready || hidden || win.isDestroyed())
        return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds(), x = p.x - b.x, y = p.y - b.y;
    const inside = x >= region.x && x <= region.x + region.width && y >= region.y && y <= region.y + region.height;
    const nextIgnore = !inside;
    if (nextIgnore !== ignore) {
        ignore = nextIgnore;
        win.setIgnoreMouseEvents(ignore, { forward: true });
    }
    win.webContents.send('window:cursor', { x, y });
}

function trusted(e) {
    return e.sender === win.webContents && e.senderFrame?.url.startsWith('file:');
}

function handle(name, fn) {
    ipcMain.handle(name, (e, arg) => {
        if (!trusted(e))
            throw Error('Origen no autorizado');
        return fn(arg);
    });
}

async function create() {
    google = new Google(app.getPath('userData'), safeStorage, shell);
    await google.init();
    calendars = new Calendars(app.getPath('userData'), safeStorage, shell, google);
    await calendars.init();
    win = new BrowserWindow({
        ...bounds('tab'),
        frame: false,
        transparent: true,
        alwaysOnTop: true,
        resizable: false,
        movable: false,
        skipTaskbar: true,
        hasShadow: false,
        show: false,
        backgroundColor: '#00000000',
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
            backgroundThrottling: false
        }
    });
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    win.webContents.on('will-navigate', e => e.preventDefault());
    win.on('close', e => {
        if (!app.quitting) {
            e.preventDefault();
            hide();
        }
    });
    win.once('ready-to-show', () => {
        ready = true;
        win.showInactive();
    });
    win.loadFile(path.join(__dirname, 'index.html'));
    tray = new Tray(path.join(__dirname, 'icon.ico'));
    tray.setToolTip('Nucleus');
    tray.setContextMenu(Menu.buildFromTemplate([
        { label: 'Abrir Nucleus', click: show },
        { label: 'Ocultar', click: hide },
        { type: 'separator' },
        { label: 'Salir', click: () => {
                app.quitting = true;
                app.quit();
            } }
    ]));
    tray.on('click', show);
    globalShortcut.register('CommandOrControl+Alt+N', show);
    screen.on('display-metrics-changed', place);
    screen.on('display-added', place);
    screen.on('display-removed', place);
    timer = setInterval(mouseTick, 100);
    handle('window:region', r => {
        if (r && ['x', 'y', 'width', 'height'].every(k => Number.isFinite(r[k]))) {
            region = {
                x: Math.max(0, r.x),
                y: Math.max(0, r.y),
                width: Math.max(0, Math.min(800, r.width)),
                height: Math.max(0, Math.min(550, r.height))
            };
        }
    });
    handle('agent:status', () => require('./agent-status').readStatus(app.getPath('userData')));
    handle('agent:folder', () => shell.openPath(app.getPath('userData')));
    handle('agent:prepare', async () => {
        const folder = await require('./agent-status').prepare(app.getPath('userData'));
        const error = await shell.openPath(folder);
        if (error)
            throw Error(error);
        return folder;
    });
    handle('agent:help', id => {
        const urls = {
            claude: 'https://claude.ai/settings/usage',
            codex: 'https://chatgpt.com/codex/settings/usage',
            claudeDocs: 'https://code.claude.com/docs/en/hooks',
            codexDocs: 'https://developers.openai.com/codex/app-server/'
        };
        if (Object.hasOwn(urls, id))
            return shell.openExternal(urls[id]);
    });
    handle('volume:request', v => require('./volume').requestVolume(v));
    handle('window:expand', v => {
        if (!v)
            pinned = false;
        setStage(v ? 'full' : 'tab', !v);
        if (v)
            win.focus();
    });
    handle('window:nudge', v => {
        nudge = !!v;
    });
    handle('window:hold', () => {
        holdUntil = Date.now() + 1800;
    });
    handle('media:request', requestMedia);
    handle('media:open', v => {
        const urls = {
            apple: 'https://music.apple.com/',
            youtube: 'https://music.youtube.com/',
            spotify: 'https://open.spotify.com/'
        };
        if (Object.hasOwn(urls, v))
            return shell.openExternal(urls[v]);
    });
    handle('window:pin', v => {
        pinned = !!v;
    });
    handle('window:settings', s => {
        hover = s.hover !== false;
        position = s.position === 'right' ? 'right' : 'center';
        win.setAlwaysOnTop(s.alwaysOnTop !== false);
        if (app.isPackaged && process.platform === 'win32')
            app.setLoginItemSettings({ openAtLogin: !!s.startup });
        place();
        win.webContents.send('window:position', position);
    });
    handle('window:notify', m => {
        if (Notification.isSupported())
            new Notification({ title: 'Nucleus', body: String(m).slice(0, 240), icon: path.join(__dirname, 'icon.png') }).show();
    });
    handle('cal:help', v => {
        const urls = {
            google: 'https://calendar.google.com/',
            script: 'https://script.google.com/',
            apple: 'https://www.icloud.com/calendar/',
            tasks: 'https://tasks.google.com/'
        };
        if (Object.hasOwn(urls, v))
            return shell.openExternal(urls[v]);
    });
    handle('cal:status', () => calendars.status());
    handle('cal:addAccount', name => calendars.addAccount(name));
    handle('cal:removeAccount', id => calendars.removeAccount(id));
    handle('cal:configure', async (id) => {
        const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Credenciales OAuth', extensions: ['json'] }] });
        if (!r.canceled)
            await calendars.client(id).configure(r.filePaths[0]);
        return calendars.status();
    });
    handle('cal:connect', async (id) => {
        await calendars.client(id).connect();
        return calendars.status();
    });
    handle('cal:connectWrite', async (id) => {
        await calendars.client(id).connect(true);
        return calendars.status();
    });
    handle('cal:taskLists', s => calendars.taskLists(s));
    handle('cal:createTask', async (o) => {
        const result = await dialog.showMessageBox(win, {
            type: 'question',
            buttons: ['Cancelar', 'Crear tarea'],
            defaultId: 0,
            cancelId: 0,
            message: '¿Crear esta tarea en Google Tasks?',
            detail: String(o.title || '').slice(0, 140) + '\n' + String(o.due || 'Sin fecha')
        });
        return result.response === 1 ? calendars.createTask(o) : { cancelled: true };
    });
    handle('cal:disconnect', async (id) => {
        await calendars.client(id).disconnect();
        return calendars.status();
    });
    handle('cal:list', id => calendars.list(id));
    handle('cal:addFeed', o => calendars.addFeed({ name: o.name, url: o.url }));
    handle('cal:addBridge', o => calendars.addBridge(o));
    handle('cal:createEvent', async (o) => {
        const result = await dialog.showMessageBox(win, {
            type: 'question',
            buttons: ['Cancelar', 'Crear evento'],
            defaultId: 0,
            cancelId: 0,
            message: '¿Crear este evento en Google Calendar?',
            detail: String(o.title || '').slice(0, 140) + '\n' + new Date(o.start).toLocaleString('es-MX') + ' – ' + new Date(o.end).toLocaleString('es-MX')
        });
        return result.response === 1 ? calendars.createEvent(o) : { cancelled: true };
    });
    handle('cal:import', async (name) => {
        const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'iCalendar', extensions: ['ics'] }] });
        return r.canceled ? calendars.status() : calendars.addFeed({ name, file: r.filePaths[0] });
    });
    handle('cal:removeFeed', id => calendars.removeFeed(id));
    handle('cal:sync', o => calendars.sync(o));
    handle('google:status', () => google.status());
    handle('google:configure', async () => {
        const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Credenciales OAuth', extensions: ['json'] }] });
        return r.canceled ? google.status() : google.configure(r.filePaths[0]);
    });
    handle('google:connect', () => google.connect());
    handle('google:disconnect', () => google.disconnect());
    handle('google:sync', o => google.sync(o));
    handle('google:open', u => {
        const url = new URL(u);
        if (url.protocol === 'https:' && ['calendar.google.com', 'www.google.com', 'docs.google.com'].includes(url.hostname))
            return shell.openExternal(url.href);
    });
}
app.on('second-instance', () => {
    if (win)
        show();
});
app.whenReady().then(create);
app.on('before-quit', () => {
    app.quitting = true;
    clearInterval(timer);
    globalShortcut.unregisterAll();
});
