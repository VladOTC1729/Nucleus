const { execFile } = require('node:child_process'), path = require('node:path'), fs = require('node:fs');

function requestVolume(v = {}) {
    const action = v.action || 'get';
    if (!['get', 'set', 'mute'].includes(action))
        return Promise.reject(Error('Acción inválida'));
    if (process.platform !== 'win32')
        return Promise.resolve({ ok: false, error: 'Requiere Windows' });
    const value = Math.max(0, Math.min(100, Math.round(Number(v.value) || 0)));
    const script = Buffer.from(fs.readFileSync(path.join(__dirname, 'volume.ps1'), 'utf8'), 'utf16le').toString('base64');
    return new Promise(resolve => execFile(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'), ['-NoProfile', '-NonInteractive', '-EncodedCommand', script], {
        windowsHide: true,
        timeout: 16000,
        env: { ...process.env, NUCLEUS_VOLUME: JSON.stringify({ action, value }) }
    }, (err, out) => {
        if (err)
            return resolve({
                ok: false,
                error: 'PowerShell/Core Audio: ' + (err.killed ? 'tiempo agotado' : String(err.code || 'error'))
            });
        try {
            resolve(JSON.parse(out.trim().replace(/^\uFEFF/, '')));
        }
        catch {
            resolve({ ok: false, error: 'Respuesta de volumen no válida' });
        }
    }));
}
module.exports = { requestVolume };
