const { requestVolume } = require('../src/volume'), { requestMedia } = require('../src/media');
(async () => {
    const v = await requestVolume({ action: 'get' });
    console.log('Core Audio:', JSON.stringify(v));
    const m = await requestMedia({ action: 'list' });
    if (!m.ok)
        console.log('Multimedia:', m.error);
    else
        console.log(JSON.stringify(m.sessions.map(({ source, playing, seek, next, previous, toggle, duration, art }) => ({
            source,
            playing,
            seek,
            next,
            previous,
            toggle,
            duration,
            hasArt: !!art
        })), null, 2));
})().catch(e => {
    console.error(e.message);
    process.exitCode = 1;
});
