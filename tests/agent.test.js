const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs/promises'), os = require('node:os'), path = require('node:path'), { readStatus } = require('../src/agent-status');
test('agent monitor uses fresh reported state and does not invent usage', async () => {
    const d = await fs.mkdtemp(path.join(os.tmpdir(), 'nucleus-agent-'));
    try {
        assert.equal((await readStatus(d)).agents.length, 0);
        await fs.writeFile(path.join(d, 'agent-status.json'), JSON.stringify({
            agents: [
                { name: 'Claude Code', active: true, status: 'Trabajando', updatedAt: new Date().toISOString() },
                { name: 'Codex', active: true, usage: 80, updatedAt: new Date(Date.now() - 300000).toISOString() }
            ]
        }));
        const r = await readStatus(d);
        assert.equal(r.agents[0].active, true);
        assert.equal(r.agents[0].usage, null);
        assert.equal(r.agents[1].active, false);
        assert.equal(r.agents[1].usage, null);
    }
    finally {
        await fs.rm(d, { recursive: true, force: true });
    }
});
