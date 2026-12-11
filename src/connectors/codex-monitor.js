// Read-only app-server client. No turns started, approvals, or credits consumed.
const { spawn } = require('node:child_process'), fs = require('node:fs'), path = require('node:path'), readline = require('node:readline');
const dir = path.join(__dirname, '..', 'agent-inbox');
fs.mkdirSync(dir, { recursive: true });
const child = process.platform === 'win32' ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/c', 'codex app-server'], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }) : spawn('codex', ['app-server'], { stdio: ['pipe', 'pipe', 'ignore'] });
let id = 0;
const pending = new Map();

function rejectAll(e) {
    for (const p of pending.values()) {
        clearTimeout(p.timer);
        p.reject(e);
    }
    pending.clear();
}
child.on('error', rejectAll);
child.on('exit', () => rejectAll(Error('App Server cerrado. Comprueba codex --version y codex login.')));
child.stdin.on('error', rejectAll);
readline.createInterface({ input: child.stdout }).on('line', line => {
    try {
        const m = JSON.parse(line), p = pending.get(m.id);
        if (!p || (!m.result && !m.error))
            return;
        pending.delete(m.id);
        clearTimeout(p.timer);
        m.error ? p.reject(Error(m.error.message || 'Solicitud no disponible')) : p.resolve(m.result);
    }
    catch { }
});

function send(m) {
    child.stdin.write(JSON.stringify(m) + '\n');
}

function rpc(method, params) {
    return new Promise((resolve, reject) => {
        const n = ++id, timer = setTimeout(() => {
            pending.delete(n);
            reject(Error('Tiempo agotado: ' + method));
        }, 12000);
        pending.set(n, { resolve, reject, timer });
        send({ id: n, method, ...(params ? { params } : {}) });
    });
}
(async () => {
    try {
        await rpc('initialize', { clientInfo: { name: 'nucleus_local', title: 'Nucleus', version: '0.9.6' } });
        send({ method: 'initialized' });
        const results = await Promise.allSettled([
            rpc('account/rateLimits/read'),
            rpc('thread/list', { limit: 15, sortKey: 'updated_at' }),
            rpc('account/usage/read')
        ]);
        const [r, t, u] = results.map(x => x.status === 'fulfilled' ? x.value : null);
        if (!r && !t && !u)
            throw Error('No se obtuvieron datos. Revisa autenticación y versión de Codex.');
        const rate = r?.rateLimits, windows = [rate?.primary, rate?.secondary].filter(w => typeof w?.usedPercent === 'number').map(w => ({
            label: w.windowDurationMins ? `${w.windowDurationMins} min` : 'Ventana',
            used: w.usedPercent,
            reset: w.resetsAt
        }));
        const tasks = (t?.data || []).slice(0, 15).map(x => ({
            title: x.name || x.preview || 'Sesión sin título',
            status: x.status?.type || 'desconocido',
            project: path.basename(x.cwd || '')
        }));
        const a = {
            name: 'Codex',
            source: 'App Server',
            updatedAt: new Date().toISOString(),
            status: 'Consulta de cuenta',
            active: false,
            windows,
            tasks,
            resetCredits: r?.rateLimitResetCredits?.availableCount ?? null,
            creditsBalance: typeof rate?.credits?.balance === 'string' ? rate.credits.balance : null,
            tokens: u?.summary?.lifetimeTokens ?? null,
            detail: results.filter(x => x.status === 'rejected').length ? 'Consulta parcial: algunos campos no están disponibles.' : 'Consulta de solo lectura'
        };
        const file = path.join(dir, 'codex-account.json');
        fs.writeFileSync(file + '.tmp', JSON.stringify(a));
        fs.renameSync(file + '.tmp', file);
        console.log('Datos de Codex actualizados. Regresa a Nucleus.');
    }
    catch (e) {
        console.error(e.message);
        process.exitCode = 1;
    }
    finally {
        child.kill();
        child.stdin.destroy();
    }
})();
