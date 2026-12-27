/* Mosaico — portfólio em canvas infinito.
   Sem dependências. O conteúdo vem de content/profile.json e content/refs.json. */
(function () {
  'use strict';

  var U = 175, G = 40;                         // unidade e espaço do grid (design system: grid-unit, grid-gap)
  var SIZE = { s: [1, 1], w: [2, 1], t: [1, 2], b: [2, 2] };
  var TYPE_SIZE = { book: 't', article: 'b', note: 'w', quote: 'b', link: 's', image: 'b' };
  var SOURCES = {
    Medium: { logo: 'M', color: 'var(--source-medium)', eyebrow: 'MEDIUM' },
    Substack: { logo: 'S', color: 'var(--source-substack)', eyebrow: 'SUBSTACK · ESSAY' },
    Dribbble: { logo: 'Dr', color: 'var(--source-dribbble)', eyebrow: 'DRIBBBLE' },
    Behance: { logo: 'Bē', color: 'var(--source-behance)', eyebrow: 'BEHANCE' },
    LinkedIn: { logo: 'in', color: 'var(--source-linkedin)', eyebrow: 'LINKEDIN' },
    Pinterest: { logo: 'P', color: 'var(--source-pinterest)', eyebrow: 'PINTEREST' }
  };
  var Z_MIN = 0.18, Z_MAX = 1.6, EDGE_COUNT = 7;

  var $ = function (s) { return document.querySelector(s); };
  var viewport = $('#viewport'), world = $('#world');
  var state = { cam: { x: 0, y: 0, z: 1 }, pins: [], refs: [], profile: null, over: 0, archiveOpen: false, filter: 'all', seed: 7, bounds: null };
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- util ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function px(n) { return n * U + (n - 1) * G; }
  function bySaved(a, b) { return String(b.saved || '').localeCompare(String(a.saved || '')); }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2200); }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  // ---------- conteúdo dos cards ----------
  var ICONS = {
    resume: 'M12 3v12M7 10l5 5 5-5M5 20h14',
    contact: 'M4 5h16v14H4zM20 6l-8 7-8-7',
    arrow: 'M7 17 17 7M7 7h10v10'
  };
  function sourceOf(r) { return SOURCES[r.source] || { logo: (r.source || '·').charAt(0), color: 'var(--ink)', eyebrow: String(r.source || '').toUpperCase() }; }
  function signature(r) { return r.type === 'quote' ? esc(r.author || '') + (r.source ? ' — ' + esc(r.source) : '') : '— ' + esc(r.author || 'Renata') + (r.date ? ', ' + esc(r.date) : ''); }

  function refInner(r) {
    if (r.type === 'book') {
      return '<div class="fill book"><div class="frame"><div class="cover" style="width:100px;background-image:url(\'' + esc(r.image || '') + '\')"></div></div>' +
        '<div class="txt"><span class="k">' + esc(r.status || 'Book') + '</span><span class="t clamp2">' + esc(r.title) + '</span><span class="m clamp2">' + esc(r.author) + '</span></div></div>';
    }
    if (r.type === 'article') {
      var s = sourceOf(r);
      return '<div class="fill article"><div class="img" style="background-image:url(\'' + esc(r.image || '') + '\')"></div>' +
        '<div class="txt"><span class="k srcrow"><span class="logo" style="background:' + s.color + '">' + esc(s.logo) + '</span>' + esc(r.eyebrow || s.eyebrow) + '</span>' +
        '<span class="t clamp2">' + esc(r.title) + '</span><span class="m" style="margin-top:auto">' + esc(r.author) + '</span></div></div>';
    }
    if (r.type === 'quote') return '<div class="fill rec"><div class="rec-q"><mark>' + esc(r.title) + '</mark></div><div class="sig">' + signature(r) + '</div></div>';
    if (r.type === 'note') return '<div class="fill rec"><div class="rec-n clamp4">' + esc(r.title) + '</div><div class="sig">' + signature(r) + '</div></div>';
    return '<div class="fill link"><span class="t">' + esc(r.title) + '</span><span class="m">' + esc(r.author || r.url || '') + '</span></div>';
  }

  function portfolioPins(P) {
    var portW = 6 * U + 5 * G, ox = -portW / 2, oy = -portW / 2, S = 215;
    var at = function (c, r) { return { x: Math.round(ox + c * S), y: Math.round(oy + r * S) }; };
    var pins = [];
    var add = function (id, kind, cell, w, h, html, extra) { pins.push(Object.assign({ id: id, kind: kind, group: 'port', w: w, h: h, html: html, rot: 0 }, at(cell[0], cell[1]), extra || {})); };
    add('about', 'about', [0, 0], px(2), px(2), '<div class="fill about"><span class="avatar" aria-hidden="true">' + esc(P.about.initials) + '</span><span style="margin-top:auto"><span class="name">' + esc(P.about.name) + '</span><p>' + esc(P.about.text) + '</p></span></div>');
    add('section', 'section', [2, 0], px(1), px(1), '<div class="fill section"><span class="k">' + esc(P.section.eyebrow) + '</span><span class="title">' + esc(P.section.title) + '</span></div>', { go: 'work' });
    var L = {}; P.links.forEach(function (l) { L[l.id] = l; });
    var linkCard = function (l, badge, inner) { return '<div class="fill link"><span class="icon" style="background:' + badge + '">' + inner + '</span><span class="t" style="' + (l.email ? 'font-size:21px;font-weight:700;letter-spacing:-.4px;word-break:break-all' : '') + '">' + esc(l.title) + '</span><span class="m">' + esc(l.subtitle) + '</span><span class="pillbtn' + (l.email ? ' dark' : '') + '" style="margin-top:auto">' + esc(l.action) + '</span></div>'; };
    if (L.linkedin) add('linkedin', 'link', [3, 0], px(1), px(1), linkCard(L.linkedin, 'var(--source-linkedin)', 'in'), { url: L.linkedin.url });
    if (L.resume) add('resume', 'link', [4, 0], px(2), px(1), linkCard(L.resume, 'var(--accent-resume)', '<svg viewBox="0 0 24 24"><path d="' + ICONS.resume + '"/></svg>'), { url: L.resume.url });
    add('status', 'status', [2, 1], px(1), px(1), '<div class="fill status"><span class="dot" aria-hidden="true"></span><span style="display:flex;flex-direction:column;gap:4px"><span class="title">' + esc(P.status.title) + '</span><span class="sub">' + esc(P.status.subtitle) + '</span></span></div>');
    add('place', 'place', [3, 1], px(1), px(1), '<div class="fill place"><div class="map"></div><div class="water"></div><span class="pinpoint" aria-hidden="true"></span><span class="label">' + esc(P.place.label) + '</span></div>');
    if (L.contact) add('contact', 'link', [4, 1], px(2), px(1), linkCard(L.contact, 'var(--ink)', '<svg viewBox="0 0 24 24"><path d="' + ICONS.contact + '"/></svg>'), { email: L.contact.email });
    // Experience
    var jobs = P.experience.jobs, cv = '<div class="fill cv"><h2>' + esc(P.experience.title) + '<span>' + esc(P.experience.subtitle) + '</span></h2><div class="spine"></div>';
    jobs.forEach(function (j, i) {
      var left = i % 2 === 0, y = 88 + i * 140, cy = y + 65, now = /now/i.test(j.duration);
      cv += '<div class="branch" style="left:' + (left ? 328 : 436) + 'px;top:' + cy + 'px"></div>' +
        '<div class="num" style="left:384px;top:' + cy + 'px">' + (i + 1) + '</div>' +
        '<div class="job' + (now ? ' now' : '') + '" style="left:' + (left ? 28 : 492) + 'px;top:' + y + 'px"><div class="top"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="role">' + esc(j.role) + '</span><span class="m">' + esc(j.company) + '</span></span>' +
        '<span class="dur" style="background:' + (now ? '#FFFFFF' : left ? 'linear-gradient(90deg,#F8DCD3,#EEF6C9)' : 'linear-gradient(90deg,#D5EBF6,#E9DDF7)') + '">' + esc(j.duration) + '</span></div>' +
        '<ul>' + j.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></div>';
    });
    add('cv', 'cv', [0, 2], 820, 820, cv + '</div>');
    P.cases.forEach(function (c, i) {
      add('case' + i, 'case', [4, 2 + i * 2], px(2), px(2), '<div class="fill case" style="background:' + esc(c.color) + '"><div class="phone" aria-hidden="true"><i style="height:10px;width:60px"></i><i style="height:90px;border-radius:14px;background:' + esc(c.accent) + '"></i><i style="height:8px;width:110px;background:#D6D3D1"></i><i style="height:8px;width:80px;background:#D6D3D1"></i></div>' +
        '<div class="caption"><span style="display:flex;flex-direction:column;gap:2px"><span class="k">Case · ' + esc(c.year) + '</span><span class="t">' + esc(c.title) + '</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICONS.arrow + '"/></svg></div></div>', { url: c.url, work: true });
    });
    return { pins: pins, box: { x: ox, y: oy, w: portW, h: portW } };
  }

  // Referências soltas em volta do portfólio, em sentido horário, da mais nova para a mais antiga.
  function scatter(list, box, seed) {
    var rnd = rng(seed), placed = [], out = [], M = 46, PM = 110;
    var cx = box.x + box.w / 2, cy = box.y + box.h / 2;
    var hit = function (r) {
      if (r.x < box.x + box.w + PM && r.x + r.w > box.x - PM && r.y < box.y + box.h + PM && r.y + r.h > box.y - PM) return true;
      for (var i = 0; i < placed.length; i++) { var o = placed[i]; if (r.x < o.x + o.w + M && r.x + r.w + M > o.x && r.y < o.y + o.h + M && r.y + r.h + M > o.y) return true; }
      return false;
    };
    var cur = -Math.PI * 0.78;
    list.forEach(function (r) {
      var sz = SIZE[TYPE_SIZE[r.type] || 's'], w = px(sz[0]), h = px(sz[1]), best = null, R = 0;
      for (var tries = 0; tries < 40 && !best; tries++) {
        var ang = cur + (tries % 2 ? 1 : -1) * Math.floor(tries / 2) * 0.004;
        for (var ring = 0; ring < 80 && !best; ring++) {
          R = box.w / 2 + 150 + ring * 30;
          var c = { x: cx + Math.cos(ang) * R * 1.12 - w / 2 + (rnd() - 0.5) * 60, y: cy + Math.sin(ang) * R * 0.95 - h / 2 + (rnd() - 0.5) * 60, w: w, h: h };
          if (!hit(c)) best = c;
        }
      }
      if (!best) best = { x: cx, y: box.y + box.h + 400 + placed.length * 420, w: w, h: h };
      cur += (Math.max(w, h) * 0.55 + 40) / Math.max(R, 600);
      placed.push(best);
      out.push({ id: 'r' + out.length, kind: r.type, group: 'ref', ref: r, w: w, h: h, x: Math.round(best.x), y: Math.round(best.y), rot: Math.round((rnd() - 0.5) * 70) / 10, url: r.url });
    });
    return out;
  }

  // ---------- render ----------
  function build(seed, order) {
    var P = portfolioPins(state.profile);
    var board = order || state.refs.filter(function (r) { return r.onBoard; }).sort(bySaved);
    state.pins = P.pins.concat(scatter(board, P.box, seed));
    var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    state.pins.forEach(function (p) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x + p.w); maxY = Math.max(maxY, p.y + p.h); });
    state.bounds = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    render();
  }

  function render() {
    var existing = {};
    Array.prototype.forEach.call(world.children, function (c) { existing[c.dataset.id] = c; });
    state.pins.forEach(function (p) {
      var node = existing[p.id];
      var key = p.group === 'ref' ? (p.ref.url || p.ref.title) : p.id;
      if (!node || node.dataset.key !== key) {
        if (node) node.remove();
        var tag = p.url ? 'a' : (p.email || p.go || p.group === 'ref') ? 'button' : 'div';
        node = el(tag, 'pin');
        node.dataset.id = p.id; node.dataset.key = key;
        if (tag === 'a') { node.href = p.url; node.target = '_blank'; node.rel = 'noopener'; }
        if (tag === 'button') node.type = 'button';
        var label = p.group === 'ref' ? (p.ref.title + (p.ref.author ? ', ' + p.ref.author : '')) : '';
        if (label) node.setAttribute('aria-label', label);
        node.innerHTML = '<div class="face">' + (p.group === 'ref' ? refInner(p.ref) : p.html) + '</div>';
        node.addEventListener('click', function (e) { onCardClick(p, e); });
        world.appendChild(node);
      }
      delete existing[p.id];
      node.style.left = p.x + 'px'; node.style.top = p.y + 'px';
      node.style.width = p.w + 'px'; node.style.height = p.h + 'px';
      node.style.transform = p.rot ? 'rotate(' + p.rot + 'deg)' : '';
      node.classList.toggle('dim', state.filter === 'work' && !(p.group === 'port'));
    });
    Object.keys(existing).forEach(function (k) { existing[k].remove(); });
  }

  function onCardClick(p, e) {
    if (state.justDragged) { e.preventDefault(); return; }
    if (p.email) { e.preventDefault(); copy(p.email); return; }
    if (p.go) { go(p.go); return; }
    if (p.group === 'ref' && !p.url) { focusOn(p); }
  }
  function copy(text) {
    var done = function () { toast('Email copied'); };
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(done, function () { location.href = 'mailto:' + text; });
    else location.href = 'mailto:' + text;
  }

  // ---------- câmera ----------
  function applyCam() {
    var c = state.cam;
    world.style.transform = 'translate(' + c.x + 'px,' + c.y + 'px) scale(' + c.z + ')';
    $('#zoom-label').textContent = Math.round(c.z * 100) + '%';
    updateEdge();
  }
  function zoomAt(z, sx, sy) {
    var c = state.cam, nz = Math.max(Z_MIN, Math.min(Z_MAX, z));
    c.x = sx - (sx - c.x) * (nz / c.z); c.y = sy - (sy - c.y) * (nz / c.z); c.z = nz;
    applyCam();
  }
  var anim = null;
  function animateTo(t) {
    cancelAnimationFrame(anim);
    var c = state.cam, from = { x: c.x, y: c.y, z: c.z }, start = performance.now(), dur = reduceMotion ? 0 : 520;
    var step = function (now) {
      var k = dur ? Math.min(1, (now - start) / dur) : 1, e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      c.x = from.x + (t.x - from.x) * e; c.y = from.y + (t.y - from.y) * e; c.z = from.z + (t.z - from.z) * e;
      applyCam(); if (k < 1) anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  }
  function frame(b, pad, maxZ) {
    var W = innerWidth, H = innerHeight, left = innerWidth > 700 ? 300 : 20;
    var z = Math.max(Z_MIN, Math.min(maxZ || 1, Math.min((W - left - pad) / b.w, (H - pad * 2) / b.h)));
    return { z: z, x: left + (W - left) / 2 - (b.x + b.w / 2) * z, y: H / 2 - (b.y + b.h / 2) * z };
  }
  function focusOn(p) { animateTo(frame({ x: p.x, y: p.y, w: p.w, h: p.h }, 120, 1.1)); }
  function fitAll() { state.over = 0; animateTo(frame(state.bounds, 40, 1)); }
  function find(id) { return state.pins.filter(function (p) { return p.id === id; })[0]; }
  function boundsOf(list) { var a = 1e9, b = 1e9, c = -1e9, d = -1e9; list.forEach(function (p) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x + p.w); d = Math.max(d, p.y + p.h); }); return { x: a, y: b, w: c - a, h: d - b }; }
  function go(where) {
    if (where === 'work') return animateTo(frame(boundsOf(state.pins.filter(function (p) { return p.work || p.id === 'section'; })), 60, 1));
    if (where === 'about') return focusOn(find('about'));
    if (where === 'contact') return focusOn(find('contact'));
    if (where === 'collection') { var refs = state.pins.filter(function (p) { return p.group === 'ref'; }); if (refs.length) animateTo(frame(boundsOf(refs), 60, 1)); }
  }

  // ---------- Borda do mapa → Archive ----------
  function atMin() { return state.cam.z <= Z_MIN + 0.001; }
  function setOver(v) {
    state.over = Math.max(0, Math.min(1, v));
    if (state.over >= 1 && !state.archiveOpen) openArchive();
    updateEdge();
  }
  function updateEdge() {
    var on = !state.archiveOpen && atMin();
    document.body.classList.toggle('edge-on', on);
    $('#edge').setAttribute('aria-hidden', on ? 'false' : 'true');
    if (!on) { if (!atMin()) state.over = 0; return; }
    var o = 1 - Math.pow(1 - state.over, 3);
    $('.edge-hint').style.opacity = Math.max(0, 1 - state.over * 2.4).toFixed(2);
    Array.prototype.forEach.call($('#edge-cards').children, function (n) {
      var dx = +n.dataset.dx, dy = +n.dataset.dy, r = +n.dataset.r, d = 40 + 400 * o;
      n.style.opacity = (1 - Math.max(0, (state.over - 0.55) / 0.45)).toFixed(3);
      n.style.transform = 'translate(' + (-dx * d).toFixed(1) + 'px,' + (-dy * d).toFixed(1) + 'px) rotate(' + (r * (1 - o)).toFixed(2) + 'deg) scale(' + (1 + 0.2 * o).toFixed(3) + ')';
    });
  }
  var SPOTS = [[-50, 170, -8], [560, -130, 5], [1240, 500, -6], [1010, -110, 7], [-40, 640, 6], [720, 820, -4], [300, 860, 5]];
  function buildEdge() {
    var box = $('#edge-cards'); box.innerHTML = '';
    var W = innerWidth, H = innerHeight, sx = W / 1440, sy = H / 1000;
    state.refs.slice().sort(bySaved).slice(0, EDGE_COUNT).forEach(function (r, i) {
      var s = SPOTS[i], x = s[0] * sx, y = s[1] * sy, cx = x + 120 - W / 2, cy = y + 160 - H / 2, n = Math.hypot(cx, cy) || 1;
      var card = el('div', 'edge-card', tileHTML(r, true));
      card.style.left = x + 'px'; card.style.top = y + 'px';
      card.dataset.dx = cx / n; card.dataset.dy = cy / n; card.dataset.r = s[2];
      box.appendChild(card);
    });
    updateEdge();
  }

  function tileHTML(r, plain) {
    if (r.type === 'book') return '<div class="tile bk"><div class="cover" style="background-image:url(\'' + esc(r.image || '') + '\')"></div>' + (plain ? '' : '<span class="hov">' + esc(r.title) + '</span>') + '</div>';
    if (r.type === 'article') { var s = sourceOf(r); return '<div class="tile art"><div class="img" style="background-image:url(\'' + esc(r.image || '') + '\')"></div><div class="txt"><span class="kk">' + esc(r.eyebrow || s.eyebrow) + '</span><span class="tt">' + esc(r.title) + '</span><span class="m">' + esc(r.author) + '</span></div></div>'; }
    if (r.type === 'quote') return '<div class="tile rc"><div class="q"><mark>' + esc(r.title) + '</mark></div><div class="sig">' + signature(r) + '</div></div>';
    if (r.type === 'note') return '<div class="tile rc"><div class="n">' + esc(r.title) + '</div><div class="sig">' + signature(r) + '</div></div>';
    return '<div class="tile rc"><div class="n">' + esc(r.title) + '</div></div>';
  }
  function openArchive() {
    state.archiveOpen = true;
    var grid = $('#archive-grid'); grid.innerHTML = '';
    var all = state.refs.slice().sort(bySaved);
    all.forEach(function (r) {
      var wrap = r.url ? el('a') : el('div'); if (r.url) { wrap.href = r.url; wrap.target = '_blank'; wrap.rel = 'noopener'; }
      wrap.style.display = 'block'; wrap.style.color = 'inherit'; wrap.style.textDecoration = 'none';
      wrap.innerHTML = tileHTML(r); grid.appendChild(wrap);
    });
    var P = state.profile.archive, onBoard = state.refs.filter(function (r) { return r.onBoard; }).length;
    $('#archive-info').innerHTML = [['Info', ''], [P.title, ''], ['Started', P.started], ['Modified', 'today'], ['Length', all.length], ['On the board', onBoard]]
      .map(function (row) { return '<div><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>'; }).join('');
    var a = $('#archive'); a.hidden = false; requestAnimationFrame(function () { a.classList.add('open'); });
    document.body.classList.remove('edge-on');
    $('#archive-back').focus();
  }
  function closeArchive() {
    var a = $('#archive'); a.classList.remove('open');
    setTimeout(function () { a.hidden = true; }, reduceMotion ? 0 : 450);
    state.archiveOpen = false; state.over = 0;
    fitAll();
  }

  // ---------- entrada ----------
  var drag = null, pointers = {}, pinch = null;
  viewport.addEventListener('pointerdown', function (e) {
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: state.cam.z }; drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, cx: state.cam.x, cy: state.cam.y, moved: false };
    state.justDragged = false;
  });
  window.addEventListener('pointermove', function (e) {
    if (pointers[e.pointerId]) pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (pinch && ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y);
      var target = pinch.z * d / pinch.d;
      if (atMin() && target < Z_MIN) setOver(state.over + (Z_MIN - target) * 0.08); else zoomAt(target, (a.x + b.x) / 2, (a.y + b.y) / 2);
      return;
    }
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; viewport.classList.add('dragging'); if (state.filter === 'work') setFilter('all'); }
    if (drag.moved) { state.cam.x = drag.cx + dx; state.cam.y = drag.cy + dy; applyCam(); }
  });
  var endPointer = function (e) {
    delete pointers[e.pointerId];
    if (Object.keys(pointers).length < 2) pinch = null;
    if (drag && drag.moved) { state.justDragged = true; setTimeout(function () { state.justDragged = false; }, 0); }
    drag = null; viewport.classList.remove('dragging');
  };
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (e.ctrlKey || e.metaKey) {
      var f = Math.exp(-e.deltaY * 0.01);
      if (atMin() && f < 1) { setOver(state.over + (1 - f) * 0.9); return; }
      if (state.over > 0 && f > 1) { setOver(state.over - (f - 1) * 0.9); if (state.over > 0) return; }
      zoomAt(state.cam.z * f, e.clientX, e.clientY);
    } else {
      if (state.filter === 'work') setFilter('all');
      state.cam.x -= e.deltaX; state.cam.y -= e.deltaY; applyCam();
    }
  }, { passive: false });

  // segurar o "−" continua afastando até a Borda do mapa e o Archive
  var hold = null;
  function stopHold() { clearInterval(hold); hold = null; }
  $('#zoom-out').addEventListener('pointerdown', function (e) {
    e.preventDefault(); this.setPointerCapture(e.pointerId);
    var cx = innerWidth / 2, cy = innerHeight / 2;
    var tick = function () { if (atMin()) setOver(state.over + 0.012); else zoomAt(state.cam.z * 0.97, cx, cy); };
    tick(); hold = setInterval(tick, 16);
  });
  $('#zoom-out').addEventListener('pointerup', stopHold);
  $('#zoom-out').addEventListener('pointercancel', stopHold);
  $('#zoom-out').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (atMin()) setOver(state.over + 0.25); else zoomAt(state.cam.z / 1.25, innerWidth / 2, innerHeight / 2); } });
  $('#zoom-in').addEventListener('click', function () { if (state.over > 0) return setOver(0); zoomAt(state.cam.z * 1.25, innerWidth / 2, innerHeight / 2); });
  $('#btn-fit').addEventListener('click', fitAll);
  $('#btn-center').addEventListener('click', function () { focusOn({ x: -625, y: -625, w: 1250, h: 1250 }); });
  $('#archive-back').addEventListener('click', closeArchive);
  $('#btn-archive').addEventListener('click', openArchive);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && state.archiveOpen) closeArchive(); });

  function setFilter(f) {
    state.filter = f;
    Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (b) { var on = b.dataset.filter === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    render();
  }
  Array.prototype.forEach.call(document.querySelectorAll('.seg button'), function (b) { b.addEventListener('click', function () { setFilter(b.dataset.filter); if (b.dataset.filter === 'work') go('work'); }); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-go]'), function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
  $('#btn-shuffle').addEventListener('click', function () {
    var list = state.refs.filter(function (r) { return r.onBoard; });
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    build(1 + Math.floor(Math.random() * 1e6), list); fitAll();
  });
  $('#btn-surprise').addEventListener('click', function () {
    var refs = state.pins.filter(function (p) { return p.group === 'ref'; });
    if (refs.length) focusOn(refs[Math.floor(Math.random() * refs.length)]);
  });
  function setTheme(t) { document.documentElement.setAttribute('data-theme', t); $('#btn-dark').setAttribute('aria-pressed', t === 'dark'); store('mosaico-theme', t); }
  $('#btn-dark').addEventListener('click', function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });
  window.addEventListener('resize', function () { buildEdge(); });

  // ---------- início ----------
  Promise.all([fetch('content/profile.json').then(function (r) { return r.json(); }), fetch('content/refs.json').then(function (r) { return r.json(); })])
    .then(function (res) {
      state.profile = res[0]; state.refs = res[1];
      $('#p-name').textContent = state.profile.name; $('#p-headline').textContent = state.profile.headline;
      var t = store('mosaico-theme'); if (t) setTheme(t);
      build(state.seed);
      var c = frame({ x: -625, y: -625, w: 1250, h: 1250 }, 60, 0.8); state.cam = c; applyCam();
      buildEdge();
    })
    .catch(function (err) {
      document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;left:24px;bottom:24px;font:14px sans-serif">Could not load the content (' + esc(err.message) + '). Open the site through a web server, not as a file.</p>');
    });
})();
