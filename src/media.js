'use strict';
const { execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const script = () => Buffer.from(fs.readFileSync(path.join(__dirname, 'media.ps1'), 'utf8'), 'utf16le').toString('base64');

function requestMedia(value = {}) {
    if (process.platform !== 'win32')
        return Promise.resolve({ ok: false, error: 'El control multimedia requiere Windows 10/11.' });
    const action = value.action || 'list';
    if (!['list', 'toggle', 'next', 'previous', 'seek'].includes(action))
        return Promise.reject(Error('Acción multimedia no admitida.'));
    const request = {
        action,
        value: Math.max(0, Math.min(86400, Number(value.value) || 0)),
        source: String(value.source || '').slice(0, 500),
        title: String(value.title || '').slice(0, 1000),
        preferred: String(value.preferred || '').slice(0, 500)
    };
    const exe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    return new Promise(resolve => execFile(exe, ['-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', script()], {
        windowsHide: true,
        timeout: 16000,
        maxBuffer: 8 * 1024 * 1024,
        env: { ...process.env, NUCLEUS_MEDIA_REQUEST: JSON.stringify(request) }
    }, (err, stdout) => {
        if (err)
            return resolve({
                ok: false,
                error: 'No se pudo consultar el reproductor de Windows. ' + (err.killed ? 'Tiempo agotado.' : 'Revisa que PowerShell esté disponible.')
            });
        try {
            const result = JSON.parse(stdout.trim().replace(/^\uFEFF/, ''));
            resolve(result);
        }
        catch {
            resolve({ ok: false, error: 'Windows no devolvió información multimedia válida.' });
        }
    }));
}
module.exports = { requestMedia };
