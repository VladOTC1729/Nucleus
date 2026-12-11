const { contextBridge, ipcRenderer } = require('electron');
const call = (name) => (v) => ipcRenderer.invoke(name, v);
const sub = (name) => (fn) => {
    const handler = (_e, v) => fn(v);
    ipcRenderer.on(name, handler);
    return () => ipcRenderer.removeListener(name, handler);
};
contextBridge.exposeInMainWorld('nucleus', {
    region: call('window:region'),
    agents: {
        status: call('agent:status'),
        folder: call('agent:folder'),
        prepare: call('agent:prepare'),
        help: call('agent:help')
    },
    volume: call('volume:request'),
    expand: call('window:expand'),
    pin: call('window:pin'),
    settings: call('window:settings'),
    notify: call('window:notify'),
    onState: sub('window:state'),
    onCursor: sub('window:cursor'),
    onPosition: sub('window:position'),
    nudge: call('window:nudge'),
    hold: call('window:hold'),
    media: { request: call('media:request'), open: call('media:open') },
    cal: {
        help: call('cal:help'),
        status: call('cal:status'),
        addAccount: call('cal:addAccount'),
        removeAccount: call('cal:removeAccount'),
        configure: call('cal:configure'),
        connect: call('cal:connect'),
        connectWrite: call('cal:connectWrite'),
        taskLists: call('cal:taskLists'),
        createTask: call('cal:createTask'),
        disconnect: call('cal:disconnect'),
        list: call('cal:list'),
        addFeed: call('cal:addFeed'),
        addBridge: call('cal:addBridge'),
        createEvent: call('cal:createEvent'),
        import: call('cal:import'),
        removeFeed: call('cal:removeFeed'),
        sync: call('cal:sync')
    },
    google: {
        status: call('google:status'),
        configure: call('google:configure'),
        connect: call('google:connect'),
        disconnect: call('google:disconnect'),
        sync: call('google:sync'),
        open: call('google:open')
    }
});
