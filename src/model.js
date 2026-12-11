(function (root, factory) {
    const api = factory();
    if (typeof module === 'object')
        module.exports = api;
    else
        root.NucleusModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const defaults = () => ({
        tasks: [],
        habits: [
            {
                id: 'water',
                name: 'Agua',
                unit: 'vasos',
                goal: 8,
                interval: 60,
                icon: 'drop'
            },
            {
                id: 'stretch',
                name: 'Estiramientos',
                unit: 'pausas',
                goal: 3,
                interval: 90,
                icon: 'activity'
            },
            {
                id: 'exercise',
                name: 'Ejercicio',
                unit: 'series',
                goal: 1,
                interval: 0,
                icon: 'bolt'
            }
        ],
        history: {},
        lastReminder: {},
        lastHabit: {},
        settings: {
            focus: 25,
            rest: 5,
            notifications: true,
            hover: true,
            alwaysOnTop: true,
            position: 'center',
            quietStart: 22,
            quietEnd: 8,
            startup: false,
            navLabels: false,
            passiveGlass: true,
            mediaEnabled: true,
            mediaSource: ""
        },
        timer: { mode: 'focus', ends: 0, left: 1500, completed: 0 },
        events: [],
        remoteTasks: [],
        syncAt: 0
    });
    const remaining = (timer, now = Date.now()) => timer.ends ? Math.max(0, Math.ceil((timer.ends - now) / 1000)) : Math.max(0, timer.left);
    const fmt = (sec) => `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    const quiet = (hour, start, end) => start === end ? false : start < end ? hour >= start && hour < end : hour >= start || hour < end;
    const normalized = (v) => String(v ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
    function parseTasks(rows, columns = {}) {
        if (!rows?.length)
            return [];
        const head = rows[0].map(normalized);
        const find = (custom, alts) => custom ? head.indexOf(normalized(custom)) : alts.map(x => head.indexOf(x)).find(x => x >= 0) ?? -1;
        const t = find(columns.title, [
            'titulo',
            'tarea',
            'nombre',
            'title',
            'task',
            'name',
            'actividad'
        ]);
        const s = find(columns.status, ['estado', 'status', 'completado', 'done', 'fase']);
        const d = find(columns.due, ['fecha limite', 'fecha', 'vencimiento', 'due date', 'due', 'deadline']);
        const id = find(columns.id, ['id', 'task id', 'id tarea']);
        if (t < 0)
            throw Error('No se encontró la columna de título. Configúrala en Ajustes.');
        return rows.slice(1).map((r, i) => ({
            id: String(r[id] ?? i + 2),
            title: String(r[t] ?? '').trim(),
            done: [
                'true',
                '1',
                'si',
                'hecho',
                'completado',
                'completada',
                'done',
                'completed',
                'finalizado',
                'finalizada',
                'cerrado',
                'cerrada'
            ].includes(normalized(r[s])),
            status: String(r[s] ?? ''),
            due: String(r[d] ?? '')
        })).filter(r => r.title);
    }
    return {
        dayKey,
        defaults,
        remaining,
        fmt,
        quiet,
        parseTasks
    };
});
