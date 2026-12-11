(function (root, factory) {
    const m = factory();
    if (typeof module === 'object')
        module.exports = m;
    else
        root.IslandState = m;
})(globalThis, () => {
    const delays = { peek: 160, full: 950, leave: 650 };
    const initial = () => ({ stage: 'tab', since: null, outside: null, blocked: false });
    function force(s, stage, blocked = false) {
        return { ...s, stage, since: null, outside: null, blocked };
    }
    function step(s, { now, inside, trigger = inside, hover = true, pinned = false, hold = false }) {
        if (s.blocked) {
            if (!inside)
                return { ...s, blocked: false, since: null };
            return s;
        }
        if (!inside) {
            const outside = s.outside ?? now;
            if (s.stage !== 'tab' && !pinned && !hold && now - outside >= delays.leave)
                return force(s, 'tab');
            return { ...s, since: null, outside };
        }
        if (!hover || !trigger || hold || s.stage === 'full')
            return { ...s, since: null, outside: null };
        const since = s.since ?? now, wait = s.stage === 'tab' ? delays.peek : delays.full;
        if (now - since >= wait)
            return force(s, s.stage === 'tab' ? 'peek' : 'full');
        return { ...s, since, outside: null };
    }
    // Passive appearance is independent of hit testing and expansion.
    const glassDelay = 1200, glassMargin = 32;
    function glassStep(s, { now, stage, enabled = true, x, y, rect }) {
        const near = x >= rect.left - glassMargin && x <= rect.right + glassMargin && y >= rect.top - glassMargin && y <= rect.bottom + glassMargin;
        if (!enabled || stage !== 'tab' || near)
            return { awaySince: null, passive: false };
        const awaySince = s.awaySince ?? now;
        return { awaySince, passive: now - awaySince >= glassDelay };
    }
    return {
        initial,
        force,
        step,
        delays,
        glassStep,
        glassDelay,
        glassMargin
    };
});
