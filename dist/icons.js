const $ = selector => document.querySelector(selector);
const glyph={
 arrow:'M3 12h18m-7-7 7 7-7 7',
 grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M7 3v4m10-4v4M3 11h18M7 15h3m4 0h3M7 18h3',
 history:'M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l3 2',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
 flask:'M9 3h6M10 3v7l-6 9q-1 2 2 2h12q3 0 2-2l-6-9V3m-6 12h8',
 building:'M2 21h20M5 21V4h10v17m0-13h5v13M8 8h.5m3 0h.5m-4 4h.5m3 0h.5M9 21v-5h2v5',
 down:'m6 9 6 6 6-6',right:'m9 6 6 6-6 6',x:'M6 6l12 12M6 18L18 6',
 sliders:'M3 7h5m4 0h9M3 17h9m4 0h5M8 4h4v6H8zM12 14h4v6h-4z',
 layers:'M12 3 2 8l10 5 10-5-10-5M2 12l10 5 10-5M2 16l10 5 10-5',
 full:'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
 plus:'M12 5v14M5 12h14',minus:'M5 12h14',
 center:'M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M12 2v3m0 14v3M2 12h3m14 0h3m-10 0h.1',
 alert:'M10.4 4q1.6-2.8 3.2 0l8.1 14Q23 21 20 21H4q-3 0-1.7-3zM12 9v4m0 4h.01',
 laptop:'M5 17V5h14v12M4 17h16l2 3H2z',
 book:'M2 5q5-2 10 1 5-3 10-1v14q-5-2-10 1-5-3-10-1zM12 6v14',
 people:'M15 21v-2a6 4 0 0 0-12 0v2M12.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 4q5 0 5 5',
 route:'M6 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6m12 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6M9 6h7a3 3 0 1 1 0 6H8a3 3 0 1 0 0 6h7',
 swap:'M3 8h17l-4-4m5 12H4l4 4',
 check:'M4 12l5 5L20 6',ok:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0m-15 0 4 4 6-7',
 pin:'M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',list:'M9 5h12M9 12h12M9 19h12M3 5h1m-1 7h1m-1 7h1'
};
function icon(key){return '<svg aria-hidden="true" class="ico" viewBox="0 0 24 24"><path d="'+glyph[key]+'"/></svg>'}
