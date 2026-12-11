const fs = require('node:fs/promises'), path = require('node:path'), http = require('node:http'), crypto = require('node:crypto');
const { parseTasks } = require('./model');
const SCOPES = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/spreadsheets.readonly'
];
const WRITE_SCOPES = ['https://www.googleapis.com/auth/calendar.events', 'https://www.googleapis.com/auth/tasks'];

class Google {
    constructor(dir, safeStorage, shell) {
        this.dir = dir;
        this.safe = safeStorage;
        this.shell = shell;
        this.tokens = null;
        this.config = null;
        this.busy = false;
    }
    async init() {
        await fs.mkdir(this.dir, { recursive: true });
        try {
            this.config = JSON.parse(await fs.readFile(path.join(this.dir, 'google-client.json'), 'utf8'));
        }
        catch { }
        try {
            if (this.safe.isEncryptionAvailable())
                this.tokens = JSON.parse(this.safe.decryptString(await fs.readFile(path.join(this.dir, 'google-token.bin'))));
        }
        catch { }
    }
    status() {
        return {
            configured: !!this.config,
            connected: !!this.tokens?.refresh_token || !!(this.tokens?.access_token && this.tokens.expires > Date.now()),
            encrypted: this.safe.isEncryptionAvailable(),
            eventWrite: this.hasScope(WRITE_SCOPES[0]),
            taskWrite: this.hasScope(WRITE_SCOPES[1])
        };
    }
    hasScope(scope) {
        return String(this.tokens?.scope || '').split(/\s+/).includes(scope);
    }
    async configure(file) {
        const obj = JSON.parse(await fs.readFile(file, 'utf8'));
        const c = obj.installed;
        if (!c?.client_id || !c.client_secret)
            throw Error('Selecciona el JSON de OAuth tipo aplicación de escritorio.');
        await this.disconnect();
        this.config = { client_id: c.client_id, client_secret: c.client_secret };
        await fs.writeFile(path.join(this.dir, 'google-client.json'), JSON.stringify(this.config), { mode: 0o600 });
        return this.status();
    }
    async save() {
        if (this.safe.isEncryptionAvailable())
            await fs.writeFile(path.join(this.dir, 'google-token.bin'), this.safe.encryptString(JSON.stringify(this.tokens)));
    }
    async exchange(params) {
        const r = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            body: new URLSearchParams({ ...this.config, ...params }),
            signal: AbortSignal.timeout(30000)
        });
        const j = await r.json();
        if (!r.ok)
            throw Error(`Google OAuth: ${j.error || r.status}`);
        this.tokens = {
            ...(params.grant_type === 'authorization_code' ? {} : this.tokens),
            ...j,
            expires: Date.now() + j.expires_in * 1000
        };
        await this.save();
    }
    async connect(write = false) {
        if (!this.config)
            throw Error('Importa primero tus credenciales OAuth.');
        if (this.busy)
            throw Error('Ya existe una conexión en curso.');
        this.busy = true;
        const verifier = crypto.randomBytes(48).toString('base64url'), state = crypto.randomBytes(32).toString('base64url'), challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
        let server, timer;
        try {
            const code = await new Promise((resolve, reject) => {
                server = http.createServer((req, res) => {
                    const u = new URL(req.url, 'http://127.0.0.1');
                    if (u.pathname !== '/callback') {
                        res.writeHead(404).end();
                        return;
                    }
                    if (u.searchParams.get('state') !== state) {
                        res.writeHead(400).end('Estado no valido');
                        return;
                    }
                    const c = u.searchParams.get('code');
                    res.writeHead(c ? 200 : 400, { 'Content-Type': 'text/plain; charset=utf-8' }).end(c ? 'Autorización recibida. Regresa a Nucleus.' : 'Autorización cancelada.');
                    c ? resolve({ c, redirect: `http://127.0.0.1:${server.address().port}/callback` }) : reject(Error('Autorización cancelada.'));
                });
                server.on('error', reject);
                server.listen(0, '127.0.0.1', () => {
                    const redirect = `http://127.0.0.1:${server.address().port}/callback`;
                    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
                    url.search = new URLSearchParams({
                        client_id: this.config.client_id,
                        redirect_uri: redirect,
                        response_type: 'code',
                        scope: (write ? [...SCOPES, ...WRITE_SCOPES] : SCOPES).join(' '),
                        access_type: 'offline',
                        prompt: 'consent select_account',
                        state,
                        code_challenge: challenge,
                        code_challenge_method: 'S256'
                    }).toString();
                    this.shell.openExternal(url.href).catch(reject);
                });
                timer = setTimeout(() => reject(Error('Tiempo de autorización agotado.')), 180000);
            });
            await this.exchange({
                code: code.c,
                redirect_uri: code.redirect,
                code_verifier: verifier,
                grant_type: 'authorization_code'
            });
            return this.status();
        }
        finally {
            clearTimeout(timer);
            server?.close();
            this.busy = false;
        }
    }
    async disconnect() {
        this.tokens = null;
        await fs.rm(path.join(this.dir, 'google-token.bin'), { force: true });
        return this.status();
    }
    async get(url, body) {
        if (!this.tokens)
            throw Error('Conecta Google primero.');
        if (this.tokens.expires < Date.now() + 60000) {
            if (!this.tokens.refresh_token)
                throw Error('Vuelve a conectar Google.');
            await this.exchange({ refresh_token: this.tokens.refresh_token, grant_type: 'refresh_token' });
        }
        const r = await fetch(url, {
            method: body ? 'POST' : 'GET',
            ...(body ? { body: JSON.stringify(body) } : {}),
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${this.tokens.access_token}` },
            signal: AbortSignal.timeout(30000)
        });
        const j = await r.json();
        if (!r.ok)
            throw Error(j.error?.message || `Google HTTP ${r.status}`);
        return j;
    }
    async listCalendars() {
        const out = [];
        let page;
        do {
            const url = new URL("https://www.googleapis.com/calendar/v3/users/me/calendarList");
            url.search = new URLSearchParams({ maxResults: "250", ...(page ? { pageToken: page } : {}) });
            const j = await this.get(url);
            out.push(...(j.items || []).filter(c => !c.deleted).map(c => ({
                id: c.id,
                name: c.summaryOverride || c.summary || c.id,
                primary: !!c.primary,
                writable: ['owner', 'writer'].includes(c.accessRole),
                color: c.backgroundColor || ""
            })));
            page = j.nextPageToken;
        } while (page && out.length < 5000);
        return out;
    }
    async createEvent(calendar, o) {
        if (!this.hasScope(WRITE_SCOPES[0]))
            throw Error('Autoriza escritura en Ajustes → OAuth.');
        return this.get(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events`, { summary: o.title, start: { dateTime: o.start }, end: { dateTime: o.end } });
    }
    async taskLists() {
        if (!this.hasScope(WRITE_SCOPES[1]))
            throw Error('Autoriza Google Tasks en Ajustes → OAuth.');
        let page, out = [];
        do {
            const u = new URL('https://tasks.googleapis.com/tasks/v1/users/@me/lists');
            u.search = new URLSearchParams({ maxResults: '100', ...(page ? { pageToken: page } : {}) });
            const r = await this.get(u);
            out.push(...(r.items || []).map(x => ({ id: x.id, title: x.title })));
            page = r.nextPageToken;
        } while (page && out.length < 2000);
        return out;
    }
    async createTask(list, o) {
        if (!this.hasScope(WRITE_SCOPES[1]))
            throw Error('Autoriza Google Tasks en Ajustes → OAuth.');
        return this.get(`https://tasks.googleapis.com/tasks/v1/lists/${encodeURIComponent(list)}/tasks`, { title: o.title, ...(o.due ? { due: o.due + 'T00:00:00.000Z' } : {}) });
    }
    async sync(options = {}) {
        const now = new Date(), today = new Date(now);
        today.setHours(0, 0, 0, 0);
        const until = new Date(today);
        until.setDate(until.getDate() + 7);
        const calendar = String(options.calendar || 'primary');
        const out = { events: [], tasks: [], errors: [] };
        if (!options.skipCalendar)
            try {
                let page;
                do {
                    const url = new URL(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(calendar)}/events`);
                    url.search = new URLSearchParams({
                        timeMin: today.toISOString(),
                        timeMax: until.toISOString(),
                        singleEvents: 'true',
                        orderBy: 'startTime',
                        maxResults: '250',
                        ...(page ? { pageToken: page } : {})
                    });
                    const j = await this.get(url);
                    out.events.push(...(j.items || []).map(e => ({
                        id: e.id,
                        title: e.summary || 'Sin título',
                        start: e.start?.dateTime || e.start?.date,
                        end: e.end?.dateTime || e.end?.date,
                        allDay: !!e.start?.date,
                        link: e.htmlLink
                    })));
                    page = j.nextPageToken;
                } while (page && out.events.length < 2000);
            }
            catch (e) {
                out.errors.push('Calendar: ' + e.message);
                out.events = null;
            }
        if (options.sheet) {
            try {
                const m = String(options.sheet).match(/\/spreadsheets\/d\/([\w-]+)/), id = m ? m[1] : String(options.sheet).trim();
                if (!/^[\w-]+$/.test(id))
                    throw Error('ID de hoja inválido.');
                const range = String(options.range || 'Tareas!A1:Z1000');
                const j = await this.get(`https://sheets.googleapis.com/v4/spreadsheets/${id}/values/${encodeURIComponent(range)}`);
                out.tasks = parseTasks(j.values || [], options.columns || {});
            }
            catch (e) {
                out.errors.push('Sheets: ' + e.message);
                out.tasks = null;
            }
        }
        return out;
    }
}
module.exports = Google;
