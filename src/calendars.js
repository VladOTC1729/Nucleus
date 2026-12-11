'use strict';
const fs = require('node:fs/promises'), path = require('node:path'), crypto = require('node:crypto');
const Google = require('./google');
const { bridgeConfig, bridgeRequest, bridgeSync } = require('./calendar-bridge');
const MAX = 8 * 1024 * 1024;

function feedUrl(value) {
    let u;
    try {
        u = new URL(String(value || '').trim().replace(/^webcal:/i, 'https:'));
    }
    catch {
        throw Error('Pega una dirección iCalendar completa (HTTPS o webcal), no el ID del calendario.');
    }
    if (u.protocol !== 'https:' || u.username || u.password)
        throw Error('Usa un enlace HTTPS o webcal sin usuario ni contraseña.');
    if (u.hostname === 'calendar.google.com' || u.hostname === 'www.google.com' && u.pathname.startsWith('/calendar')) {
        if (!/^\/calendar\/ical\//.test(u.pathname) || !u.pathname.endsWith('.ics'))
            throw Error('Este enlace de Google no es iCal. Copia la Dirección secreta en formato iCal en Integrar calendario; no uses el ID, URL pública de visualización ni enlace embed.');
    }
    u.hash = '';
    return u.href;
}

async function download(url, fetcher = fetch) {
    let address = feedUrl(url), r;
    const google = new URL(address).hostname === 'calendar.google.com';
    const signal = AbortSignal.timeout(20000);
    try {
        for (let i = 0; i < 6; i++) {
            r = await fetcher(address, { signal, redirect: 'manual', credentials: 'omit' });
            if (![301, 302, 303, 307, 308].includes(r.status))
                break;
            const loc = r.headers.get('location');
            if (!loc)
                throw Error('redirect');
            const next = new URL(loc, address);
            if (next.protocol !== 'https:' || next.username || next.password)
                throw Error('redirect');
            address = next.href;
        }
    }
    catch {
        throw Error('No se pudo descargar el calendario. Revisa Internet y que el enlace HTTPS esté vigente.');
    }
    if (!r.ok) {
        const hint = r.status === 404 ? (google ? ' Copia de nuevo la Dirección secreta en formato iCal. El enlace puede estar incompleto, revocado o corresponder a una agenda no publicada.' : ' Comprueba que el enlace ICS exista y esté vigente.') : r.status === 401 || r.status === 403 ? ' La fuente requiere acceso o no permite suscripción. Usa una dirección privada iCal o un método autorizado.' : r.status === 429 ? ' Demasiadas solicitudes; inténtalo más tarde.' : '';
        throw Error('HTTP ' + r.status + ' al descargar iCalendar.' + hint);
    }
    if (r.url && new URL(r.url).protocol !== 'https:')
        throw Error('El calendario redirige a una conexión no segura.');
    if (Number(r.headers.get('content-length')) > MAX)
        throw Error('Calendario demasiado grande (8 MB máximo).');
    let size = 0, parts = [];
    for await (const c of r.body) {
        size += c.length;
        if (size > MAX)
            throw Error('Calendario demasiado grande (8 MB máximo).');
        parts.push(Buffer.from(c));
    }
    const text = Buffer.concat(parts).toString('utf8');
    if (!/^\s*(?:\uFEFF)?BEGIN:VCALENDAR\b/i.test(text))
        throw Error('La dirección respondió, pero no contiene iCalendar. Puede ser una página de inicio de sesión o un enlace de visualización.');
    return text;
}

async function parseICS(text, now = new Date(), library) {
    const ICAL = library || (await import('ical.js')).default;
    if (!/^\s*(?:\uFEFF)?BEGIN:VCALENDAR\b/i.test(text))
        throw Error('La fuente no contiene un calendario iCalendar válido.');
    const comp = new ICAL.Component(ICAL.parse(text));
    for (const z of comp.getAllSubcomponents('vtimezone'))
        ICAL.TimezoneService.register(new ICAL.Timezone({ component: z, tzid: z.getFirstPropertyValue('tzid') }));
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    const out = [], warnings = [];
    const components = comp.getAllSubcomponents('vevent'), seen = new Set();
    const events = components.map(c => new ICAL.Event(c));
    const masters = new Set(events.filter(e => !e.isRecurrenceException()).map(e => e.uid));
    const format = t => t.isDate ? t.toString().slice(0, 10) : t.toJSDate().toISOString();
    function add(e, a, b, occ) {
        if (!a || !b || e.component.getFirstPropertyValue('status') === 'CANCELLED')
            return;
        const av = a.toJSDate(), bv = b.toJSDate();
        if (av >= end || ((bv > av ? bv : av) < start) || +bv === +start && bv > av)
            return;
        const id = `${e.uid}:${occ || format(a)}`;
        if (seen.has(id))
            return;
        seen.add(id);
        out.push({ id, title: e.summary || 'Sin título', start: format(a), end: format(b), allDay: a.isDate });
    }
    for (const e of events) {
        if (e.isRecurrenceException() && masters.has(e.uid))
            continue;
        if (!e.startDate)
            continue;
        if (e.isRecurring()) {
            for (const ex of events.filter(x => x.uid === e.uid && x.isRecurrenceException()))
                e.relateException(ex);
            const it = e.iterator();
            let i = 0;
            for (; i < 100000; i++) {
                const n = it.next();
                if (!n || n.toJSDate() >= end)
                    break;
                const d = e.getOccurrenceDetails(n);
                add(d.item, d.startDate, d.endDate, n.toString());
                if (out.length >= 2000)
                    break;
            }
            if (i === 100000)
                warnings.push('Una serie recurrente excede el límite de expansión.');
        }
        else
            add(e, e.startDate, e.endDate);
        if (out.length >= 2000) {
            warnings.push('Se alcanzó el límite de 2,000 eventos.');
            break;
        }
    }
    return { events: out.sort((a, b) => a.start.localeCompare(b.start)), warnings };
}

class Calendars {
    constructor(dir, safe, shell, legacy) {
        this.dir = dir;
        this.safe = safe;
        this.shell = shell;
        this.legacy = legacy;
        this.items = [];
        this.accounts = [];
        this.clients = new Map([['legacy', legacy]]);
        this.file = path.join(dir, 'calendar-v3.bin');
    }
    async init() {
        try {
            if (this.safe.isEncryptionAvailable()) {
                const d = JSON.parse(this.safe.decryptString(await fs.readFile(this.file)));
                this.items = d.items || [];
                this.accounts = d.accounts || [];
            }
        }
        catch { }
        for (const a of this.accounts) {
            const g = new Google(path.join(this.dir, 'calendar-accounts', a.id), this.safe, this.shell);
            await g.init();
            this.clients.set(a.id, g);
        }
    }
    async save() {
        if (this.safe.isEncryptionAvailable())
            await fs.writeFile(this.file, this.safe.encryptString(JSON.stringify({ items: this.items, accounts: this.accounts })));
    }
    status() {
        return {
            accounts: [
                { id: 'legacy', name: 'Google · cuenta principal', ...this.legacy.status() },
                ...this.accounts.map(a => ({ ...a, ...this.clients.get(a.id).status() }))
            ],
            items: this.items.map(({ id, name, type, writable, taskWrite }) => ({ id, name, type, writable: !!writable, taskWrite: !!taskWrite })),
            persistent: this.safe.isEncryptionAvailable()
        };
    }
    client(id) {
        const g = this.clients.get(id);
        if (!g)
            throw Error('Cuenta no encontrada.');
        return g;
    }
    async addAccount(name) {
        const a = { id: crypto.randomUUID(), name: String(name || 'Google adicional').trim().slice(0, 70) };
        const g = new Google(path.join(this.dir, 'calendar-accounts', a.id), this.safe, this.shell);
        await g.init();
        if (this.legacy.config) {
            g.config = { ...this.legacy.config };
            await fs.writeFile(path.join(g.dir, 'google-client.json'), JSON.stringify(g.config), { mode: 0o600 });
        }
        this.accounts.push(a);
        this.clients.set(a.id, g);
        await this.save();
        return this.status();
    }
    async removeAccount(id) {
        if (id === 'legacy')
            throw Error('Desconecta la cuenta principal en su lugar.');
        const g = this.client(id);
        await g.disconnect();
        this.accounts = this.accounts.filter(a => a.id !== id);
        this.clients.delete(id);
        await fs.rm(g.dir, { recursive: true, force: true });
        await this.save();
        return this.status();
    }
    async list(id) {
        return this.client(id).listCalendars();
    }
    async addFeed({ name, url, file }) {
        name = String(name || 'Calendario ICS').trim().slice(0, 70);
        let item = { id: crypto.randomUUID(), name, type: file ? 'file' : 'ics' };
        if (file) {
            const s = await fs.stat(file);
            if (s.size > MAX)
                throw Error('Archivo demasiado grande (8 MB máximo).');
            item.text = await fs.readFile(file, 'utf8');
        }
        else
            item.url = feedUrl(url);
        await parseICS(item.text || await download(item.url));
        this.items.push(item);
        await this.save();
        return this.status();
    }
    async addBridge(o) {
        const config = bridgeConfig(o);
        const r = await bridgeSync(config);
        const item = {
            id: crypto.randomUUID(),
            name: String(o.name || 'Google por ID').trim().slice(0, 70),
            type: 'bridge',
            ...config,
            writable: r.writable,
            taskWrite: r.taskWrite
        };
        this.items.push(item);
        await this.save();
        return this.status();
    }
    bridgeItem(selection) {
        const item = this.items.find(x => x.id === selection?.id && x.type === 'bridge');
        if (!item)
            throw Error('Conexión de Apps Script no encontrada.');
        return item;
    }
    async createEvent(o) {
        const s = o.selection || { type: 'bridge', id: o.id };
        const title = String(o.title || '').trim().slice(0, 140), start = new Date(o.start), end = new Date(o.end);
        if (!title || !Number.isFinite(+start) || !Number.isFinite(+end) || end <= start || end - start > 7 * 86400000)
            throw Error('Título u horario inválidos.');
        const payload = { title, start: start.toISOString(), end: end.toISOString() };
        if (s.type === 'google') {
            const g = this.client(s.account);
            const list = await g.listCalendars();
            if (!list.some(c => c.id === s.calendar && c.writable))
                throw Error('El calendario no permite escritura o no está disponible.');
            return g.createEvent(s.calendar, payload);
        }
        if (s.type === 'bridge') {
            const item = this.bridgeItem(s);
            if (!item.writable)
                throw Error('Actualiza la agenda y habilita creación en el puente.');
            return bridgeRequest(item, 'create', payload);
        }
        throw Error('El calendario es de solo lectura.');
    }
    async taskLists(s) {
        if (s?.type === 'google')
            return this.client(s.account).taskLists();
        if (s?.type === 'bridge') {
            const item = this.bridgeItem(s);
            if (!item.taskWrite)
                throw Error('Habilita Google Tasks en el puente y actualiza la agenda.');
            const r = await bridgeRequest(item, 'taskLists');
            if (!Array.isArray(r.lists))
                throw Error('El puente no devolvió listas válidas.');
            return r.lists.filter(x => typeof x.id === 'string' && typeof x.title === 'string').slice(0, 2000);
        }
        throw Error('Conecta una cuenta Google con permiso de Tasks.');
    }
    async createTask(o) {
        const s = o.selection, title = String(o.title || '').trim(), list = String(o.list || ''), due = String(o.due || '');
        if (!title || title.length > 140 || !list || list.length > 512 || due && (!/^\d{4}-\d{2}-\d{2}$/.test(due) || !Number.isFinite(Date.parse(due)) || new Date(due).toISOString().slice(0, 10) !== due))
            throw Error('Título, lista o fecha inválidos.');
        if (!(await this.taskLists(s)).some(x => x.id === list))
            throw Error('Lista de tareas no disponible.');
        if (s.type === 'google')
            return this.client(s.account).createTask(list, { title, due });
        return bridgeRequest(this.bridgeItem(s), 'createTask', { title, list, due });
    }
    async removeFeed(id) {
        this.items = this.items.filter(a => a.id !== id);
        await this.save();
        return this.status();
    }
    async sync(selection) {
        if (!selection)
            return { events: [], warnings: [] };
        if (selection.type === 'google') {
            const r = await this.client(selection.account).sync({ calendar: selection.calendar });
            if (r.events === null)
                throw Error(r.errors.join(' · '));
            return { events: r.events, warnings: [] };
        }
        const item = this.items.find(x => x.id === selection.id);
        if (!item)
            throw Error('Calendario no encontrado.');
        if (item.type === 'bridge') {
            const r = await bridgeSync(item);
            if (item.writable !== r.writable || item.taskWrite !== r.taskWrite) {
                item.writable = r.writable;
                item.taskWrite = r.taskWrite;
                await this.save();
            }
            return r;
        }
        return parseICS(item.text || await download(item.url));
    }
}
module.exports = { Calendars, feedUrl, download, parseICS };
