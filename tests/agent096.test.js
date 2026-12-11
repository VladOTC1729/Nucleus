const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path'), { prepare, readStatus } = require('../src/agent-status'), { spawnSync } = require('node:child_process');
test('connector files are generated without overwriting provider configuration; hook data excludes prompt', async () => {
    const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'nuc096-'));
    try {
        const dest = await prepare(dir);
        const c = JSON.parse(await fs.readFile(path.join(dest, 'Claude-settings-fragment.json'), 'utf8'));
        assert.ok(c.statusLine.command.includes(dest.replace(/\\/g, '/')));
        const r = spawnSync(process.execPath, [path.join(dest, 'agent-hook.js'), 'Claude Code', 'hook'], {
            input: JSON.stringify({
                session_id: 'a',
                hook_event_name: 'UserPromptSubmit',
                prompt: 'PRIVATE PROMPT',
                cwd: '/tmp/project'
            }),
            encoding: 'utf8'
        });
        assert.equal(r.status, 0);
        const status = await readStatus(dir);
        assert.equal(status.agents[0].active, true);
        assert.equal(status.agents[0].project, 'project');
        assert.ok(!JSON.stringify(status).includes('PRIVATE PROMPT'));
        const r2 = spawnSync(process.execPath, [path.join(dest, 'agent-hook.js'), 'Claude Code', 'status'], {
            input: JSON.stringify({
                session_id: 'a',
                model: { display_name: 'Claude' },
                rate_limits: { five_hour: { used_percentage: 22, resets_at: 123 } },
                context_window: { used_percentage: 40 }
            }),
            encoding: 'utf8'
        });
        assert.equal(r2.status, 0);
        const result = await readStatus(dir);
        assert.equal(result.agents[0].windows[0].used, 22);
        assert.equal(result.agents[0].context, 40);
        assert.equal(result.agents[0].active, true);
    }
    finally {
        await fs.rm(dir, { recursive: true, force: true });
    }
});
test('explicit Codex hook install preserves existing settings and avoids duplicates', async () => {
    const d = await fs.mkdtemp(path.join(os.tmpdir(), 'nuc096-hooks-'));
    try {
        const f = path.join(d, 'hooks.json');
        await fs.writeFile(f, JSON.stringify({ description: 'keep', hooks: { Stop: [{ hooks: [{ type: 'command', command: 'existing' }] }] } }));
        for (let i = 0; i < 2; i++) {
            const r = spawnSync(process.execPath, [path.resolve(__dirname, '../src/connectors/install-hooks.js'), 'Codex'], { env: { ...process.env, CODEX_HOME: d }, encoding: 'utf8' });
            assert.equal(r.status, 0, r.stderr);
        }
        const j = JSON.parse(await fs.readFile(f, 'utf8'));
        assert.equal(j.description, 'keep');
        assert.equal(j.hooks.Stop.length, 2);
        assert.equal(j.hooks.Stop[0].hooks[0].command, 'existing');
        assert.ok((await fs.readdir(d)).some(n => n.endsWith('.bak')));
    }
    finally {
        await fs.rm(d, { recursive: true, force: true });
    }
});
