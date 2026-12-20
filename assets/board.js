/* hngn.org split-flap board */
(() => {
  'use strict';

  // ---------- tunables ----------
  const CFG = {
    flapMs: 66,           // one flap (top falls + bottom rises)
    jitter: 0.15,         // per-flap speed variation
    bootCap: 18,          // max flaps per tile on first load
    cap: 9,               // max flaps per tile afterwards
    name: {
      full: [2500, 4500],    // time showing the full name
      blinkGap: [600, 1500], // gap between random blinks
      blink: [250, 900],     // how long a blinked tile stays dark
      decay: [80, 200],      // gap between tiles dropping out
      hold: [2000, 3200],    // time showing HNGN
      restore: [60, 160],    // gap between tiles coming back
      pause: [1700, 2500],   // full name again, before it turns to its Vietnamese spelling
      wave: [45, 80],        // gap between tiles as that spelling flips in (and out)
      native: [1700, 2300],  // time showing the Vietnamese spelling
    },
    rotate: [3000, 8000],    // each row re-rolls its nonsense time / gate in this window
    songMs: 120000,          // music-of-the-day line changes this often
    photoShuffleMs: 15000,   // gallery grids shuffle a few photos this often
  };

  // character drums: a tile flaps through these in order
  const FULL = " ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,-@:/&'!?+()\"#$%*";
  const DIGITS = ' 0123456789';
  const NUM = '0123456789';
  const ALPHA = 'ABCDEFGHIJKLMNPQRSTUVWXYZ?'; // no O: it reads as a zero
  // tile counts per column, shared by both panels. Every row sits on a grid of tile-wide
  // slots: the colon takes one slot and each block is followed by one empty slot.
  const W = { time: 4, code: 3, place: 17, gate: 2, status: 10 };
  const SLOTS = {
    full: (W.time + 1) + 1 + W.code + 1 + W.place + 1 + W.gate + 1 + W.status, // 40
    compact: (W.time + 1) + 1 + W.code + 1 + W.place + 1 + 1,                   // 28, lamp in the last slot
  };
  // music line: full width uses the slots after the time block and before the sound button
  const songTiles = (mode) => SLOTS[mode] - 2; // one gap slot, then the sound button in the last slot

  const root = document.getElementById('board');
  const src = document.getElementById('source');
  if (!root || !src) return;

  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  const reduced = () => motionQuery.matches;

  // ---------- utils ----------
  const rand = ([a, b]) => a + Math.random() * (b - a);
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  const whenVisible = () => (document.hidden
    ? new Promise((r) => document.addEventListener('visibilitychange', function f() {
        if (!document.hidden) { document.removeEventListener('visibilitychange', f); r(); }
      }))
    : null);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms)).then(whenVisible);

  function h(tag, cls, attrs, kids) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) el.setAttribute(k, v);
    if (kids != null) (Array.isArray(kids) ? kids : [kids]).forEach((k) => el.append(k));
    return el;
  }
  const svg = (markup) => {
    const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    s.setAttribute('viewBox', '0 0 24 24');
    s.setAttribute('aria-hidden', 'true');
    s.innerHTML = markup;
    return s;
  };
  const PLANE = '<path d="M21.5 11.2c.8 0 1.5.4 1.5.8s-.7.8-1.5.8H15l-4.6 7.4H8.3l2.4-7.4H6l-1.6 2.2H2.6l1-3-1-3h1.8L6 11.2h4.7L8.3 3.8h2.1l4.6 7.4z"/>';
  const ICONS = {
    cam: '<path fill-rule="evenodd" d="M8.6 4.5 7.2 6.5H4a2 2 0 0 0-2 2V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.5a2 2 0 0 0-2-2h-3.2l-1.4-2zM12 17.6a4.3 4.3 0 1 0 0-8.6 4.3 4.3 0 0 0 0 8.6zm0-2.1a2.2 2.2 0 1 1 0-4.4 2.2 2.2 0 0 1 0 4.4z"/>',
    bag: '<path fill-rule="evenodd" d="M9 3.5h6a1.2 1.2 0 0 1 1.2 1.2v2.1H20a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8.8a2 2 0 0 1 2-2h3.8V4.7A1.2 1.2 0 0 1 9 3.5zm.9 3.3h4.2V5.4H9.9zM2 12.6h20v1.3H2z"/>',
    box: '<path fill-rule="evenodd" d="M12 2.2 21 6.6v10.8L12 21.8 3 17.4V6.6zm0 2.2L6.1 7.3 12 10.1l5.9-2.8zM4.9 8.8v7.4l6.1 3v-7.5zm14.2 0L13 11.7v7.5l6.1-3z"/>',
    note: '<path d="M8.2 5 20.5 2.2v3.3L10.2 7.8v10H8.2zM18.5 6h2v10.2h-2z"/><ellipse cx="6.6" cy="17.9" rx="3.3" ry="2.5" transform="rotate(-22 6.6 17.9)"/><ellipse cx="16.9" cy="16.3" rx="3.3" ry="2.5" transform="rotate(-22 16.9 16.3)"/>',
    pen: '<g transform="rotate(45 12 12)"><path d="M10.1 .8h3.8a1.1 1.1 0 0 1 1.1 1.1v2.3H9V1.9A1.1 1.1 0 0 1 10.1 .8zM9 5.8h6v11.4l-3 6-3-6z"/></g>',
    mail: '<path fill-rule="evenodd" d="M3.2 5h17.6A1.2 1.2 0 0 1 22 6.2v11.6a1.2 1.2 0 0 1-1.2 1.2H3.2A1.2 1.2 0 0 1 2 17.8V6.2A1.2 1.2 0 0 1 3.2 5zm1.4 2L12 12.6 19.4 7z"/>',
    arr: `<g transform="rotate(28 12 12) translate(0 -1)">${PLANE}</g><rect x="2" y="21" width="20" height="1.6" rx=".8"/>`,
    dep: `<g transform="rotate(-28 12 12) translate(0 -1)">${PLANE}</g><rect x="2" y="21" width="20" height="1.6" rx=".8"/>`,
  };

  // ---------- sound (synthesised clack, off by default) ----------
  const Sound = {
    on: false, ctx: null, buf: null, last: 0,
    ensure() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.02);
      this.buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 5);
    },
    tick() {
      if (!this.on || !this.ctx || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      if (t - this.last < 0.024) return;
      this.last = t;
      const s = this.ctx.createBufferSource();
      s.buffer = this.buf;
      s.playbackRate.value = 0.75 + Math.random() * 0.5;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.value = 1400 + Math.random() * 1800; f.Q.value = 1.1;
      const g = this.ctx.createGain(); g.gain.value = 0.22;
      s.connect(f).connect(g).connect(this.ctx.destination);
      s.start(t);
    },
    set(on) {
      this.on = on;
      try { localStorage.setItem('hngn-sound', on ? '1' : '0'); } catch (e) { /* ignore */ }
      if (on) { this.ensure(); if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }
    },
  };
  try { Sound.on = localStorage.getItem('hngn-sound') === '1'; } catch (e) { /* ignore */ }
  if (Sound.on) {
    const wake = () => { Sound.ensure(); Sound.ctx && Sound.ctx.resume(); removeEventListener('pointerdown', wake); removeEventListener('keydown', wake); };
    addEventListener('pointerdown', wake);
    addEventListener('keydown', wake);
  }

  // ---------- tile ----------
  class Tile {
    constructor(ch) {
      this.ch = ch; this.target = ch; this.opts = {}; this.steps = 0; this.running = false;
      const el = this.el = document.createElement('span');
      el.className = 'tile';
      el.setAttribute('aria-hidden', 'true');
      el.innerHTML = '<span class="h t"><b></b></span><span class="h b"><b></b></span><span class="h ft"><b></b></span><span class="h fb"><b></b></span>';
      [this.t, this.b, this.ft, this.fb] = Array.from(el.children, (c) => c.firstChild);
      this.paint(ch);
    }
    paint(ch) { this.t.textContent = ch; this.b.textContent = ch; }
    set(ch, opts = {}) {
      if (ch === this.target) return;
      this.target = ch; this.opts = opts; this.steps = 0;
      if (reduced() || !this.el.isConnected) { this.ch = ch; this.paint(ch); return; }
      if (!this.running) this.run();
    }
    // set after a delay; a newer schedule/set always cancels an older pending one
    schedule(ch, opts, when) {
      clearTimeout(this.pend);
      if (when > 0 && !reduced()) this.pend = setTimeout(() => this.set(ch, opts), when);
      else this.set(ch, opts);
    }
    get busy() { return this.running || this.ch !== this.target; }
    pulse() {
      if (this.running || reduced() || !this.el.isConnected) return;
      this.running = true;
      this.flip(this.ch).then(() => { this.running = false; if (this.ch !== this.target) this.run(); });
    }
    async run() {
      this.running = true;
      while (this.ch !== this.target) {
        if (!this.el.isConnected || reduced()) { this.ch = this.target; this.paint(this.ch); break; }
        await this.flip(this.next());
      }
      this.running = false;
    }
    next() {
      const cur = this.ch, tgt = this.target;
      if (this.opts.direct || tgt === ' ') return tgt; // clearing a tile is a single flap
      let drum;
      if (this.opts.classed) {
        // nonsense fields: digits only ever flap through digits, letters/? through letters/?;
        // a tile that changes between the two flips straight to its new character
        drum = NUM.includes(cur) && NUM.includes(tgt) ? NUM : ALPHA.includes(cur) && ALPHA.includes(tgt) ? ALPHA : null;
        if (!drum) return tgt;
      } else {
        drum = DIGITS.includes(cur) && DIGITS.includes(tgt) ? DIGITS : FULL;
      }
      const i = drum.indexOf(cur), j = drum.indexOf(tgt);
      if (i < 0 || j < 0) return tgt;
      const dist = (j - i + drum.length) % drum.length;
      const left = Math.max(1, (this.opts.cap || CFG.cap) - this.steps);
      this.steps++;
      return drum[(i + Math.max(1, Math.ceil(dist / left))) % drum.length];
    }
    flip(next) {
      const cur = this.ch;
      const d = CFG.flapMs * (1 + (Math.random() * 2 - 1) * CFG.jitter);
      this.t.textContent = next;
      this.ft.textContent = cur;
      this.fb.textContent = next;
      this.el.classList.add('flipping');
      Sound.tick();
      const ft = this.ft.parentNode, fb = this.fb.parentNode;
      const a1 = ft.animate(
        [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }],
        { duration: d / 2, easing: 'ease-in', fill: 'forwards' });
      const a2 = fb.animate(
        [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }],
        { duration: d / 2, delay: d / 2, easing: 'ease-out', fill: 'backwards' });
      return a2.finished.catch(() => {}).then(() => {
        this.b.textContent = next;
        this.ch = next;
        this.el.classList.remove('flipping');
        a1.cancel(); a2.cancel();
      });
    }
  }

  // ---------- field: a fixed-width run of tiles ----------
  class Field {
    constructor(width, align = 'left') {
      this.w = width; this.align = align;
      this.chars = Array(width).fill(' ');
      this.tiles = []; this.colon = null; this.cell = null;
    }
    fmt(text) {
      let s = String(text || '').toUpperCase().slice(0, this.w);
      const pad = this.w - s.length;
      if (this.align === 'right') s = ' '.repeat(pad) + s;
      else if (this.align === 'center') s = ' '.repeat(pad >> 1) + s + ' '.repeat(pad - (pad >> 1));
      else s += ' '.repeat(pad);
      return [...s];
    }
    get str() { return this.chars.join(''); }
    get text() { return this.str.trim(); }
    get busy() { return this.tiles.some((t) => t.busy); }
    mount(parent, colonAt) {
      this.cell = parent; this.tiles = []; this.colon = null;
      this.chars.forEach((c, i) => {
        if (colonAt && i === colonAt) { this.colon = h('span', 'colon', { 'aria-hidden': 'true' }, ':'); parent.append(this.colon); }
        const t = new Tile(c);
        this.tiles.push(t);
        parent.append(t.el);
      });
      this.syncColon();
    }
    unmount() { this.tiles = []; this.colon = null; this.cell = null; }
    syncColon() { /* the colon is printed on the board and always shown */ }
    write(text, { stagger = 0, delay = 0, order = null, ...opts } = {}) {
      const next = this.fmt(text);
      (order || [...next.keys()]).forEach((i, k) => {
        this.chars[i] = next[i];
        const tile = this.tiles[i];
        if (tile) tile.schedule(next[i], opts, delay + k * stagger);
      });
      this.syncColon();
    }
    setAt(i, ch, opts, when = 0) { this.chars[i] = ch; if (this.tiles[i]) this.tiles[i].schedule(ch, opts, when); }
    pulse(stagger = 18, delay = 0) {
      this.tiles.forEach((t, i) => { if (t.ch !== ' ') setTimeout(() => t.pulse(), delay + i * stagger); });
    }
    tone(name) {
      if (!this.cell) return;
      this.cell.classList.remove('tone-green', 'tone-amber', 'tone-rust');
      if (name) this.cell.classList.add('tone-' + name);
    }
  }

  // ---------- rotating nonsense (times and gates) ----------
  // A nonsense value mixes letters, digits and "?". Every row always shows between `lo` and
  // `hi` digits, including while it flips: each tile shows either its old or its new
  // character, so every old/new mix is checked before a value is used.
  const isNum = (c) => c >= '0' && c <= '9';
  const numCount = (s) => [...s].filter(isNum).length;
  const yearish = (s) => s.length === 4 && isNum(s[0]) && isNum(s[1]) && +s.slice(0, 2) >= 16 && +s.slice(0, 2) <= 21;
  const NONSENSE = { time: [4, 1, 3], gate: [2, 1, 1] };
  function nonsense(kind, prev) {
    const [len, lo, hi] = NONSENSE[kind];
    const okay = (s) => { const n = numCount(s); return n >= lo && n <= hi && !yearish(s); };
    const prevOk = prev && prev.length === len && !prev.includes(' ') && okay(prev);
    for (let tries = 0; tries < 2000; tries++) {
      let s = '';
      for (let i = 0; i < len; i++) s += Math.random() < 0.5 ? pick(NUM) : pick('ABCDEFGHIJKLMNPQRSTUVWXYZ???');
      if (s === prev || !okay(s)) continue;
      if (prevOk) {
        let all = true;
        for (let m = 1; m < (1 << len) - 1 && all; m++) {
          let mix = '';
          for (let i = 0; i < len; i++) mix += (m >> i) & 1 ? s[i] : prev[i];
          all = okay(mix);
        }
        if (!all) continue;
      }
      return s;
    }
    return prev && prevOk ? prev : (kind === 'gate' ? 'A1' : 'A1B2');
  }
  // non-digit positions flip first, so a row coming from a year (all digits) drops below 4 digits at once
  function writeNonsense(f, value, { delay = 0, cap = CFG.cap } = {}) {
    const order = [...Array(value.length).keys()].sort((a, b) => isNum(value[a]) - isNum(value[b]));
    f.write(value, { order, stagger: 110, delay, cap, classed: true });
  }

  // ---------- content from the HTML source ----------
  const nameEl = src.querySelector('[data-name]');
  const NAME = (nameEl ? nameEl.dataset.name : 'HUNG NGUYEN').toUpperCase();
  const VARIANTS = (nameEl && nameEl.dataset.variants ? nameEl.dataset.variants : '')
    .split('|').map((v) => v.split(',').map(Number)).filter((v) => v.length > 1);
  // the name with its Vietnamese marks (same letters, so only the marked tiles change)
  const NATIVE = (() => {
    const n = [...(nameEl && nameEl.dataset.native ? nameEl.dataset.native : '').normalize('NFC').toUpperCase()];
    return n.length === NAME.length ? n : null;
  })();
  // where the name leads: the page's own link home if it has one (article pages), else the site root
  const HOME = (nameEl && nameEl.querySelector('a[href]') ? nameEl.querySelector('a[href]').getAttribute('href') : '') || '/';
  const TITLE = document.title;
  const IS404 = document.body.dataset.page === '404';
  // an article page: its text is shown inside the board's frame (see "articles" below)
  const DOC = document.body.dataset.page === 'article' ? src.querySelector('article') : null;
  // An article page has no panels of its own, but its frame should be the size of the home page's.
  // So it builds a blank copy of the home board, which is only ever measured: keep these row counts
  // the same as index.html (arrivals, departures).
  const HOME_ROWS = { top: 5, bottom: 5 };
  // The board grows with the window, up to 30px a tile, and an article's frame with it (like a gallery's).
  // Its text does not grow, so on a big monitor the lines would run far too long: reader.css holds the
  // article itself to a 14-inch laptop's width, and inside it tiles are sized as on a board of at most
  // this many pixels a tile (--dtw), so the title and chapter numbers keep step with the text.
  const DOC_TW = 18;

  function parseItems(ol) {
    const rows = [];
    if (!ol) return rows;
    [...ol.children].forEach((li) => {
      const d = li.dataset;
      if (!('place' in d)) { rows.push({ ...EMPTY }); return; }
      const a = li.querySelector('a[href]');
      const item = {
        href: a ? a.getAttribute('href') : null,
        target: a ? a.getAttribute('target') : null,
        copy: d.copy || null,
        done: (d.done || 'COPIED').toUpperCase(),
        status: (d.status || '').toUpperCase(),
        hoverStatus: (d.hover || '').toUpperCase(),
        fixed: 'static' in d, // printed row: no rotation, nothing to click
        greet: (d.greet || '').toUpperCase(), // clicking shows this in the status column
        label: li.textContent.replace(/\s+/g, ' ').trim(),
        hover: false, flash: null,
      };
      // data-gate fixes the gate; without it the gate rotates
      rows.push({ item, time: d.time || '*', code: d.code || '', place: d.place, gate: 'gate' in d ? d.gate : null });
    });
    return rows;
  }
  const EMPTY = { item: null, time: '', code: '', place: '' };

  const screens = {};
  src.querySelectorAll('[data-screen]').forEach((s) => {
    screens[s.dataset.screen] = {
      id: s.dataset.screen,
      title: s.dataset.title || '',
      icon: s.dataset.icon || '',
      cols: (s.dataset.cols || '').split('|'),
      rows: parseItems(s.querySelector('ol')),
    };
  });
  const navSrc = src.querySelector('nav[data-title]');
  const nav = {
    title: navSrc ? navSrc.dataset.title : 'Departures',
    cols: (navSrc ? navSrc.dataset.cols || '' : '').split('|'),
    rows: parseItems(navSrc && navSrc.querySelector('ol')),
  };

  // songs for the now-playing line: plain A–Z text that the tiles can show
  function tileText(s) {
    return String(s).replace(/[Đđ]/g, 'D').replace(/[Øø]/g, 'O').replace(/[Ææ]/g, 'AE').replace(/ß/g, 'SS').replace(/[Łł]/g, 'L')
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/[‘’`´]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/_/g, ' ')
      .toUpperCase().replace(/\s+/g, ' ').trim();
  }
  const fitsDrum = (s) => [...s].every((c) => FULL.includes(c));
  const SONGS = (Array.isArray(window.HNGN_PLAYLIST) ? window.HNGN_PLAYLIST : [])
    .map(([t, a, url]) => ({ title: tileText(t), artist: tileText(a), label: `${t} by ${a}`, url: url || null }))
    .filter((s) => s.title && fitsDrum(s.title) && fitsDrum(s.artist));
  // shorten to n tiles at a word boundary
  function clip(s, n) {
    if (s.length <= n) return s;
    const cut = s.slice(0, n + 1).lastIndexOf(' ');
    return (cut > n * 0.5 ? s.slice(0, cut) : s.slice(0, n)).replace(/[\s&,+\/-]+$/, '').trim();
  }

  if (DOC) {
    screens.home = { id: 'home', title: 'Arrivals', icon: 'arr', cols: ['Time', 'Code', 'From', 'Gate', 'Status'], rows: [] };
    nav.cols = ['Time', 'Code', 'Destination', 'Gate', 'Status'];
    nav.rows = Array.from({ length: HOME_ROWS.bottom }, () => ({ ...EMPTY }));
  }
  const leftCount = DOC ? HOME_ROWS.top : Math.max(1, ...Object.values(screens).map((s) => s.rows.length));

  // ---------- model ----------
  const newRow = (data) => ({
    time: new Field(W.time), code: new Field(W.code), place: new Field(W.place),
    gate: new Field(W.gate), status: new Field(W.status), data,
  });
  const F = { name: new Field(NAME.length), song: [null, null] };
  const top = Array.from({ length: leftCount }, () => newRow(EMPTY));
  const bottom = nav.rows.map((d) => newRow(d));
  const state = { screen: 'home', mode: null, tw: 0, forceHNGN: false, song: null, short: null, gal: null, booted: false };

  // ---------- routing ----------
  function screenFromHref(href) {
    if (!href) return null;
    let u;
    try { u = new URL(href, location.href); } catch (e) { return null; }
    if (u.origin !== location.origin || !u.hash) return null;
    const id = u.hash.slice(1);
    return screens[id] && id !== 'home' ? id : null;
  }
  // '' = home, 'contact' = a screen, 'places' = a gallery grid, 'places/3' = its third photo
  function parseHash(hash) {
    const m = String(hash).replace(/^#/, '').match(/^([a-z0-9-]+)(?:\/(\d+))?$/);
    if (m && GALLERIES[m[1]]) {
      const len = GALLERIES[m[1]].items.length;
      const n = m[2] ? Math.min(Math.max(+m[2], 1), len) - 1 : null;
      return { gid: m[1], n };
    }
    const id = m ? m[1] : '';
    return { screen: screens[id] ? id : 'home' };
  }
  function apply(t) {
    if (t.gid) openGallery(t.gid, t.n);
    else if (state.gal) closeGallery(t.screen);
    else show(t.screen);
  }
  function navTo(hash, { replace = false } = {}) {
    try {
      // remember the address we came from, so Back can return to it rather than stack another entry
      const from = replace ? (history.state && history.state.from) : location.hash.slice(1);
      history[replace ? 'replaceState' : 'pushState']({ hngn: true, from }, '', hash ? '#' + hash : location.pathname + location.search);
    } catch (e) {
      location.hash = hash; // hashchange → route()
      return;
    }
    apply(parseHash(hash));
  }
  function go(id) {
    if (id === state.screen && !state.gal) return;
    navTo(id === 'home' ? '' : id);
  }
  function route() {
    apply(parseHash(location.hash));
  }
  function setTitle() {
    if (state.gal || DOC) return; // the gallery sets its own title; an article keeps its own
    const s = screens[state.screen];
    if (state.screen === 'home' || !s) document.title = state.short && !IS404 ? state.short : TITLE;
    else document.title = `${s.title} · ${TITLE}`;
  }

  // ---------- statuses ----------
  const TONES = {
    BOARDING: 'green', ARRIVED: 'green',
    'GO TO GATE': 'amber', SCHEDULED: 'amber', OPEN: 'amber', COPY: 'amber', 'COPY EMAIL': 'amber', PLAY: 'amber',
    'XIN CHAO': 'amber', HELLO: 'amber', 'GUTEN TAG': 'amber', DELAYED: 'amber',
    TBA: 'rust', CANCELLED: 'rust', DEPARTED: 'rust', COPIED: 'rust',
  };
  const isLive = (item) => !!(item && (item.href || item.copy || item.greet));
  function statusText(r, side) {
    const it = r.data.item;
    if (!it) return '';
    if (it.flash) return it.flash;
    if (side === 'bottom') {
      const sid = screenFromHref(it.href);
      if (sid && sid === state.screen) return 'DEPARTED';
      if (it.hover && isLive(it)) return 'GO TO GATE';
    } else {
      if (it.opened) return 'ARRIVED'; // stays until you leave and come back to this screen
      if (it.hover && it.hoverStatus) return it.hoverStatus;
    }
    return it.status;
  }
  function applyTone(r, txt) {
    const tone = TONES[txt] || '';
    r.status.tone(tone);
    if (r.lampEl) r.lampEl.className = 'lamp ' + ({ green: 'go', amber: 'blink', rust: 'dim' }[tone] || '');
  }
  function refreshStatus(r, side, opts = {}) {
    const txt = statusText(r, side);
    if (r.status.text !== txt) r.status.write(txt, { stagger: 28, ...opts });
    if (opts.delay && !reduced()) setTimeout(() => applyTone(r, statusText(r, side)), opts.delay);
    else applyTone(r, txt);
  }
  function flash(r, side, txt, ms) {
    const it = r.data.item;
    it.flash = txt; refreshStatus(r, side);
    clearTimeout(it.flashT);
    it.flashT = setTimeout(() => { it.flash = null; refreshStatus(r, side); }, ms);
  }

  // write a whole row (both panels use the same columns)
  function fillRow(r, side, { delay = 0, cap = CFG.cap } = {}) {
    const d = r.data;
    if (d.item && d.time === '*') writeNonsense(r.time, nonsense('time', r.time.str), { delay, cap });
    else r.time.write(d.time, { stagger: 45, delay, cap });
    r.code.write(d.code, { stagger: 45, delay: delay + 120, cap });
    r.place.write(d.place, { stagger: 24, delay: delay + 200, cap });
    r.place.tone('');
    if (d.item) { d.item.greeting = false; clearTimeout(d.item.greetT); }
    if (d.gate != null) r.gate.write(d.gate, { stagger: 45, delay: delay + 350, cap });
    else if (d.item) writeNonsense(r.gate, nonsense('gate', r.gate.str), { delay: delay + 350, cap });
    else r.gate.write('', { delay: delay + 350 });
    refreshStatus(r, side, { delay: delay + 420, cap });
  }

  // ---------- building the board ----------
  let topTitle, topCols, topBack, topIcon, topH2;

  function colDefs(cols) {
    const defs = [['l-time', cols[0]], ['l-code', cols[1]], ['l-place', cols[2]]];
    if (state.mode === 'compact') defs.push(['l-lamp', '']);
    else defs.push(['l-gate', cols[3]], ['l-status', cols[4]]);
    return defs;
  }
  function colLabels(container, cols) {
    container.textContent = '';
    colDefs(cols).forEach(([cls, txt]) => container.append(h('span', cls, null, txt || '')));
  }

  function setTopHead(s, animate) {
    const apply = () => {
      topIcon.innerHTML = ICONS[s.icon] || '';
      topH2.textContent = s.title;
      topBack.hidden = s.id === 'home' && !IS404;
      colLabels(topCols, s.cols);
      topTitle.classList.remove('fade'); topCols.classList.remove('fade');
    };
    if (!animate || reduced()) return apply();
    topTitle.classList.add('fade'); topCols.classList.add('fade');
    setTimeout(apply, 160);
  }

  function setHit(r) {
    const it = r.data.item;
    const hit = r.hit;
    ['href', 'target', 'rel', 'role', 'tabindex', 'aria-disabled'].forEach((a) => hit.removeAttribute(a));
    hit.hidden = false;
    r.el.classList.toggle('live', isLive(it));
    if (!it) { hit.hidden = true; return; }
    if (it.fixed) return; // plain text for screen readers, not a link or button
    if (it.copy || (it.greet && !it.href)) {
      hit.setAttribute('role', 'button');
      hit.setAttribute('tabindex', '0');
    } else if (it.href) {
      hit.setAttribute('href', it.href);
      if (it.target) { hit.setAttribute('target', it.target); hit.setAttribute('rel', 'noopener'); }
    } else {
      hit.setAttribute('role', 'link');
      hit.setAttribute('aria-disabled', 'true');
      hit.setAttribute('tabindex', '0');
    }
  }
  function setLabel(r, side) {
    const it = r.data.item;
    r.hit.textContent = '';
    if (!it) return;
    const st = statusText(r, side);
    r.hit.append(h('span', 'sr', null, st ? `${it.label}. ${st.toLowerCase()}` : it.label));
  }

  // arrivals: the local greeting flips in, in yellow, over the city name (and back again)
  function showGreeting(r, on) {
    const it = r.data.item;
    it.greeting = on;
    r.place.write(on ? it.greet : r.data.place, { stagger: 22 });
    r.place.tone(on ? 'amber' : '');
  }

  function hoverRow(r, on, side) {
    const it = r.data.item;
    if (!isLive(it)) return;
    r.el.classList.toggle('hover', on);
    if (it.greet) {
      it.hover = on;
      if (r.lastPointer !== 'touch') showGreeting(r, on); // a tap is handled on click
      return;
    }
    if (on) r.place.pulse(16);
    if (side === 'bottom' || it.hoverStatus) { it.hover = on; refreshStatus(r, side); }
  }

  function activate(r, side, e) {
    const it = r.data.item;
    if (!it || it.fixed) return;
    if (it.copy) {
      e.preventDefault();
      const done = () => {
        it.opened = true; refreshStatus(r, side);
        // the status column is hidden on phones, so the address itself briefly flips to COPIED
        r.place.write('COPIED', { stagger: 22 }); r.place.tone('amber');
        clearTimeout(it.copyT);
        it.copyT = setTimeout(() => { if (r.data.item === it) { r.place.write(r.data.place, { stagger: 22 }); r.place.tone(''); } }, 2000);
      };
      const fallback = () => {
        const ta = h('textarea', null, { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
        ta.value = it.copy; document.body.append(ta); ta.select();
        try { document.execCommand('copy'); } catch (err) { /* ignore */ }
        ta.remove(); done();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(it.copy).then(done, fallback);
      else fallback();
      return;
    }
    if (it.greet) {
      // with a mouse the greeting is already showing; on a phone a tap shows it for a few seconds
      e.preventDefault();
      if (r.lastPointer === 'touch' || !it.greeting) {
        showGreeting(r, true);
        clearTimeout(it.greetT);
        it.greetT = setTimeout(() => { if (r.data.item === it && !(it.hover && r.lastPointer !== 'touch')) showGreeting(r, false); }, 2500);
      }
      return;
    }
    if (!it.href) { e.preventDefault(); flash(r, side, 'TBA', 1600); return; }
    const gid = galFromHref(it.href);
    if (gid) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navTo(gid);
      return;
    }
    const sid = screenFromHref(it.href);
    if (sid) {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      go(state.screen === sid ? 'home' : sid);
      return;
    }
    if (side === 'top') { it.opened = true; refreshStatus(r, side); } // e.g. LinkedIn: ARRIVED in green
    else flash(r, side, 'DEPARTED', 4000);
  }

  function buildRow(r, side) {
    const compact = state.mode === 'compact';
    r.el = h('li', 'row');
    const cell = (cls, f, colonAt) => { const c = h('span', 'cell ' + cls); f.mount(c, colonAt); r.el.append(c); };
    cell('c-time', r.time, 2);
    cell('c-code', r.code);
    cell('c-place', r.place);
    r.lampEl = null;
    if (compact) {
      r.gate.unmount(); r.status.unmount();
      r.lampEl = h('span', 'lamp', { 'aria-hidden': 'true' });
      r.el.append(h('span', 'cell c-lamp', null, r.lampEl));
    } else {
      cell('c-gate', r.gate);
      cell('c-status', r.status);
    }
    r.hit = h('a', 'hit');
    r.el.append(r.hit);
    setHit(r); setLabel(r, side);
    applyTone(r, r.status.text);
    r.hit.addEventListener('pointerdown', (e) => { r.lastPointer = e.pointerType; });
    r.hit.addEventListener('mouseenter', () => hoverRow(r, true, side));
    r.hit.addEventListener('mouseleave', () => hoverRow(r, false, side));
    r.hit.addEventListener('focus', () => hoverRow(r, true, side));
    r.hit.addEventListener('blur', () => hoverRow(r, false, side));
    r.hit.addEventListener('click', (e) => activate(r, side, e));
    r.hit.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && !r.hit.hasAttribute('href')) { e.preventDefault(); activate(r, side, e); }
    });
    return r.el;
  }

  function panel(side, title, icon, rows) {
    const sec = h(side === 'bottom' ? 'nav' : 'section', 'panel', { 'aria-labelledby': 'pt-' + side });
    const t = h('div', 'ptitle');
    const ic = svg(ICONS[icon] || '');
    const h2 = h('h2', null, { id: 'pt-' + side }, title);
    t.append(ic, h2);
    const cols = h('div', 'cols', { 'aria-hidden': 'true' });
    const list = h('ol', 'rows', side === 'top' ? { 'aria-live': 'polite' } : null);
    rows.forEach((r) => list.append(buildRow(r, side)));
    sec.append(t, cols, list);
    return { sec, t, ic, h2, cols };
  }

  function build() {
    root.textContent = '';
    root.dataset.mode = state.mode;
    const s = screens[state.screen] || screens.home;

    // name
    const nameA = h('a', 'name', { href: HOME, 'aria-label': 'Hung Nguyen' });
    F.name.mount(nameA);
    lightCore();
    nameA.addEventListener('click', (e) => {
      if (IS404 || DOC) return;
      e.preventDefault();
      if (state.screen !== 'home' || state.gal) go('home');
      else state.forceHNGN = true;
    });
    root.append(h('header', 'head', null, [h(DOC ? 'p' : 'h1', 'h1', null, nameA)])); // an article's title is its h1

    // arrivals (or the screen chosen in departures) on top, departures below
    const tp = panel('top', s.title, s.icon, top);
    topTitle = tp.t; topIcon = tp.ic; topH2 = tp.h2; topCols = tp.cols;
    topBack = h('button', 'back', { type: 'button' }, '← Back');
    topBack.addEventListener('click', () => (IS404 ? location.assign('/') : go('home')));
    topTitle.append(topBack);
    setTopHead(s, false);
    const bp = panel('bottom', nav.title, 'dep', bottom);
    colLabels(bp.cols, nav.cols);
    root.append(bp.sec, tp.sec);
    markSelected();

    // now playing + sound
    const tk = h('div', 'ticker');
    const lines = h('span', 'tk-lines', { 'aria-hidden': 'true' }, [h('span', 'tk-line'), h('span', 'tk-line')]);
    const snd = h('button', 'snd', { type: 'button', 'aria-pressed': String(Sound.on), 'aria-label': 'Flap sound', title: 'Flap sound' });
    snd.append(svg('<path d="M4 9h4l5-4v14l-5-4H4z"/><path class="on-only" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/><path class="off-only" d="M17 9.5l5 5M22 9.5l-5 5"/>'));
    snd.addEventListener('click', () => { Sound.set(!Sound.on); snd.setAttribute('aria-pressed', String(Sound.on)); });
    state.songSr = h('span', 'sr');
    const tkTitle = h('div', 'ptitle', null, [svg(ICONS.note), h('h2', 'sr', null, 'Music')]);
    state.songLink = h('a', 'hit', { target: '_blank', rel: 'noopener' }, state.songSr);
    const link = h('span', 'tk-link', null, [lines, state.songLink]);
    state.songLink.addEventListener('mouseenter', () => songHover(true));
    state.songLink.addEventListener('mouseleave', () => songHover(false));
    state.songLink.addEventListener('focus', () => songHover(true));
    state.songLink.addEventListener('blur', () => songHover(false));
    tk.append(tkTitle, h('div', 'tk-lbl', { 'aria-hidden': 'true' }, 'On today’s playlist...'), h('div', 'tk-body', null, [link, snd]));
    state.linkWrap = link;
    if (!SONGS.length && !DOC) tk.hidden = true;
    root.append(tk);
    state.lines = [...lines.children];
    songLabel();
    buildGallery();
    if (DOC) buildReader();
  }

  function songLines(n) {
    const s = state.song;
    if (!s) return ['', ''];
    // an artist line that doesn't fit shows just the first-named artist ("DUA LIPA & THE BLESSED MADONNA" -> "DUA LIPA")
    const artist = s.artist.length > n ? s.artist.split(/ & |, /)[0] : s.artist;
    return [clip(s.title, n), clip(artist, n)];
  }
  function songLabel() {
    if (state.songSr) state.songSr.textContent = state.song ? `On today’s playlist: ${state.song.label}. Opens in Apple Music` : '';
    if (state.songLink) {
      if (state.song && state.song.url) state.songLink.setAttribute('href', state.song.url);
      else state.songLink.removeAttribute('href');
    }
  }
  function songHover(on) {
    if (!state.linkWrap || !state.song || !state.song.url) return;
    state.linkWrap.classList.toggle('hover', on);
    if (on) F.song.forEach((f, i) => f && f.pulse(14, i * 60));
  }
  function fitTicker() {
    if (!state.lines || (!SONGS.length && !DOC)) return;
    const n = songTiles(state.mode);
    // lines already in place stay: rebuilding them would cut short a song that is still flipping in
    if (F.song[0] && F.song[0].w === n && F.song[0].cell === state.lines[0]) return;
    state.lines.forEach((l) => { l.textContent = ''; });
    const text = songLines(n);
    state.lines.forEach((l, i) => {
      const f = new Field(n);
      f.chars = f.fmt(state.songShown ? text[i] : '');
      f.mount(l);
      F.song[i] = f;
    });
  }
  function playSong(song, { delay = 0, cap = CFG.cap, gap = 250 } = {}) {
    state.song = song; state.songShown = true;
    songLabel();
    if (!F.song[0]) return;
    const text = songLines(F.song[0].w);
    F.song.forEach((f, i) => f.write(text[i], { stagger: 30, delay: delay + i * gap, cap }));
  }

  // ---------- layout ----------
  const UNITS = { full: SLOTS.full + 3.8, compact: SLOTS.compact + 1.9 };
  // sizes snap to the screen's physical pixels (a third of a CSS pixel on a 3x phone), not whole
  // CSS pixels, so a phone-sized board can use nearly all of the screen's width
  const snap = (v) => { const r = window.devicePixelRatio || 1; return Math.floor(v * r) / r; };
  // The height the board is fitted to: the window's with the browser's bars showing (100svh). On tablets
  // the bars slide away as a long page scrolls, which must not make a gallery or an article wider than
  // the board they were opened from.
  const viewH = (() => {
    const probe = h('div', null, { 'aria-hidden': 'true', style: 'position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none' });
    return () => {
      if (!probe.isConnected) document.body.append(probe);
      return probe.offsetHeight || innerHeight;
    };
  })();
  function layout() {
    const vw = document.documentElement.clientWidth;
    const gutter = vw < 640 ? 8 : 24;
    // the room there is: the page's own width (which leaves out the space kept for a scrollbar), less its margins
    const avail = Math.min((document.body.clientWidth || vw) - 2 * gutter, 1800);
    const mode = vw < 640 ? 'compact' : 'full';
    let tw = Math.max(10, snap(Math.min(avail / UNITS[mode], 30)));
    const setVars = () => {
      const hw = mode === 'compact'
        ? snap(Math.min(tw * 2.4, (avail - tw * 1.6) / NAME.length))
        : snap(Math.min(tw * 2.3, 64));
      root.style.setProperty('--tw', tw + 'px');
      root.style.setProperty('--dtw', Math.min(tw, DOC_TW) + 'px');
      root.style.setProperty('--hw', hw + 'px');
      root.style.setProperty('--slots', SLOTS[mode]);
      state.tw = tw;
    };
    const changed = mode !== state.mode;
    state.mode = mode;
    setVars();
    if (changed) build();
    const view = ['gal', 'doc'].find((c) => root.classList.contains(c));
    const scrollY = window.scrollY; // hiding a long gallery or article to measure would otherwise jump the page
    root.classList.remove('gal', 'doc'); // measure the board itself, not the gallery or article
    root.style.width = '';
    fitTicker(); // fixed tile count, so the board can be measured with it in place
    // refine from the real size (everything scales with --tw); on larger screens also fit the height
    const w = Math.max(root.offsetWidth, root.scrollWidth);
    let exact = tw * avail / w;
    if (mode === 'full') exact = Math.min(exact, Math.max(16, tw * (viewH() - 2 * gutter) / root.offsetHeight));
    const next = Math.max(10, snap(Math.min(exact, 30)));
    if (next !== tw) { tw = next; setVars(); }
    // every view keeps exactly this width: a gallery or an article works its own out from the tile size,
    // which can come to a hair more than the board's rows
    root.style.width = getComputedStyle(root).width;
    if (view) { root.classList.add(view); sizeStage(); window.scrollTo(0, scrollY); }
  }

  // ---------- screens ----------
  // the departure for the open screen shows in yellow (its status reads DEPARTED in red)
  function markSelected() {
    bottom.forEach((r) => {
      const it = r.data.item;
      if (r.el) r.el.classList.toggle('sel', !!it && screenFromHref(it.href) === state.screen && state.screen !== 'home');
    });
  }

  function show(id, { boot = false } = {}) {
    const s = screens[id] || screens.home;
    if (!s) return;
    const changed = s.id !== state.screen;
    state.screen = s.id;
    if (!boot && !changed) return;
    if (!boot) setTopHead(s, true);
    top.forEach((r, i) => {
      r.data = s.rows[i] || EMPTY;
      if (r.data.item) { r.data.item.opened = false; r.data.item.hover = false; }
      // on first load departures (above) fill first, then this panel
      fillRow(r, 'top', boot ? { delay: 1400 + i * 170, cap: CFG.bootCap } : { delay: 60 + i * 90 });
      if (r.hit) { setHit(r); setLabel(r, 'top'); r.el.classList.remove('hover'); }
    });
    markSelected();
    bottom.forEach((r, i) => {
      if (!boot && r.data.item) { r.place.pulse(14, 120 + i * 80); r.code.pulse(30, 120 + i * 80); }
      refreshStatus(r, 'bottom', { delay: boot ? 0 : 200 + i * 80 });
      if (r.hit) setLabel(r, 'bottom');
    });
    setTitle();
  }


  // ---------- photo galleries ----------
  // Opening a gallery flips every board tile blank and swaps the panels for the gallery, inside the
  // same frame and under the same name header. Grid first; a photo opens large with its caption as a
  // row of tiles underneath. Addresses: #places (grid) and #places/3 (third photo).
  const GALLERIES = (window.HNGN_PHOTOS && typeof window.HNGN_PHOTOS === 'object') ? window.HNGN_PHOTOS : {};
  const G = {};
  const photoSrc = (gid, p, thumb) => `photos/${gid}/${thumb ? 'thumbs/' : ''}${p.id}.jpg`;

  function buildGallery() {
    const sec = h('section', 'gallery', { 'aria-labelledby': 'gal-title' });
    const title = h('div', 'ptitle');
    G.h2 = h('h2', null, { id: 'gal-title' }, '');
    G.count = h('span', 'gal-count', { 'aria-hidden': 'true' });
    G.back = h('button', 'back', { type: 'button' }, '← Back');
    G.back.addEventListener('click', galleryBack);
    title.append(svg(ICONS.cam), G.h2, G.count, G.back);
    G.grid = h('div', 'gal-grid', { role: 'list' });
    G.single = h('div', 'gal-single');
    G.img = h('img', 'photo', { alt: '', decoding: 'async' });
    G.img.addEventListener('load', () => G.img.classList.remove('loading'));
    const prev = h('button', 'gal-nav prev', { type: 'button', 'aria-label': 'Previous photo' });
    const next = h('button', 'gal-nav next', { type: 'button', 'aria-label': 'Next photo' });
    prev.append(svg('<path d="M15 5l-7 7 7 7"/>'));
    next.append(svg('<path d="M9 5l7 7-7 7"/>'));
    prev.addEventListener('click', () => step(-1));
    next.addEventListener('click', () => step(1));
    G.stage = h('div', 'stage', null, [G.img]);
    const ctrl = h('div', 'gal-ctrl', null, [prev, next]); // arrows sit under the photo, above the caption
    let x0 = null;
    G.stage.addEventListener('pointerdown', (e) => { x0 = e.clientX; });
    G.stage.addEventListener('pointerup', (e) => {
      if (x0 != null && Math.abs(e.clientX - x0) > 50) step(e.clientX < x0 ? 1 : -1);
      x0 = null;
    });
    const cap = h('div', 'gal-cap', { 'aria-hidden': 'true' });
    F.cap = new Field(SLOTS[state.mode], 'center');
    F.cap.chars = F.cap.fmt(G.capText || '');
    F.cap.mount(cap);
    G.capSr = h('p', 'sr', { 'aria-live': 'polite' });
    G.single.append(G.stage, ctrl, cap, G.capSr);
    sec.append(title, G.grid, G.single);
    root.append(sec);
    if (state.gal) renderGallery(false);
  }

  // ---- grid slots are split-flap tiles made of photo halves ----
  G.order = {}; // gallery -> which photo sits in each slot
  const thumbBg = (gid, idx) => `url("${photoSrc(gid, GALLERIES[gid].items[idx], true)}")`;

  function makeSlot(gid) {
    const a = h('a', 'thumb', { role: 'listitem' });
    // at rest only the whole photo shows; the four half-layers appear just while a flap runs.
    // (Showing two halves at rest left a faint seam on phones: Safari snaps each half to the pixel
    // grid on its own, and the middle of a thumbnail rarely falls on a whole pixel.)
    a.innerHTML = '<span class="whole"><i></i></span><span class="ph t"><i></i></span><span class="ph b"><i></i></span><span class="ph ft"><i></i></span><span class="ph fb"><i></i></span>';
    const [whole, t, b, ft, fb] = Array.from(a.children, (c) => c.firstChild);
    const slot = { el: a, whole, t, b, ft, fb, gid, item: -1 };
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      navTo(`${gid}/${slot.item + 1}`);
    });
    return slot;
  }
  function labelSlot(slot) {
    const p = GALLERIES[slot.gid].items[slot.item];
    slot.el.setAttribute('href', `#${slot.gid}/${slot.item + 1}`);
    slot.el.setAttribute('aria-label', p.caption);
    slot.el.title = p.caption;
  }
  function paintSlot(slot, idx) {
    slot.item = idx;
    slot.whole.style.backgroundImage = slot.t.style.backgroundImage = slot.b.style.backgroundImage = thumbBg(slot.gid, idx);
    labelSlot(slot);
  }
  // one flap: the top half of the current photo falls, revealing the next photo
  function flapSlot(slot, idx, d) {
    const cur = thumbBg(slot.gid, slot.item), next = thumbBg(slot.gid, idx);
    slot.t.style.backgroundImage = next;
    slot.ft.style.backgroundImage = cur;
    slot.fb.style.backgroundImage = next;
    slot.el.classList.add('flipping');
    Sound.tick();
    const a1 = slot.ft.parentNode.animate([{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }],
      { duration: d / 2, easing: 'ease-in', fill: 'forwards' });
    const a2 = slot.fb.parentNode.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0deg)' }],
      { duration: d / 2, delay: d / 2, easing: 'ease-out', fill: 'backwards' });
    return a2.finished.catch(() => {}).then(() => {
      slot.b.style.backgroundImage = next;
      slot.whole.style.backgroundImage = next;
      slot.el.classList.remove('flipping');
      a1.cancel(); a2.cancel();
      slot.item = idx;
      labelSlot(slot);
    });
  }
  // every so often a few slots (never all) trade photos, each flapping through the photos in play
  async function shuffleGrid() {
    const slots = G.slots || [];
    const free = slots.map((s, i) => i).filter((i) => !slots[i].el.matches(':hover, :focus-visible'));
    // about half the gallery each turn (never all of it)
    const half = Math.round(slots.length / 2);
    const k = Math.min(free.length, slots.length - 1, half + Math.floor(Math.random() * 3) - 1);
    if (k < 2) return;
    const chosen = shuffle(free).slice(0, k);
    const pool = chosen.map((i) => slots[i].item);
    await Promise.all(chosen.map(async (si, j) => {
      const slot = slots[si];
      const target = pool[(j + 1) % k]; // a cyclic shift, so every chosen slot ends on a different photo
      // phones do a little less: fewer in-between photos per slot
      const most = state.mode === 'compact' ? 1 : 3;
      const passes = shuffle(pool.filter((x) => x !== slot.item && x !== target)).slice(0, 1 + Math.floor(Math.random() * most));
      await sleep(j * 110);
      for (const idx of [...passes, target]) await flapSlot(slot, idx, 300);
    }));
    G.order[slots[0].gid] = slots.map((s) => s.item);
  }
  async function shuffleLoop() {
    for (;;) {
      await sleep(CFG.photoShuffleMs);
      if (reduced() || !state.gal || state.gal.n != null) continue;
      await shuffleGrid();
    }
  }

  function renderGallery(animate) {
    const { gid, n } = state.gal;
    const g = GALLERIES[gid];
    G.h2.textContent = g.title;
    if (n == null) {
      G.grid.hidden = false; G.single.hidden = true;
      G.count.textContent = '';
      if (G.gridFor !== gid || !G.grid.children.length) {
        G.grid.textContent = '';
        if (!G.order[gid]) G.order[gid] = g.items.map((_, i) => i); // newest first
        G.slots = G.order[gid].map((idx, pos) => {
          const slot = makeSlot(gid);
          slot.el.style.setProperty('--i', pos);
          paintSlot(slot, idx);
          G.grid.append(slot.el);
          return slot;
        });
        G.gridFor = gid;
      }
      // the drop-in plays once, then the class goes, so nothing can replay it (e.g. if the grid is re-shown)
      clearTimeout(G.flipinT);
      G.grid.classList.toggle('flipin', animate && !reduced());
      if (animate) G.flipinT = setTimeout(() => G.grid.classList.remove('flipin'), g.items.length * 35 + 600);
      document.title = `${g.title} · ${TITLE}`;
    } else {
      G.grid.hidden = true; G.single.hidden = false;
      const p = g.items[n];
      G.count.textContent = `${n + 1} / ${g.items.length}`;
      if (G.img.getAttribute('src') !== photoSrc(gid, p)) {
        G.img.classList.add('loading');
        G.img.src = photoSrc(gid, p);
      }
      G.img.alt = p.caption;
      G.capText = tileText(p.caption);
      F.cap.write(G.capText, { stagger: 22, cap: CFG.cap });
      G.capSr.textContent = `${p.caption}. Photo ${n + 1} of ${g.items.length}`;
      // fetch the neighbours so moving through the gallery is instant
      [-1, 1].forEach((d) => { const q = g.items[(n + d + g.items.length) % g.items.length]; new Image().src = photoSrc(gid, q); });
      document.title = `${p.caption} · ${g.title} · ${TITLE}`;
      sizeStage();
    }
  }

  // the photo area fills the board's width; 3:2 on larger screens, square on phones, never taller than the screen allows
  function sizeStage() {
    if (!state.gal || state.gal.n == null || !G.stage) return;
    G.stage.style.height = '0px';
    const gutter = document.documentElement.clientWidth < 640 ? 8 : 24;
    const room = innerHeight - 2 * gutter - root.offsetHeight;
    const w = SLOTS[state.mode] * state.tw;
    const ideal = state.mode === 'compact' ? w : w * 2 / 3;
    G.stage.style.height = Math.floor(Math.max(160, Math.min(ideal, room))) + 'px';
  }

  function step(d) {
    if (!state.gal || state.gal.n == null) return;
    const len = GALLERIES[state.gal.gid].items.length;
    navTo(`${state.gal.gid}/${((state.gal.n + d + len) % len) + 1}`, { replace: true });
  }

  function galleryBack() {
    if (!state.gal) return;
    const parent = state.gal.n == null ? 'photography' : state.gal.gid;
    if (history.state && history.state.hngn && history.state.from === parent) history.back(); // we came from there
    else navTo(parent);
  }

  // all board tiles flip blank, then the panels give way to the gallery
  function openGallery(gid, n) {
    const entering = !state.gal;
    state.gal = { gid, n };
    if (screens.photography) state.screen = 'photography';
    if (!entering) { renderGallery(false); return; }
    G.order[gid] = null; G.gridFor = null; // each visit starts newest first
    const fields = [...top, ...bottom].flatMap((r) => [r.time, r.code, r.place, r.gate, r.status]).concat(F.song.filter(Boolean));
    fields.forEach((f) => f.write('', { stagger: 8, delay: Math.random() * 150, direct: true }));
    const swap = () => {
      root.classList.add('gal');
      renderGallery(true);
      window.scrollTo(0, 0);
    };
    if (reduced() || !state.booted) swap(); else setTimeout(swap, 420);
  }

  function closeGallery(screenId) {
    state.gal = null;
    root.classList.remove('gal');
    G.grid && G.grid.classList.remove('flipin');
    const s = screens[screenId] || screens.home;
    state.screen = s.id;
    setTopHead(s, false);
    top.forEach((r, i) => {
      r.data = s.rows[i] || EMPTY;
      if (r.data.item) { r.data.item.opened = false; r.data.item.hover = false; }
      fillRow(r, 'top', { delay: 80 + i * 90 });
      if (r.hit) { setHit(r); setLabel(r, 'top'); }
    });
    bottom.forEach((r, i) => fillRow(r, 'bottom', { delay: 250 + i * 90 }));
    markSelected();
    if (state.song) playSong(state.song, { delay: 500 });
    setTitle();
  }

  function galFromHref(href) {
    if (!href) return null;
    try {
      const u = new URL(href, location.href);
      const id = u.hash.slice(1);
      return u.origin === location.origin && GALLERIES[id] ? id : null;
    } catch (e) { return null; }
  }

  // ---------- articles ----------
  // An article page (<body data-page="article">) keeps the frame and the name header. In place of the
  // panels it shows the page's <article>: the title and the date as rows of tiles, and the text as it
  // is in the HTML. Tiles come in two sizes there: the board's own, and half as big again for the title.
  const R = { fields: [] };

  // words wrapped into lines of at most `max` tiles
  function tileLines(text, max) {
    const lines = [];
    let line = '';
    text.split(' ').forEach((word) => {
      while (word.length > max) { if (line) { lines.push(line); line = ''; } lines.push(word.slice(0, max)); word = word.slice(max); }
      if (!word) return;
      if (line && line.length + 1 + word.length > max) { lines.push(line); line = word; }
      else line = line ? line + ' ' + word : word;
    });
    if (line) lines.push(line);
    return lines;
  }
  // a block of tile lines for `text`; null if the tiles can't spell it
  function tileBlock(cls, text, max) {
    text = tileText(text);
    if (!text || !fitsDrum(text)) return null;
    const box = h('div', cls, { 'aria-hidden': 'true' });
    tileLines(text, max).forEach((line) => {
      const el = h('div', 'tl');
      const f = new Field(line.length);
      if (state.booted) f.chars = f.fmt(line);
      f.mount(el);
      R.fields.push([f, line]);
      box.append(el);
    });
    return box;
  }

  function buildReader() {
    const big = 1.5; // title tiles are this many board tiles wide (see .doc-title in reader.css)
    const sec = h('section', 'reader');
    const back = () => h('a', 'back', { href: DOC.dataset.back || '/' }, '← Back');
    const bar = h('div', 'ptitle', null, [svg(ICONS[DOC.dataset.icon] || ''), h('span', 'sect', null, DOC.dataset.section || ''), back()]);
    R.fields = [];
    // the title as tiles, in place of its text (which stays for screen readers)
    DOC.querySelectorAll('.doc-title').forEach((el) => el.remove());
    const h1 = DOC.querySelector('h1');
    const box = h1 && tileBlock('doc-title', h1.textContent, Math.floor(SLOTS[state.mode] / big));
    if (h1) h1.classList.toggle('sr', !!box);
    if (box) h1.before(box);
    // chapter numbers are small tiles too; each flips in when it is scrolled to
    const seen = 'IntersectionObserver' in window && !reduced()
      ? new IntersectionObserver((entries) => entries.forEach((en) => {
          if (!en.isIntersecting) return;
          seen.unobserve(en.target);
          const f = en.target.hngnField;
          if (f) f.write(en.target.dataset.n, { stagger: 90, delay: 150 });
        }), { rootMargin: '0px 0px -12% 0px' })
      : null;
    DOC.querySelectorAll('h2 .num').forEach((el) => {
      const n = el.dataset.n || (el.dataset.n = tileText(el.textContent).replace(/\.$/, ''));
      if (!n || !fitsDrum(n)) return;
      const f = new Field(n.length);
      if (!seen) f.chars = f.fmt(n);
      const tiles = h('span', 'num-tiles', { 'aria-hidden': 'true' });
      f.mount(tiles);
      el.textContent = '';
      el.append(tiles, h('span', 'sr', null, n + '.'));
      el.hngnField = f;
      if (seen) seen.observe(el);
    });
    // a note cited more than once: its arrow leads back to whichever citation the reader came from
    if (!DOC.hngnRefs) {
      DOC.hngnRefs = true;
      DOC.addEventListener('click', (e) => {
        const ref = e.target.closest && e.target.closest('a.ref[id]');
        const note = ref && document.getElementById(ref.getAttribute('href').slice(1));
        const up = note && note.querySelector('a.up');
        if (up) up.setAttribute('href', '#' + ref.id);
      });
      // a picture that fails to load (the browsers inside apps drop some) is asked for again, then in its
      // smallest copy, which takes the least memory to open
      const again = (img) => {
        const n = img.hngnTries = (img.hngnTries || 0) + 1;
        if (n > 3) return;
        setTimeout(() => {
          const small = (img.getAttribute('srcset') || '').split(',')[0].trim().split(/\s+/)[0];
          if (n > 1 && small) { img.removeAttribute('srcset'); img.removeAttribute('sizes'); img.src = small; }
          else img.src = img.getAttribute('src');
        }, 600 * n);
      };
      DOC.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') again(e.target); }, true);
      DOC.querySelectorAll('img').forEach((img) => { if (img.complete && !img.naturalWidth && img.currentSrc) again(img); });
    }
    const top = h('button', 'back', { type: 'button' }, '↑ Top');
    top.addEventListener('click', () => window.scrollTo({ top: 0, behavior: reduced() ? 'auto' : 'smooth' }));
    sec.append(bar, DOC, h('div', 'doc-foot', null, [back(), top]));
    root.append(sec);
    root.classList.add('doc');
  }

  // ---------- loops ----------
  // name tiles turn yellow while they hold the short name (HNGN) or the Vietnamese spelling
  function lightCore() {
    F.name.tiles.forEach((t, i) => t.el.classList.toggle('lit', !!state.core && state.core.includes(i)));
  }

  async function nameLoop() {
    const N = F.name;
    const live = [...NAME].map((c, i) => (c === ' ' ? -1 : i)).filter((i) => i >= 0);
    const variants = VARIANTS.length ? VARIANTS : [live];
    const C = CFG.name;
    // the marked letters come in a font file of their own: fetch it before they are first shown
    let nativeReady = false;
    if (NATIVE) {
      const ready = () => { nativeReady = true; };
      const marked = NATIVE.filter((c, i) => c !== NAME[i]).join('');
      if (document.fonts && document.fonts.load) document.fonts.load('500 1em "Geist Mono"', marked).then(ready, ready);
      else ready();
    }
    // a wave of flaps, left to right: every tile turns over once, the marked letters change, and
    // the yellow comes (or goes) with it
    const wave = async (to, lit) => {
      for (let k = 0; k < live.length; k++) {
        const i = live[k];
        state.core = lit ? live.slice(0, k + 1) : live.slice(k + 1);
        lightCore();
        if (N.chars[i] !== to[i]) N.setAt(i, to[i], { direct: true });
        else if (N.tiles[i]) N.tiles[i].pulse();
        await sleep(rand(C.wave));
      }
      if (!lit) state.core = null;
    };
    // the loop: full name → HNGN → full name → Vietnamese spelling → full name → HNGN → …
    for (;;) {
      if (reduced()) { await sleep(2000); continue; }
      const end = Date.now() + rand(C.full);
      while (Date.now() < end && !state.forceHNGN) {
        await sleep(rand(C.blinkGap));
        if (state.forceHNGN || reduced()) break;
        const picks = shuffle(live).slice(0, Math.random() < 0.7 ? 1 : 2);
        picks.forEach((i) => N.setAt(i, ' ', { direct: true }));
        await sleep(rand(C.blink));
        picks.forEach((i) => N.setAt(i, NAME[i], { cap: 5 }));
      }
      state.forceHNGN = false;
      await sleep(500);
      const core = pick(variants);
      const drop = shuffle(live.filter((i) => !core.includes(i)));
      for (const i of drop) { N.setAt(i, ' ', { direct: true }); await sleep(rand(C.decay)); }
      state.short = core.map((i) => NAME[i]).join('');
      state.core = core;
      lightCore();
      setTitle();
      await sleep(rand(C.hold));
      state.core = null;
      lightCore();
      for (const i of shuffle(drop)) { N.setAt(i, NAME[i], { cap: 6 }); await sleep(rand(C.restore)); }
      state.short = null;
      setTitle();
      if (!NATIVE || !nativeReady) { await sleep(800); continue; }
      await sleep(rand(C.pause));
      if (reduced() || state.forceHNGN) continue;
      await wave(NATIVE, true);
      await sleep(rand(C.native));
      await wave([...NAME], false);
      await sleep(400);
    }
  }

  // every row with content re-rolls its nonsense time (where it has one) and gate now and then
  async function rotateLoop(r) {
    for (;;) {
      await sleep(rand(CFG.rotate));
      const d = r.data;
      if (reduced() || state.gal || !d.item || r.time.busy || r.gate.busy) continue;
      const canTime = d.time === '*', canGate = d.gate == null;
      const doTime = canTime && (!canGate || Math.random() < 0.75);
      if (doTime) writeNonsense(r.time, nonsense('time', r.time.str));
      if (canGate && (!doTime || Math.random() < 0.5)) writeNonsense(r.gate, nonsense('gate', r.gate.str), { delay: doTime ? 500 : 0 });
    }
  }

  async function songLoop() {
    if (SONGS.length < 2) return;
    for (;;) {
      await sleep(CFG.songMs);
      if (reduced() || state.gal) continue;
      let next;
      do { next = pick(SONGS); } while (next === state.song);
      playSong(next);
    }
  }

  // ---------- boot ----------
  function boot() {
    const start = DOC ? { screen: 'home' } : parseHash(location.hash);
    state.screen = start.screen || 'photography';
    state.song = SONGS.length ? pick(SONGS) : null;
    state.songShown = false;
    layout();

    F.name.write(NAME, { stagger: 70, delay: 150, cap: CFG.bootCap });
    if (DOC) {
      // the title flips in under the name, then the date
      R.fields.forEach(([f, line], i) => f.write(line, { stagger: 45, delay: 700 + i * 350, cap: CFG.bootCap }));
      // a link to a note (#n12) or a chapter: the text has only now been put in place
      const at = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (at) requestAnimationFrame(() => at.scrollIntoView());
    } else if (start.gid) {
      state.songShown = true; // so the board is complete when the gallery closes
      setTopHead(screens[state.screen] || screens.home, false);
      openGallery(start.gid, start.n);
    } else {
      show(state.screen, { boot: true });
      bottom.forEach((r, i) => fillRow(r, 'bottom', { delay: 600 + i * 170, cap: CFG.bootCap }));
      // the music lines follow the last row of the panel above, at the same pace
      if (state.song) playSong(state.song, { delay: 1400 + top.length * 170, cap: CFG.bootCap, gap: 170 });
    }
    state.booted = true;

    setTimeout(() => {
      nameLoop();
      if (DOC) return;
      top.concat(bottom).forEach((r) => rotateLoop(r));
      songLoop();
      shuffleLoop();
    }, reduced() ? 0 : 3800);

    let raf = 0, lastW = document.documentElement.clientWidth;
    addEventListener('resize', () => {
      const w = document.documentElement.clientWidth;
      // phones fire a resize whenever scrolling shows or hides the browser's toolbar; the board's
      // size only depends on the width there, so a height-only change just refits the photo area
      if (state.mode === 'compact' && w === lastW) { cancelAnimationFrame(raf); raf = requestAnimationFrame(sizeStage); return; }
      lastW = w;
      cancelAnimationFrame(raf); raf = requestAnimationFrame(layout);
    });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    if (DOC) return; // an article's addresses (#n12) are plain anchors, not screens
    addEventListener('popstate', route);
    addEventListener('hashchange', route);
    addEventListener('keydown', (e) => {
      if (state.gal) {
        if (e.key === 'Escape') galleryBack();
        else if (e.key === 'ArrowLeft') step(-1);
        else if (e.key === 'ArrowRight') step(1);
        return;
      }
      if (e.key === 'Escape' && state.screen !== 'home') go('home');
    });
  }

  boot();
})();
