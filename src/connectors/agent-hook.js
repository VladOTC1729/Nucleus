// Receives only provider-supplied stdin. Stores selected metadata, never prompt or transcript.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const provider = process.argv[2], mode = process.argv[3];
const root = path.join(__dirname, '..', 'agent-inbox');

function run(d) {
    if (!['Claude Code', 'Codex'].includes(provider))
        return;
    const id = crypto.createHash('sha256').update(provider + String(d.session_id || 'default')).digest('hex').slice(0, 24), file = path.join(root, id + '.json');
    fs.mkdirSync(root, { recursive: true });
    let old = {};
    try {
        old = JSON.parse(fs.readFileSync(file, 'utf8'));
    }
    catch { }
    const e = d.hook_event_name || '', now = new Date().toISOString();
    const a = {
        ...old,
        name: provider,
        source: 'hooks',
        updatedAt: now,
        project: path.basename(d.cwd || d.workspace?.current_dir || old.project || ''),
        model: typeof d.model === 'string' ? d.model : d.model?.display_name || old.model
    };
    if (mode === 'status') {
        a.source = 'hooks + statusLine';
        a.context = d.context_window?.used_percentage ?? null;
        a.cost = d.cost?.total_cost_usd ?? null;
        a.windows = [['5 horas', d.rate_limits?.five_hour], ['7 días', d.rate_limits?.seven_day]].filter(([, v]) => typeof v?.used_percentage === 'number').map(([label, v]) => ({ label, used: v.used_percentage, reset: v.resets_at }));
    }
    else {
        a.status = ({
            SessionStart: 'Sesión iniciada',
            UserPromptSubmit: 'Trabajando',
            PreToolUse: 'Ejecutando herramienta',
            PostToolUse: 'Herramienta terminada',
            PermissionRequest: 'Requiere atención',
            TaskCompleted: 'Tarea completada',
            Stop: 'Respuesta terminada',
            SessionEnd: 'Sesión cerrada',
            Interrupt: 'Interrumpido'
        })[e] || e || 'Evento recibido';
        a.active = ['UserPromptSubmit', 'PreToolUse', 'PostToolUse', 'PermissionRequest'].includes(e);
        a.activityAt = now;
        a.detail = typeof d.tool_name === 'string' ? d.tool_name : '';
        if (e === 'TaskCompleted' && typeof d.task_subject === 'string') {
            a.tasks = [{ title: d.task_subject.slice(0, 150), status: 'Completada' }, ...(old.tasks || [])].slice(0, 15);
        }
    }
    const tmp = file + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(a));
    fs.renameSync(tmp, file);
    if (mode === 'status')
        console.log([a.model || 'Claude', a.context == null ? '' : `ctx ${Math.round(a.context)}%`, 'Nucleus'].filter(Boolean).join(' · '));
}
let input = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', c => {
    if (input.length < 2000000)
        input += c;
});
process.stdin.on('end', () => {
    try {
        run(JSON.parse(input));
    }
    catch {
        if (mode === 'status')
            console.log('Nucleus: sin datos');
    }
});
