/* Original geometric vector artwork, stored locally, no network or external assets. */
(function (root) {
    'use strict';
    const scenes = [
        [
            'Blue Hour',
            '#b5d0e3',
            '#8c86b7',
            '<circle cx="73" cy="25" r="11" fill="#ffdfaa"/><path d="M0 68L100 8V100H0Z" fill="#40577b"/><path d="M0 88L100 30V100H0Z" fill="#263650"/>'
        ],
        [
            'Quiet Morning',
            '#8370a7',
            '#dfa9bb',
            '<circle cx="70" cy="23" r="12" fill="#ffdbab"/><path d="M0 47L100 100H0Z" fill="#55365f"/>'
        ],
        [
            'Alpine Mist',
            '#b5d9d8',
            '#7195ad',
            '<circle cx="75" cy="21" r="10" fill="#fff2cf"/><path d="M0 84L33 29 58 61 76 35 100 71V100H0Z" fill="#3d657b"/><path d="M21 49L33 29 46 46 33 42Z M66 49L76 35 86 49 76 45Z" fill="#dbe9e7"/><path d="M0 80L45 66 100 89V100H0Z" fill="#244b60"/>'
        ],
        [
            'Desert Glow',
            '#e6a48e',
            '#f1cf9e',
            '<circle cx="71" cy="24" r="14" fill="#ffe6b1"/><path d="M0 58Q30 35 60 65T100 56V100H0Z" fill="#a95c6d"/><path d="M0 83Q40 47 100 86V100H0Z" fill="#693d59"/>'
        ],
        [
            'Moonlit Lake',
            '#253453',
            '#756898',
            '<circle cx="66" cy="23" r="13" fill="#eee8c9"/><path d="M0 60L24 38 49 61 79 37 100 58V100H0Z" fill="#202d47"/><path d="M0 67H100V100H0Z" fill="#435576"/><path d="M58 73h17M52 80h29M60 88h13" stroke="#cfb8d9" stroke-width="2" stroke-linecap="round"/>'
        ],
        [
            'Forest Air',
            '#b4d3b6',
            '#699e9a',
            '<circle cx="74" cy="21" r="11" fill="#f6e9b7"/><path d="M0 78L40 49 100 68V100H0Z" fill="#447c79"/><g fill="#254e53"><path d="M10 88V76H0L16 42 32 76H22V88Z"/><path d="M55 95V78H39L64 28 89 78H73V95Z"/><path d="M85 100V88H76L91 54 106 88H97V100Z"/></g>'
        ],
        [
            'Coastal Light',
            '#a5cce6',
            '#d8b7d5',
            '<circle cx="71" cy="23" r="11" fill="#ffe1b0"/><path d="M0 53Q25 63 50 53T100 53V100H0Z" fill="#6190b2"/><path d="M0 72Q28 57 55 73T100 72V100H0Z" fill="#345d83"/><path d="M0 83Q25 70 52 85T100 84" fill="none" stroke="#b8dce2" stroke-width="2"/>'
        ],
        [
            'Aurora',
            '#1b284b',
            '#635b9d',
            '<path d="M-10 35Q23 4 48 28T110 7L110 23Q75 53 48 40T-10 48Z" fill="#83d8ce" opacity=".65"/><path d="M-10 22Q24 0 51 15T110 0" stroke="#e3b6fc" stroke-width="3" fill="none" opacity=".7"/><g fill="#e4d9ff"><circle cx="20" cy="16" r="1.4"/><circle cx="73" cy="12" r="1.2"/><circle cx="89" cy="46" r="1.5"/></g><path d="M0 88L27 56 52 79 76 49 100 77V100H0Z" fill="#18283f"/>'
        ],
        [
            'Vinyl Nights',
            '#7772a9',
            '#252b48',
            '<circle cx="50" cy="50" r="36" fill="#202b42" stroke="#c4b3dd" stroke-width="1.5"/><g stroke="#6f7597" fill="none"><circle cx="50" cy="50" r="30"/><circle cx="50" cy="50" r="25"/><circle cx="50" cy="50" r="20"/></g><circle cx="50" cy="50" r="12" fill="#d4a4cf"/><circle cx="50" cy="50" r="2" fill="#29263d"/><path d="M77 18L83 44 73 57" stroke="#e7d6ee" stroke-width="3" stroke-linecap="round" fill="none"/>'
        ],
        [
            'Sound Waves',
            '#a5c9ce',
            '#3b577e',
            '<g stroke-linecap="round" stroke="#e1f4ee" stroke-width="4" fill="none"><path d="M11 48v4M21 39v22M31 29v42M41 18v64M51 33v34M61 24v52M71 36v28M81 42v16M91 48v4"/></g><circle cx="74" cy="18" r="4" fill="#ffdab0"/>'
        ],
        [
            'Piano Dust',
            '#d4a9be',
            '#786b9c',
            '<g transform="rotate(-28 50 50)"><rect x="3" y="27" width="94" height="48" rx="5" fill="#e8e2ef"/><g stroke="#857b9b" stroke-width="1"><path d="M17 27v48M30 27v48M43 27v48M56 27v48M69 27v48M82 27v48"/></g><g fill="#34334c"><rect x="12" y="27" width="9" height="28" rx="2"/><rect x="26" y="27" width="9" height="28" rx="2"/><rect x="51" y="27" width="9" height="28" rx="2"/><rect x="64" y="27" width="9" height="28" rx="2"/><rect x="78" y="27" width="9" height="28" rx="2"/></g></g>'
        ],
        [
            'Orbit Audio',
            '#b4a0e0',
            '#495584',
            '<g fill="none" stroke="#dbc8fa" opacity=".7"><circle cx="50" cy="50" r="35"/><circle cx="50" cy="50" r="27"/><ellipse cx="50" cy="50" rx="43" ry="15" transform="rotate(-37 50 50)"/></g><circle cx="50" cy="50" r="13" fill="#c4b2ee"/><circle cx="77" cy="24" r="5" fill="#ffdbaf"/><circle cx="20" cy="74" r="3" fill="#b6e8e5"/>'
        ]
    ];
    const covers = scenes.map(([name, a, b, shapes]) => ({
        name,
        uri: 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="sky" x2="0.3" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="100" height="100" fill="url(#sky)"/>${shapes}</svg>`)
    }));
    function forTrack(s) {
        const key = [s?.title, s?.artist, s?.album, s?.source].join('|');
        let h = 2166136261;
        for (let i = 0; i < key.length; i++)
            h = Math.imul(h ^ key.charCodeAt(i), 16777619);
        return covers[(h >>> 0) % covers.length];
    }
    const api = { covers, forTrack };
    if (typeof module === 'object' && module.exports)
        module.exports = api;
    else
        root.NucleusCovers = api;
})(typeof window === 'undefined' ? globalThis : window);
