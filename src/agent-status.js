const fs = require('node:fs/promises'), path = require('node:path');
const str = (v, n = 160) => typeof v === 'string' ? v.slice(0, n) : '';
const num = v => typeof v === 'number' && Number.isFinite(v) ? v : null;
const pct = v => num(v) === null ? null : Math.max(0, Math.min(100, v));

function normalize(a, now = Date.now()) {
    if (!a || !str(a.name))
        return null;
    const stamp = Date.parse(a.updatedAt), age = now - stamp, fresh = Number.isFinite(age) && age >= -60000 && age < (a.source === 'App Server' ? 600000 : a.source?.includes('hooks') ? 900000 : 120000);
    const activity = Date.parse(a.activityAt || a.updatedAt);
    return {
        name: str(a.name, 60),
        source: str(a.source) || 'JSON local',
        active: fresh && a.active === true && now - activity < 900000,
        status: fresh ? str(a.status) || 'Estado informado' : 'Sin datos recientes',
        detail: fresh ? str(a.detail, 200) : '',
        usage: fresh ? pct(a.usage) : null,
        updatedAt: Number.isFinite(stamp) ? new Date(stamp).toISOString() : null,
        project: str(a.project),
        model: str(a.model),
        context: fresh ? pct(a.context) : null,
        cost: fresh ? num(a.cost) : null,
        tokens: fresh ? num(a.tokens) : null,
        resetCredits: fresh ? num(a.resetCredits) : null,
        creditsBalance: fresh ? str(a.creditsBalance) : '',
        windows: fresh && Array.isArray(a.windows) ? a.windows.slice(0, 4).filter(w => w && pct(w.used) !== null).map(w => ({ label: str(w.label, 40), used: pct(w.used), reset: num(w.reset) })) : [],
        tasks: fresh && Array.isArray(a.tasks) ? a.tasks.slice(0, 15).filter(Boolean).map(t => ({ title: str(t.title, 150), status: str(t.status, 60), project: str(t.project) })) : []
    };
}

async function safeRead(file) {
    const st = await fs.lstat(file);
    if (!st.isFile() || st.size > 262144)
        throw Error('Archivo no válido');
    return JSON.parse((await fs.readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
}

async function readStatus(dir) {
    const file = path.join(dir, 'agent-status.json'), inbox = path.join(dir, 'agent-inbox');
    let rows = [], error = '';
    try {
        const data = await safeRead(file);
        if (Array.isArray(data.agents))
            rows.push(...data.agents);
    }
    catch (e) {
        if (e.code !== 'ENOENT')
            error = 'Archivo antiguo no válido';
    }
    try {
        const names = (await fs.readdir(inbox)).filter(n => n.endsWith('.json')).slice(0, 100);
        for (const n of names) {
            try {
                rows.push(await safeRead(path.join(inbox, n)));
            }
            catch { }
        }
    }
    catch { }
    const agents = rows.map(a => normalize(a)).filter(Boolean).sort((a, b) => Number(b.active) - Number(a.active) || String(b.updatedAt).localeCompare(String(a.updatedAt)));
    return { path: file, inbox, agents, error: error || (!agents.length ? 'Sin conexión' : '') };
}

async function prepare(dir) {
    const target = path.join(dir, 'connectors');
    await fs.mkdir(target, { recursive: true });
    await fs.mkdir(path.join(dir, 'agent-inbox'), { recursive: true });
    for (const name of [
        'agent-hook.js',
        'configure.js',
        'install-hooks.js',
        'Conectar-Claude.bat',
        'Conectar-Codex.bat',
        'codex-monitor.js',
        'Consultar-Codex.bat',
        'LEEME.txt',
        'Ejemplo-otro-agente.json'
    ])
        await fs.copyFile(path.join(__dirname, 'connectors', name), path.join(target, name));
    const { config } = require('./connectors/configure');
    for (const [provider, name] of [['Claude Code', 'Claude-settings-fragment.json'], ['Codex', 'Codex-hooks-fragment.json']]) {
        const obj = config(provider);
        const replace = v => typeof v === 'string' ? v.replace(path.join(__dirname, 'connectors').replace(/\\/g, '/'), target.replace(/\\/g, '/')) : v;
        await fs.writeFile(path.join(target, name), JSON.stringify(obj, (_k, v) => replace(v), 2));
    }
    return target;
}
module.exports = { readStatus, prepare, normalize };
