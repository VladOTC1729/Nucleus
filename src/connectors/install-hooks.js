// Explicitly run by the user. Preserve existing settings, create backup before merge.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const { config } = require('./configure');
const provider = process.argv[2];
if (!['Claude Code', 'Codex'].includes(provider))
    throw Error('Proveedor no válido');
const root = provider === 'Claude Code' ? path.join(os.homedir(), '.claude') : (process.env.CODEX_HOME || path.join(os.homedir(), '.codex'));
const file = path.join(root, provider === 'Claude Code' ? 'settings.json' : 'hooks.json');
try {
    fs.mkdirSync(root, { recursive: true });
    let old = {}, raw = null;
    try {
        raw = fs.readFileSync(file, 'utf8');
        old = JSON.parse(raw.replace(/^\uFEFF/, ''));
    }
    catch (e) {
        if (e.code !== 'ENOENT')
            throw e;
    }
    if (!old || typeof old !== 'object' || Array.isArray(old))
        throw Error('Configuración no válida');
    const next = config(provider);
    old.hooks ??= {};
    if (typeof old.hooks !== 'object' || Array.isArray(old.hooks))
        throw Error('Formato de hooks desconocido');
    for (const [event, groups] of Object.entries(next.hooks)) {
        old.hooks[event] ??= [];
        if (!Array.isArray(old.hooks[event]))
            throw Error('Formato de evento desconocido');
        const cmd = groups[0].hooks[0].command;
        if (!old.hooks[event].some(g => g.hooks?.some(h => h.command === cmd)))
            old.hooks[event].push(...groups);
    }
    if (next.statusLine) {
        if (!old.statusLine || old.statusLine.command === next.statusLine.command) {
            old.statusLine = next.statusLine;
        }
        else {
            console.log('Se conserva tu statusLine existente. Para enviar métricas, integra el fragmento de Nucleus manualmente.');
        }
    }
    if (raw !== null) {
        const backup = file + '.nucleus-' + Date.now() + '.bak';
        fs.writeFileSync(backup, raw, { flag: 'wx' });
        console.log('Respaldo: ' + backup);
    }
    const tmp = file + '.nucleus-' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(old, null, 2) + '\n', { flag: 'wx' });
    fs.renameSync(tmp, file);
    console.log('Configurado: ' + file + '\nReinicia el CLI y revisa los hooks antes de confiar en ellos.');
}
catch (e) {
    console.error('No se modificó la configuración o no pudo completarse: ' + e.message);
    process.exitCode = 1;
}
