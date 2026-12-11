// Run by the user from the generated connector folder. Creates snippets only.
const fs = require('node:fs'), path = require('node:path');

function config(provider) {
    const script = path.join(__dirname, 'agent-hook.js').replace(/\\/g, '/');
    const cmd = `node "${script}" "${provider}" hook`;
    const hooks = {};
    for (const e of [
        'SessionStart',
        'UserPromptSubmit',
        'PreToolUse',
        'PostToolUse',
        'PermissionRequest',
        'Stop',
        'SessionEnd',
        ...(provider === 'Codex' ? ['Interrupt'] : ['TaskCompleted'])
    ])
        hooks[e] = [{ hooks: [{ type: 'command', command: cmd, timeout: 3 }] }];
    return provider === 'Claude Code' ? {
        hooks,
        statusLine: { type: 'command', command: `node "${script}" "Claude Code" status`, padding: 1 }
    } : { hooks };
}

function generate() {
    for (const [provider, file] of [['Claude Code', 'Claude-settings-fragment.json'], ['Codex', 'Codex-hooks-fragment.json']])
        fs.writeFileSync(path.join(__dirname, file), JSON.stringify(config(provider), null, 2) + '\n');
}
if (require.main === module) {
    generate();
    console.log('Fragmentos generados. Revisa y combina con la configuración existente; no se ha modificado ninguna cuenta.');
}
module.exports = { generate, config };
