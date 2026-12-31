/* Mosaico — portfólio em canvas infinito.
   Sem dependências. O conteúdo vem de content/profile.json e content/refs.json.
   Áreas: Board (portfólio + referências), Borda do mapa (zoom out no limite) e Archive (coleção completa). */
(function () {
  'use strict';

  // ---------- constantes (design system Mosaico) ----------
  var U = 175, G = 40;                                   // grid-unit, grid-gap
  var SIZE = { s: [1, 1], w: [2, 1], t: [1, 2], b: [2, 2] };
  var TYPE_SIZE = { book: 't', article: 'b', note: 'w', quote: 'b', link: 's' };
  var NATIVE = { Substack: 1, Medium: 1 }, SIZE_CYCLE = ['s', 'w', 't', 'b'];   // fontes com card próprio, em 4 tamanhos
  var SOURCES = {
    Medium: { logo: 'M', color: 'var(--source-medium)', eyebrow: 'MEDIUM' },
    Substack: { logo: 'S', color: 'var(--source-substack)', eyebrow: 'SUBSTACK · ESSAY' },
    Dribbble: { logo: 'Dr', color: 'var(--source-dribbble)', eyebrow: 'DRIBBBLE · SHOT' },
    Behance: { logo: 'Bē', color: 'var(--source-behance)', eyebrow: 'BEHANCE · PROJECT' },
    LinkedIn: { logo: 'in', color: 'var(--source-linkedin)', eyebrow: 'LINKEDIN · POST' },
    Pinterest: { logo: 'P', color: 'var(--source-pinterest)', eyebrow: 'PINTEREST · PIN' }
  };
  var Z_MIN = 0.10, Z_MAX = 1.6, EDGE_COUNT = 7, PORT = { x: -625, y: -625, w: 1250, h: 1250 };

  var $ = function (s) { return document.querySelector(s); };
  function on(sel, ev, fn) { var n = document.querySelector(sel); if (n) n.addEventListener(ev, fn); }
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var viewport = $('#viewport'), world = $('#world');
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var state = {
    cam: { x: 0, y: 0, z: 1 }, pins: [], refs: [], extra: [], profile: null, bounds: PORT,
    over: 0, open: false, rainbow: false, filter: 'all', archFilter: 'all', likes: {}, colors: {},
    track: 0, playing: false, vol: 20, muted: false, playerOpen: false, n: 0, sheetCase: null
  };

  // ---------- utilidades ----------
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  function px(n) { return n * U + (n - 1) * G; }
  function bySaved(a, b) { return String(b.saved || '').localeCompare(String(a.saved || '')); }
  function rng(seed) { var s = seed >>> 0; return function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function sm(a, b, x) { var k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); }
  function easeOut(x) { return 1 - Math.pow(1 - x, 3); }
  function easeInOut(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }
  function toast(msg) { var t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(function () { t.hidden = true; }, 2400); }
  function keyOf(r) { return r.url || r.title; }
  function flash(btn, cls) { btn.classList.remove(cls); void btn.offsetWidth; btn.classList.add(cls); setTimeout(function () { btn.classList.remove(cls); }, 650); }

  // ---------- cards ----------
  var ICON = { resume: 'M12 3v12M7 10l5 5 5-5M5 20h14', mail: 'M4 5h16v14H4zM20 6l-8 7-8-7', arrow: 'M7 17 17 7M7 7h10v10', heart: 'M12 21s-7.5-4.6-9.5-9.3C1 8 3.4 4.5 7 4.5c2 0 3.6 1.1 5 2.8 1.4-1.7 3-2.8 5-2.8 3.6 0 6 3.5 4.5 7.2C19.5 16.4 12 21 12 21Z', close: 'M6 6l12 12M18 6 6 18' };
  function sourceOf(r) { return SOURCES[r.source] || { logo: String(r.source || '·').charAt(0), color: 'var(--ink)', eyebrow: String(r.source || '').toUpperCase() }; }
  // Fontes com card próprio alternam os 4 tamanhos por ordem de salvas (1ª quadrada, 2ª larga, 3ª alta, 4ª grande, 5ª volta ao quadrado)
  function setSizes(refs) {
    var n = {};
    refs.slice().sort(bySaved).reverse().forEach(function (r) {
      if (r.type !== 'article' || !NATIVE[r.source]) return;
      n[r.source] = (n[r.source] || 0) + 1; r._size = SIZE_CYCLE[(n[r.source] - 1) % 4];
    });
    return refs;
  }
  function sizeOf(r) { return SIZE[r._size || TYPE_SIZE[r.type] || 's']; }
  function signature(r) { return r.type === 'quote' ? esc(r.author || '') + (r.source ? ' — ' + esc(r.source) : '') : '— ' + esc(r.author || 'Renata') + (r.date ? ', ' + esc(r.date) : ''); }
  function likeCount(k) { return (hash(k) % 37) + 3 + (state.likes[k] ? 1 : 0); }
  function likeBtn(k) { var on = !!state.likes[k]; return '<span class="like' + (on ? ' on' : '') + '" role="button" tabindex="0" data-like="' + esc(k) + '" aria-pressed="' + on + '" aria-label="' + (on ? 'Remove like' : 'Like') + '"><svg viewBox="0 0 24 24" aria-hidden="true" fill="' + (on ? 'currentColor' : 'none') + '"><path d="' + ICON.heart + '"/></svg><span>' + likeCount(k) + '</span></span>'; }

  function bg(r) { return ' style="background-image:url(\'' + esc(r.image || '') + '\')"'; }
  // Substack: cara de newsletter (publicação no topo, título em serifa, Read)
  function substackInner(r, z) {
    var head = '<div class="ns-head"><span class="logo" style="background:var(--source-substack)">S</span><span class="ns-pub">' + esc(r.pub || 'Substack') + '</span>' + (z === 'w' || z === 'b' ? '<span class="ns-read">Read</span>' : '') + '</div>';
    var title = '<div class="ns-title">' + esc(r.title) + '</div>', by = '<div class="ns-by">' + esc(r.author) + (z === 'w' || z === 'b' ? ' · Essay' : '') + '</div>';
    var desc = r.description ? '<div class="ns-desc">' + esc(r.description) + '</div>' : '', img = r.image ? '<div class="ns-img"' + bg(r) + '></div>' : '';
    if (z === 'w') return '<div class="fill nsub w"><div class="ns-col">' + head + title + by + '</div>' + img + '</div>';
    if (z === 's') return '<div class="fill nsub s">' + head + title + by + '</div>';
    return '<div class="fill nsub ' + z + '">' + head + img + title + desc + by + '</div>';
  }
  // Medium: editorial (autor, título em serifa, miniatura, tempo de leitura)
  function mediumInner(r, z) {
    var time = (String(r.eyebrow || '').match(/\d+ min read/i) || ['Medium'])[0].toLowerCase().replace('medium', 'Medium');
    var by = '<div class="nm-by"><span class="nm-av" aria-hidden="true">' + esc(String(r.author || 'M').charAt(0)) + '</span><span class="nm-who">' + esc(r.author) + (r.pub && r.pub !== 'Medium' && (z === 'w' || z === 'b') ? ' <em>in ' + esc(r.pub) + '</em>' : '') + '</span></div>';
    var title = '<div class="nm-title">' + esc(r.title) + '</div>', img = r.image ? '<div class="nm-img"' + bg(r) + '></div>' : '';
    var desc = r.description ? '<div class="nm-desc">' + esc(r.description) + '</div>' : '';
    var foot = '<div class="nm-foot"><span class="logo">M</span>' + esc(time) + '</div>';
    if (z === 'w') return '<div class="fill nmed w">' + by + '<div class="nm-mid">' + title + img + '</div>' + foot + '</div>';
    if (z === 's') return '<div class="fill nmed s">' + by + title + foot + '</div>';
    return '<div class="fill nmed ' + z + '">' + by + title + (z === 't' ? img + desc : desc + img) + foot + '</div>';
  }

  function refInner(r) {
    if (r.type === 'article' && r._size) return r.source === 'Medium' ? mediumInner(r, r._size) : substackInner(r, r._size);
    if (r.type === 'book') return '<div class="fill book"><div class="frame"><div class="cover" style="width:100px;background-image:url(\'' + esc(r.image || '') + '\')"></div></div><div class="txt"><span class="k">' + esc(r.status || 'Book') + '</span><span class="t clamp2">' + esc(r.title) + '</span><span class="m clamp2">' + esc(r.author) + '</span></div></div>';
    if (r.type === 'article') { var s = sourceOf(r); return '<div class="fill article"><div class="img" style="background-image:url(\'' + esc(r.image || '') + '\')"></div><div class="txt"><span class="k srcrow"><span class="logo" style="background:' + s.color + '">' + esc(s.logo) + '</span>' + esc(r.eyebrow || s.eyebrow) + '</span><span class="t clamp2">' + esc(r.title) + '</span><span class="m" style="margin-top:auto">' + esc(r.author) + '</span></div></div>'; }
    if (r.type === 'quote') return '<div class="fill rec"><div class="rec-q"><mark>' + esc(r.title) + '</mark></div><div class="sig">' + signature(r) + '</div></div>';
    if (r.type === 'note') return '<div class="fill rec"><div class="rec-n clamp4">' + esc(r.title) + '</div><div class="sig">' + signature(r) + '</div></div>';
    return '<div class="fill link" style="padding:20px;gap:8px"><span class="icon" style="background:var(--ink)"><svg viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 6 0l3-3a4 4 0 0 0-6-6l-1 1M14 10a4 4 0 0 0-6 0l-3 3a4 4 0 0 0 6 6l1-1"/></svg></span><span class="t clamp2">' + esc(r.title) + '</span><span class="m clamp2">' + esc(r.author || r.url || '') + '</span></div>';
  }

  function portfolioPins(P) {
    var S = 215, at = function (c, r) { return { x: PORT.x + c * S, y: PORT.y + r * S }; }, pins = [];
    var add = function (id, kind, cell, w, h, html, extra) { pins.push(Object.assign({ id: id, kind: kind, group: 'port', w: w, h: h, html: html, rot: 0 }, at(cell[0], cell[1]), extra || {})); };
    add('about', 'about', [0, 0], px(2), px(2), '<div class="fill about"><span class="avatar" aria-hidden="true">' + esc(P.about.initials) + '</span><span style="margin-top:auto"><span class="name">' + esc(P.about.name) + '</span><p>' + esc(P.about.text) + '</p></span></div>', { view: true, label: 'About ' + P.about.name + ': open details' });
    add('section', 'section', [2, 0], px(1), px(1), '<div class="fill section"><span class="k">' + esc(P.section.eyebrow) + '</span><p>' + esc(P.section.text) + '</p></div>', { view: true, label: P.section.eyebrow + ': ' + P.section.text });
    var L = {}; P.links.forEach(function (l) { L[l.id] = l; });
    var link = function (l, badge, inner) { return '<div class="fill link"><span class="icon" style="background:' + badge + '">' + inner + '</span><span class="t" style="' + (l.email ? 'font-size:21px;font-weight:700;letter-spacing:-.4px;word-break:break-all' : '') + '">' + esc(l.title) + '</span><span class="m">' + esc(l.subtitle) + '</span><span class="pillbtn' + (l.email ? ' dark' : '') + '" style="margin-top:auto">' + esc(l.action) + '</span></div>'; };
    if (L.linkedin) add('linkedin', 'link', [3, 0], px(1), px(1), link(L.linkedin, 'var(--source-linkedin)', 'in'), { url: L.linkedin.url, label: 'LinkedIn', opens: 'Opening LinkedIn' });
    if (L.resume) add('resume', 'link', [4, 0], px(2), px(1), link(L.resume, 'var(--accent-resume)', '<svg viewBox="0 0 24 24"><path d="' + ICON.resume + '"/></svg>'), { url: L.resume.url, label: 'Resume, PDF', opens: 'Opening the resume (PDF)' });
    // card da empresa atual, no estilo do site da Teachable: preto, verde-limão, título em serifa e faixa correndo
    var stTitle = esc(P.status.title).replace(/(\S+)$/, '<em>$1</em>'), stRun = '<span>' + esc(P.status.subtitle) + '<i>✦</i></span>';
    add('status', 'status', [2, 1], px(1), px(1), '<div class="fill status"><span class="dot" aria-hidden="true"></span><span class="title">' + stTitle + '</span><span class="strip"><span class="run">' + stRun + stRun + stRun + stRun + '</span></span></div>', { url: P.status.url, label: P.status.title + ', ' + P.status.subtitle, opens: 'Opening Teachable' });
    add('place', 'place', [3, 1], px(1), px(1), '<div class="fill place"><div class="map"></div><div class="water"></div><span class="pinpoint" aria-hidden="true"></span><span class="label">' + esc(P.place.label) + '</span></div>', { url: P.place.url, label: P.place.label + ', open in Maps', opens: 'Opening São Paulo in Maps' });
    if (L.contact) add('contact', 'link', [4, 1], px(2), px(1), link(L.contact, 'var(--ink)', '<svg viewBox="0 0 24 24"><path d="' + ICON.mail + '"/></svg>'), { email: L.contact.email, label: 'Copy email ' + L.contact.email });
    var jobs = P.experience.jobs, cv = '<div class="fill cv"><h2>' + esc(P.experience.title) + '<span>' + esc(P.experience.subtitle) + '</span></h2><div class="spine"></div>';
    jobs.forEach(function (j, i) {
      var left = i % 2 === 0, y = 88 + i * 140, cy = y + 65, now = /now/i.test(j.duration);
      cv += '<div class="branch" style="left:' + (left ? 328 : 436) + 'px;top:' + cy + 'px"></div><div class="num" style="left:384px;top:' + cy + 'px">' + (i + 1) + '</div>' +
        '<div class="job' + (now ? ' now' : '') + '" style="left:' + (left ? 28 : 492) + 'px;top:' + y + 'px"><div class="top"><span style="display:flex;flex-direction:column;gap:2px;min-width:0"><span class="role">' + esc(j.role) + '</span><span class="m">' + esc(j.company) + '</span></span>' +
        '<span class="dur" style="background:' + (now ? '#FFFFFF' : left ? 'linear-gradient(90deg,#F8DCD3,#EEF6C9)' : 'linear-gradient(90deg,#D5EBF6,#E9DDF7)') + '">' + esc(j.duration) + '</span></div><ul>' + j.highlights.map(function (h) { return '<li>' + esc(h) + '</li>'; }).join('') + '</ul></div>';
    });
    add('cv', 'cv', [0, 2], 820, 820, cv + '</div>', { view: true, label: 'Experience: open details' });
    P.cases.forEach(function (c, i) {
      add('case' + i, 'case', [4, 2 + i * 2], px(2), px(2), '<div class="fill case" style="background:' + esc(c.color) + '"><div class="phone" aria-hidden="true"><i style="height:10px;width:60px"></i><i style="height:90px;border-radius:14px;background:' + esc(c.accent) + '"></i><i style="height:8px;width:110px;background:#D6D3D1"></i><i style="height:8px;width:80px;background:#D6D3D1"></i></div>' +
        '<div class="caption"><span style="display:flex;flex-direction:column;gap:2px"><span class="k">Case · ' + esc(c.year) + '</span><span class="t">' + esc(c.title) + '</span></span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON.arrow + '"/></svg></div></div>', { caseIndex: i, work: true, label: 'Case: ' + c.title });
    });
    return pins;
  }

  // Referências em volta do portfólio, em sentido horário, da mais nova para a mais antiga.
  function scatter(list, seed) {
    var rnd = rng(seed), placed = [], out = [], M = 46, PM = 110, box = PORT, cx = 0, cy = 0, cur = -Math.PI * 0.78;
    var hit = function (r) {
      if (r.x < box.x + box.w + PM && r.x + r.w > box.x - PM && r.y < box.y + box.h + PM && r.y + r.h > box.y - PM) return true;
      for (var i = 0; i < placed.length; i++) { var o = placed[i]; if (r.x < o.x + o.w + M && r.x + r.w + M > o.x && r.y < o.y + o.h + M && r.y + r.h + M > o.y) return true; }
      return false;
    };
    list.forEach(function (r) {
      var sz = sizeOf(r), w = px(sz[0]), h = px(sz[1]), best = null, R = 0;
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
      out.push({ id: 'r:' + keyOf(r), kind: r.type, group: 'ref', ref: r, w: w, h: h, x: Math.round(best.x), y: Math.round(best.y), rot: Math.round((rnd() - 0.5) * 70) / 10, url: r.url });
    });
    return out;
  }

  function boardRefs() { return state.refs.filter(function (r) { return r.onBoard; }).concat(state.extra); }
  function build(seed, order) {
    var list = order || boardRefs().sort(bySaved);
    state.pins = portfolioPins(state.profile).concat(scatter(list, seed || 7));
    state.bounds = boundsOf(state.pins); updateZMin();
    render(); drawMini();
  }

  function render() {
    var existing = {};
    Array.prototype.forEach.call(world.children, function (c) { existing[c.dataset.id] = c; });
    state.pins.forEach(function (p) {
      var node = existing[p.id];
      if (!node) {
        var tag = p.url ? 'a' : 'div';
        node = el(tag, 'pin' + (p.fresh ? ' new' : ''));
        node.dataset.id = p.id;
        if (tag === 'a') { node.href = p.url; node.target = '_blank'; node.rel = 'noopener'; }
        var clickable = p.url || p.email || p.go || p.view || p.caseIndex != null || p.group === 'ref';
        if (clickable && tag !== 'a') { node.setAttribute('role', 'button'); node.tabIndex = 0; }
        var label = p.group === 'ref' ? (p.ref.title + (p.ref.author ? ', ' + p.ref.author : '')) : (p.label || '');
        if (label) node.setAttribute('aria-label', label);
        if (clickable) node.dataset.cursor = cursorLabel(p);
        node.innerHTML = '<div class="face">' + (p.group === 'ref' ? refInner(p.ref) + likeBtn(keyOf(p.ref)) : p.html) + '</div>';
        node.addEventListener('click', function (e) { onCardClick(p, e); });
        node.addEventListener('keydown', function (e) { if ((e.key === 'Enter' || e.key === ' ') && node.tagName !== 'A') { e.preventDefault(); onCardClick(p, e); } });
        world.appendChild(node);
      }
      delete existing[p.id];
      node.style.left = p.x + 'px'; node.style.top = p.y + 'px';
      node.style.width = p.w + 'px'; node.style.height = p.h + 'px';
      node.style.transform = p.rot ? 'rotate(' + p.rot + 'deg)' : '';
    });
    Object.keys(existing).forEach(function (k) { existing[k].remove(); });
  }

  // o que o clique no card faz, na etiqueta do cursor (cursor.js)
  function cursorLabel(p) {
    if (p.id === 'resume') return 'Open PDF ↗';
    if (p.id === 'place') return 'Open map ↗';
    if (p.id === 'section') return 'Read more';
    if (p.url) return 'Open ↗';
    if (p.email) return 'Copy email';
    if (p.go) return 'See portfolio';
    if (p.caseIndex != null) return 'View case';
    if (p.group === 'ref' && (p.kind === 'quote' || p.kind === 'note')) return 'Read';
    return 'View details';
  }
  function onCardClick(p, e) {
    var like = e.target.closest && e.target.closest('[data-like]');
    if (like) { e.preventDefault(); e.stopPropagation(); toggleLike(like.dataset.like); return; }
    if (justDragged) { e.preventDefault(); return; }
    if (p.url) { toast(p.opens || ('Opening “' + (p.ref ? p.ref.title : p.label) + '”' + (p.ref && p.ref.source ? ' on ' + p.ref.source : ''))); return; }
    if (p.email) { copy(p.email); return; }
    if (p.go) { go('port'); return; }
    if (p.caseIndex != null) { openCase(p.caseIndex); return; }
    if (p.view || p.group === 'ref') openView(p);
  }
  function toggleLike(k) {
    if (state.likes[k]) delete state.likes[k]; else state.likes[k] = 1;
    store('mosaico-likes', JSON.stringify(state.likes));
    $$('[data-like]').forEach(function (b) { if (b.dataset.like === k) b.outerHTML = likeBtn(k); });
    if (state.sheetCase != null) openCase(state.sheetCase);
  }
  function copy(text) {
    var done = function () { toast('Email copied · ' + text); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, function () { location.href = 'mailto:' + text; });
    else location.href = 'mailto:' + text;
  }

  // ---------- câmera ----------
  function effectiveCam() {
    var c = state.cam, ms = 1 - 0.5 * easeOut(state.over), cx = innerWidth / 2, cy = innerHeight / 2;
    return { x: cx + (c.x - cx) * ms, y: cy + (c.y - cy) * ms, z: c.z * ms };
  }
  function applyCam() {
    var e = effectiveCam(), ds = Math.max(8, 22 * Math.min(1, e.z * 1.6));
    world.style.transform = 'translate(' + e.x + 'px,' + e.y + 'px) scale(' + e.z + ')';
    viewport.style.backgroundSize = ds + 'px ' + ds + 'px';
    viewport.style.backgroundPosition = e.x + 'px ' + e.y + 'px';
    $('#zoom-label').textContent = Math.round(state.cam.z * 100) + '%';
    drawVp(); updateEdge();
  }
  function zoomAt(z, sx, sy) {
    var c = state.cam, nz = Math.max(Z_MIN, Math.min(Z_MAX, z));
    c.x = sx - (sx - c.x) * (nz / c.z); c.y = sy - (sy - c.y) * (nz / c.z); c.z = nz;
    applyCam();
  }
  var camAnim = null;
  function animateTo(t) {
    cancelAnimationFrame(camAnim);
    var c = state.cam, f = { x: c.x, y: c.y, z: c.z }, start = performance.now(), dur = reduceMotion ? 0 : 600;
    var step = function (now) {
      var k = dur ? Math.min(1, (now - start) / dur) : 1, e = easeInOut(k);
      c.x = f.x + (t.x - f.x) * e; c.y = f.y + (t.y - f.y) * e; c.z = f.z + (t.z - f.z) * e;
      applyCam(); if (k < 1) camAnim = requestAnimationFrame(step);
    };
    camAnim = requestAnimationFrame(step);
  }
  function leftInset() { return innerWidth > 700 ? 240 : 16; }
  function frame(b, pad, maxZ) {
    var W = innerWidth, H = innerHeight, L = leftInset();
    var z = Math.max(Z_MIN, Math.min(maxZ || 1, Math.min((W - L - pad * 2) / b.w, (H - pad * 2) / b.h)));
    return { z: z, x: L + (W - L) / 2 - (b.x + b.w / 2) * z, y: H / 2 - (b.y + b.h / 2) * z };
  }
  function boundsOf(list) { var a = 1e9, b = 1e9, c = -1e9, d = -1e9; list.forEach(function (p) { a = Math.min(a, p.x); b = Math.min(b, p.y); c = Math.max(c, p.x + p.w); d = Math.max(d, p.y + p.h); }); return { x: a, y: b, w: c - a, h: d - b }; }
  function focusOn(p) { animateTo(frame({ x: p.x, y: p.y, w: p.w, h: p.h }, 110, 1.1)); }
  function fitAll() { animateTo(frame(state.bounds, 40, 1)); }
  function find(id) { return state.pins.filter(function (p) { return p.id === id; })[0]; }
  function go(where) {
    if (where === 'work') return animateTo(frame(boundsOf(state.pins.filter(function (p) { return p.work || p.id === 'section'; })), 70, 1));
    if (where === 'port') return animateTo(frame(PORT, 60, 1));
    if (where === 'about') return focusOn(find('about'));
    if (where === 'contact') return focusOn(find('contact'));
    if (where === 'collection') { var r = state.pins.filter(function (p) { return p.group === 'ref'; }); if (r.length) animateTo(frame(boundsOf(r), 60, 1)); }
  }
  function setFilter(f) {
    state.filter = f;
    $$('.seg button').forEach(function (b) { var on = b.dataset.filter === f; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }

  // ---------- mini mapa ----------
  var MW = 110, mini = { s: 1, ox: 0, oy: 0 };
  function drawMini() {
    var b = state.bounds, pad = 200, w = b.w + pad * 2, h = b.h + pad * 2, side = Math.max(w, h), s = MW / side;
    mini = { s: s, ox: b.x - pad - (side - w) / 2, oy: b.y - pad - (side - h) / 2 };
    var dark = document.documentElement.getAttribute('data-theme') === 'dark';
    $('#mini-items').innerHTML = state.pins.map(function (p) {
      var c = p.group === 'port' ? (dark ? '#78716C' : '#A8A29E') : (dark ? '#4A4A50' : '#D6D3D1');
      return '<span style="left:' + ((p.x - mini.ox) * s).toFixed(1) + 'px;top:' + ((p.y - mini.oy) * s).toFixed(1) + 'px;width:' + Math.max(2, p.w * s).toFixed(1) + 'px;height:' + Math.max(2, p.h * s).toFixed(1) + 'px;background:' + c + '"></span>';
    }).join('');
    drawVp();
  }
  function drawVp() {
    var c = state.cam, v = $('#mini-vp');
    var x = (-c.x / c.z - mini.ox) * mini.s, y = (-c.y / c.z - mini.oy) * mini.s, w = innerWidth / c.z * mini.s, h = innerHeight / c.z * mini.s;
    // o quadro fica sempre inteiro dentro do mapa, com uma folga da borda, mesmo quando a câmera sai do board
    var IN = 3, MIN = 12, clamp = function (n, a, b) { return Math.max(a, Math.min(b, n)); };
    var x0 = clamp(x, IN, MW - IN - MIN), y0 = clamp(y, IN, MW - IN - MIN), x1 = clamp(x + w, x0 + MIN, MW - IN), y1 = clamp(y + h, y0 + MIN, MW - IN);
    v.style.left = x0 + 'px'; v.style.top = y0 + 'px';
    v.style.width = (x1 - x0) + 'px'; v.style.height = (y1 - y0) + 'px';
  }
  $('#minimap').addEventListener('click', function (e) {
    var r = this.getBoundingClientRect(), k = r.width / MW || 1, wx = (e.clientX - r.left) / k / mini.s + mini.ox, wy = (e.clientY - r.top) / k / mini.s + mini.oy, z = state.cam.z;
    animateTo({ z: z, x: innerWidth / 2 - wx * z, y: innerHeight / 2 - wy * z });
  });

  // ---------- Borda do mapa → Archive ----------
  // No celular o board inteiro não cabia no zoom mínimo fixo: a Borda do mapa chega em 10%, e no celular o mínimo acompanha o tamanho da tela
  function updateZMin() {
    var b = state.bounds;
    if (!b || !b.w) return;
    var fit = Math.min((innerWidth - 24) / b.w, (innerHeight - 24) / b.h);
    Z_MIN = isMobile() ? Math.max(0.05, Math.min(0.10, fit * 0.9)) : 0.10;
  }
  function isMobile() { return innerWidth <= 700; }
  function atMin() { return state.cam.z <= Z_MIN + 0.0005; }
  var SPOTS = [[-50, 170, -8], [560, -130, 5], [1240, 500, -6], [1010, -110, 7], [-40, 640, 6], [720, 820, -4], [300, 860, 5]];
  // no celular (retrato) os cards ficam menores e espiam pelas bordas, deixando o centro livre para a mensagem
  var SPOTS_M = [[-0.16, 0.06, -8], [0.62, 0.02, 6], [-0.2, 0.62, 6], [0.68, 0.66, -6], [0.04, 0.86, -4]];
  var bump = 0;
  function buildEdge() {
    var box = $('#edge-cards'); box.innerHTML = '';
    var W = innerWidth, H = innerHeight, sx = W / 1440, sy = H / 1000, mob = isMobile();
    state.refs.concat(state.extra).sort(bySaved).slice(0, mob ? SPOTS_M.length : EDGE_COUNT).forEach(function (r, i) {
      var s = mob ? SPOTS_M[i] : SPOTS[i], x = mob ? s[0] * W : s[0] * sx, y = mob ? s[1] * H : s[1] * sy;
      var hw = mob ? 66 : 120, hh = mob ? 90 : 160, cx = x + hw - W / 2, cy = y + hh - H / 2, n = Math.hypot(cx, cy) || 1;
      var card = el('div', 'edge-card', '<div class="ec-in">' + tileHTML(r, true) + '</div>');
      card.style.left = x + 'px'; card.style.top = y + 'px';
      card.dataset.dx = cx / n; card.dataset.dy = cy / n; card.dataset.r = s[2];
      box.appendChild(card);
    });
    updateEdge();
  }
  function updateEdge() {
    var on = !state.open && atMin();
    document.body.classList.toggle('edge-on', on);
    world.setAttribute('aria-hidden', on ? 'true' : 'false'); if ('inert' in world) world.inert = on;
    $('#edge').setAttribute('aria-hidden', on ? 'false' : 'true');
    var o = state.over, oe = easeOut(o);
    $('#edge-hint').style.opacity = on ? Math.max(0, 1 - o * 2.4).toFixed(2) : '';
    var fr = $('#edge-frame');
    fr.style.transform = 'scale(' + (1 - 0.45 * oe + bump * 0.015).toFixed(4) + ')';
    fr.style.opacity = (1 - sm(0.45, 0.95, o)).toFixed(3);
    var d0 = 40 + 30 * bump;
    $$('#edge-cards .edge-card').forEach(function (n) {
      var dx = +n.dataset.dx, dy = +n.dataset.dy, r = +n.dataset.r, d = d0 + 420 * oe;
      n.style.transform = 'translate(' + (-dx * d).toFixed(1) + 'px,' + (-dy * d).toFixed(1) + 'px) rotate(' + (r * (1 - oe)).toFixed(2) + 'deg) scale(' + (1 + 0.2 * oe).toFixed(3) + ')';
      n.style.opacity = (1 - sm(0.6, 1, o)).toFixed(3);
    });
    var a = $('#archive');
    if (!state.open) {
      if (o > 0.001) { a.hidden = false; a.classList.add('peek'); a.style.opacity = sm(0.3, 0.92, o).toFixed(3); a.style.transform = 'scale(' + (1.2 - 0.2 * oe).toFixed(4) + ')'; }
      else { a.hidden = true; a.style.opacity = ''; a.style.transform = ''; }
    }
  }
  function pulse() {
    if (reduceMotion || pulse.on) return; pulse.on = true;
    var start = performance.now();
    var step = function (now) { var k = Math.min(1, (now - start) / 500); bump = Math.sin(k * Math.PI) * (1 - k * 0.3); updateEdge(); if (k < 1) requestAnimationFrame(step); else { bump = 0; pulse.on = false; updateEdge(); } };
    requestAnimationFrame(step);
  }
  var overAnim = null, settleT = null;
  function animOver(target, done) {
    cancelAnimationFrame(overAnim);
    var from = state.over, start = performance.now(), dur = reduceMotion ? 0 : 620;
    var step = function (now) { var k = dur ? Math.min(1, (now - start) / dur) : 1; state.over = from + (target - from) * easeInOut(k); applyCam(); if (k < 1) overAnim = requestAnimationFrame(step); else if (done) done(); };
    overAnim = requestAnimationFrame(step);
  }
  function scrub(delta) {
    if (state.open) return;
    cancelAnimationFrame(overAnim);
    if (state.over === 0 && delta > 0) pulse();
    state.over = Math.max(0, Math.min(1, state.over + delta));
    applyCam();
    clearTimeout(settleT); settleT = setTimeout(settle, 180);
  }
  function settle() {
    if (state.open || hold) return;
    if (state.over >= 0.5) animOver(1, openArchive); else if (state.over > 0) animOver(0);
  }

  function tileHTML(r, plain) {
    if (r.type === 'book') return '<div class="tile bk"><div class="cover" style="background-image:url(\'' + esc(r.image || '') + '\')"></div>' + (plain ? '' : '<span class="hov">' + esc(r.title) + '</span>') + '</div>';
    if (r.type === 'article') { var s = sourceOf(r); return '<div class="tile art"><div class="img" style="background-image:url(\'' + esc(r.image || '') + '\')"></div><div class="txt"><span class="kk">' + esc(r.eyebrow || s.eyebrow) + '</span><span class="tt">' + esc(r.title) + '</span><span class="m">' + esc(r.author) + '</span></div></div>'; }
    if (r.type === 'quote') return '<div class="tile rc"><div class="q"><mark>' + esc(r.title) + '</mark></div><div class="sig">' + signature(r) + '</div></div>';
    if (r.type === 'note') return '<div class="tile rc"><div class="n">' + esc(r.title) + '</div><div class="sig">' + signature(r) + '</div></div>';
    return '<div class="tile rc"><div class="n">' + esc(r.title) + '</div><div class="sig">' + esc(r.url || r.author || '') + '</div></div>';
  }
  function fillArchive() {
    var grid = $('#archive-grid'); grid.innerHTML = '';
    var all = state.refs.concat(state.extra).sort(bySaved);
    all.forEach(function (r) {
      var wrap = r.url ? el('a') : el('div');
      wrap.dataset.type = r.type;
      if (r.url) { wrap.href = r.url; wrap.target = '_blank'; wrap.rel = 'noopener'; wrap.setAttribute('aria-label', r.title); }
      else { wrap.setAttribute('role', 'button'); wrap.tabIndex = 0; wrap.setAttribute('aria-label', r.title); var open = function () { openView(find('r:' + keyOf(r)) || { id: 'r:' + keyOf(r), group: 'ref', ref: r }); }; wrap.addEventListener('click', open); wrap.addEventListener('keydown', function (e) { if (e.key === 'Enter') open(); }); }
      wrap.innerHTML = tileHTML(r); grid.appendChild(wrap);
    });
    var A = state.profile.archive, onBoard = boardRefs().length;
    $('#archive-info').innerHTML = [['Info', ''], [A.title, ''], ['Started', A.started], ['Modified', 'today'], ['Length', all.length], ['On the board', onBoard]]
      .map(function (row) { return '<div><dt>' + esc(row[0]) + '</dt><dd>' + esc(row[1]) + '</dd></div>'; }).join('');
    $('#float-count').textContent = '· ' + all.length;
    buildArchFilter(all);
  }
  // Filtro do Archive: tipos presentes na coleção, com contagem; "All" mostra tudo
  var FILTER_LABEL = { book: 'Books', article: 'Articles', quote: 'Quotes', note: 'Notes', link: 'Links', image: 'Images' };
  var FILTER_ORDER = ['book', 'article', 'quote', 'note', 'link', 'image'];
  function buildArchFilter(all) {
    var nav = $('#archive-filter'), counts = {};
    all.forEach(function (r) { counts[r.type] = (counts[r.type] || 0) + 1; });
    var types = Object.keys(counts).sort(function (a, b) { return (FILTER_ORDER.indexOf(a) + 99 * (FILTER_ORDER.indexOf(a) < 0)) - (FILTER_ORDER.indexOf(b) + 99 * (FILTER_ORDER.indexOf(b) < 0)); });
    if (!counts[state.archFilter]) state.archFilter = 'all';
    var items = [['all', 'All', all.length]].concat(types.map(function (t) { return [t, FILTER_LABEL[t] || (t.charAt(0).toUpperCase() + t.slice(1) + 's'), counts[t]]; }));
    nav.innerHTML = items.map(function (it) { return '<button type="button" data-filter="' + esc(it[0]) + '" aria-pressed="' + (state.archFilter === it[0]) + '">' + esc(it[1]) + '<span class="n">' + it[2] + '</span></button>'; }).join('');
    $$('#archive-filter button').forEach(function (b) { b.addEventListener('click', function () { setArchFilter(b.dataset.filter); }); });
    setArchFilter(state.archFilter, true);
  }
  function setArchFilter(f, quiet) {
    state.archFilter = f;
    var shown = 0;
    $$('#archive-filter button').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.filter === f)); });
    $$('#archive-grid > *').forEach(function (t) {
      var on = f === 'all' || t.dataset.type === f;
      if (on) shown++;
      if (on && t.hidden && !quiet && !reduceMotion && t.animate) { t.hidden = false; t.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22,1,.36,1)' }); }
      else t.hidden = !on;
    });
    $('#float-count').textContent = '· ' + shown;
    if (!quiet) { var sc = $('#archive-scroll'), head = $('#archive-head'); if (sc.scrollTop > head.offsetHeight) sc.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); }
  }
  function openArchive() {
    if (state.over < 1) { cancelAnimationFrame(camAnim); state.cam.z = Z_MIN; applyCam(); return animOver(1, openArchive); }
    var a = $('#archive');
    state.open = true; document.body.classList.add('arch');
    a.hidden = false; a.classList.remove('peek'); a.style.opacity = '1'; a.style.transform = 'none';
    document.body.classList.remove('edge-on');
    $('#archive-scroll').scrollTop = 0; $('#archive-float').classList.remove('on');
    var back = a.querySelector('[data-back]'); if (back) back.focus({ preventScroll: true });
  }
  // Volta do Archive: o Archive some suavemente e o board aparece já enquadrado, sem passar de novo pela Borda do mapa.
  var closing = false;
  function closeArchive() {
    if (!state.open || closing) return;
    closing = true;
    cancelAnimationFrame(overAnim); cancelAnimationFrame(camAnim); clearTimeout(settleT);
    var a = $('#archive'), dur = reduceMotion ? 0 : 420;
    state.over = 0; state.cam = frame(state.bounds, 40, 1);
    applyCam();                                                  // posiciona o board por baixo, com o Archive ainda na frente
    a.style.transition = 'opacity ' + dur + 'ms cubic-bezier(.4,0,.2,1), transform ' + dur + 'ms cubic-bezier(.4,0,.2,1)';
    a.style.pointerEvents = 'none';
    requestAnimationFrame(function () { a.style.opacity = '0'; a.style.transform = 'scale(1.03)'; });
    if (dur && viewport.animate) viewport.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: dur + 120, easing: 'cubic-bezier(.22,1,.36,1)' });
    setTimeout(function () {
      a.hidden = true; a.style.transition = ''; a.style.pointerEvents = ''; a.style.opacity = ''; a.style.transform = '';
      state.open = false; closing = false; document.body.classList.remove('arch'); applyCam();
    }, dur + 20);
  }
  // Archive é rolagem: bloqueia zoom do navegador (Ctrl/⌘ + scroll, pinça no trackpad e no Safari)
  $('#archive').addEventListener('wheel', function (e) { if (e.ctrlKey || e.metaKey) e.preventDefault(); }, { passive: false });
  // Safari (trackpad do Mac) manda a pinça como gesturestart/gesturechange, não como Ctrl + scroll.
  // Antes só bloqueávamos esses eventos, por isso a pinça parecia travada no Safari. Agora eles dão zoom no board.
  var gz = null;
  document.addEventListener('gesturestart', function (e) {
    e.preventDefault();
    if (state.open || pinch) return;
    gz = { s: 1 }; cancelAnimationFrame(camAnim);
  }, { passive: false });
  document.addEventListener('gesturechange', function (e) {
    e.preventDefault();
    if (!gz || state.open || pinch) return;
    var f = e.scale / gz.s; gz.s = e.scale;
    if (!isFinite(f) || f <= 0) return;
    var cx = e.clientX || innerWidth / 2, cy = e.clientY || innerHeight / 2;
    if (atMin() && (f < 1 || state.over > 0)) { scrub((1 - f) * 0.9); return; }
    zoomAt(state.cam.z * f, cx, cy);
  }, { passive: false });
  document.addEventListener('gestureend', function (e) {
    e.preventDefault();
    if (gz) { gz = null; clearTimeout(settleT); settleT = setTimeout(settle, 120); }
  }, { passive: false });
  document.addEventListener('touchmove', function (e) { if (state.open && e.touches && e.touches.length > 1) e.preventDefault(); }, { passive: false });
  document.addEventListener('keydown', function (e) {
    if (!(e.ctrlKey || e.metaKey) || !/^(=|\+|-|_|0)$/.test(e.key)) return;
    e.preventDefault();
    if (state.open) return;
    if (e.key === '0') return fitAll();
    zoomAt(state.cam.z * (e.key === '-' || e.key === '_' ? 0.8 : 1.25), innerWidth / 2, innerHeight / 2);
  });
  $('#archive-scroll').addEventListener('scroll', function () {
    var y = this.scrollTop, last = this._last || 0;
    $('#archive-float').classList.toggle('on', y > 120 && y < last);
    this._last = y;
  });
  $$('[data-back]').forEach(function (b) { b.addEventListener('click', closeArchive); });

  // ---------- folha (case, nota, citação) ----------
  var lastFocus = null;
  function showSheet(html) {
    if ($('#sheet').hidden) lastFocus = document.activeElement;
    var s = $('#sheet'); s.classList.remove('viewer'); s.innerHTML = html; s.hidden = false; $('#sheet-bg').hidden = false;
    var b = s.querySelector('.x'); if (b) b.focus();
    $$('#sheet [data-close]').forEach(function (x) { x.addEventListener('click', closeSheet); });
    s.style.transform = ''; s.style.transition = '';
  }
  // Bottom sheet no celular: arrastar para baixo fecha
  (function () {
    var s = $('#sheet'), sy = null, dy = 0, scroller = null;
    s.addEventListener('touchstart', function (e) {
      if (!isMobile() || e.touches.length !== 1) return;
      scroller = e.target.closest ? e.target.closest('.body') : null;
      if (scroller && scroller.scrollTop > 0) { sy = null; return; }
      sy = e.touches[0].clientY; dy = 0; s.style.transition = 'none';
    }, { passive: true });
    s.addEventListener('touchmove', function (e) {
      if (sy == null) return;
      dy = Math.max(0, e.touches[0].clientY - sy);
      if (dy > 0) { s.style.transform = 'translateY(' + dy + 'px)'; if (e.cancelable) e.preventDefault(); }
    }, { passive: false });
    s.addEventListener('touchend', function () {
      if (sy == null) return;
      sy = null; s.style.transition = 'transform .28s cubic-bezier(.22,1,.36,1)';
      if (dy > 110) { s.style.transform = 'translateY(100%)'; setTimeout(closeSheet, 240); }
      else s.style.transform = '';
    });
  })();
  function closeSheet() { $('#sheet').style.transform = ''; $('#sheet').hidden = true; $('#sheet-bg').hidden = true; state.sheetCase = null; if (lastFocus && lastFocus.focus) lastFocus.focus(); }
  $('#sheet-bg').addEventListener('click', closeSheet);
  var X = '<button type="button" class="x" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ICON.close + '"/></svg></button>';
  function openCase(i) {
    var c = state.profile.cases[i], k = 'case:' + c.title, liked = !!state.likes[k];
    state.sheetCase = i;
    showSheet('<div class="hero" style="background:' + esc(c.color) + '" aria-hidden="true"><div style="position:absolute;left:18%;top:60px;width:110px;height:110px;border-radius:50%;background:' + esc(c.accent) + ';opacity:.5"></div><div style="position:absolute;right:16%;bottom:50px;width:140px;height:44px;border-radius:22px;background:' + esc(c.soft || '#fff') + '"></div><div class="phone"><i style="height:10px;width:60px"></i><i style="height:110px;border-radius:16px;background:' + esc(c.accent) + '"></i><i style="height:8px;width:120px;background:#D6D3D1"></i><i style="height:8px;width:90px;background:#D6D3D1"></i></div></div>' +
      '<div class="body"><div class="head"><div><span class="kick">CASE · ' + esc(c.year) + ' · PRODUCT DESIGN</span><h2 id="sheet-title">' + esc(c.title) + '</h2><div class="sub">' + esc(c.subtitle || '') + '</div></div>' +
      '<div style="display:flex;gap:8px"><button type="button" class="ghost" id="like-case" aria-pressed="' + liked + '" style="border-radius:999px;display:flex;align-items:center;gap:6px;' + (liked ? 'color:#E11D48;border-color:#FDA4AF' : '') + '"><svg viewBox="0 0 24 24" width="15" height="15" fill="' + (liked ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="' + ICON.heart + '"/></svg>' + likeCount(k) + '</button>' + X + '</div></div>' +
      '<div class="cols"><div><h3>Context</h3><p>' + esc(c.context || '') + '</p></div><div><h3>Process</h3><p>' + esc(c.process || '') + '</p></div><div><h3>Outcome</h3><p>' + esc(c.outcome || '') + '</p></div></div>' +
      '<div class="row"><button type="button" class="cta" id="next-case">Next case →</button><button type="button" class="ghost" data-close>Back to board</button>' + (c.url ? '<a class="ghost" style="display:inline-flex;align-items:center;text-decoration:none;color:inherit" href="' + esc(c.url) + '" target="_blank" rel="noopener">Open full case ↗</a>' : '') + '</div></div>');
    $('#next-case').addEventListener('click', function () { openCase((i + 1) % state.profile.cases.length); });
    $('#like-case').addEventListener('click', function () { toggleLike(k); });
  }
  // Folha de detalhes (como o "viewer" do protótipo): About, Experience, notas, citações e refs sem link.
  var KIND = { about: 'ABOUT', section: 'ABOUT THIS PORTFOLIO', cv: 'EXPERIENCE', quote: 'QUOTE', note: 'NOTE', book: 'BOOK', article: 'ARTICLE', link: 'LINK' };
  function viewable() { return state.pins.filter(function (q) { return q.view || (q.group === 'ref' && !q.url); }); }
  function openView(p) {
    state.sheetCase = null;
    var P = state.profile, r = p.ref, kind = r ? r.type : p.kind, k = r ? keyOf(r) : 'pin:' + p.id, liked = !!state.likes[k];
    var title, sub = '', body = '', extra = '', action = '';
    if (kind === 'about') { title = P.about.name; sub = P.headline; body = P.about.bio || P.about.text; }
    else if (kind === 'section') {
      title = P.section.title;
      extra = '<div class="how">' + P.section.parts.map(function (t) { return '<section><h3>' + esc(t[0]) + '</h3><p>' + esc(t[1]) + '</p></section>'; }).join('') + '</div>';
    } else if (kind === 'cv') {
      title = P.experience.title; sub = P.experience.subtitle; body = P.experience.summary || '';
      extra = '<div class="jobs">' + P.experience.jobs.map(function (j) { return '<div class="jobrow"><span><strong>' + esc(j.role) + '</strong><span class="muted">' + esc(j.company) + '</span></span><span class="muted">' + esc(j.duration) + '</span></div>'; }).join('') + '</div>';
      var res = P.links.filter(function (l) { return l.id === 'resume'; })[0];
      if (res) action = '<a class="cta" href="' + esc(res.url) + '" target="_blank" rel="noopener">Download résumé (PDF)</a>';
    } else if (kind === 'quote') { title = ''; body = ''; extra = '<div class="quote"><mark>' + esc(r.title) + '</mark></div><div class="sig" style="font-size:13px">' + signature(r) + '</div>'; action = '<button type="button" class="cta" id="copy-quote">Copy quote</button>'; }
    else if (kind === 'note') { title = ''; extra = '<div class="note">' + esc(r.title) + '</div><div class="sig" style="font-size:13px">' + signature(r) + '</div>'; }
    else { title = r.title; sub = r.author || ''; body = r.description || ''; }
    var tone = kind === 'quote' ? ' tone-quote' : kind === 'note' ? ' tone-note' : '';
    showSheet('<div class="vhead' + tone + '"><div class="head"><span class="kick" id="sheet-title">' + (KIND[kind] || String(kind).toUpperCase()) + (r && r.saved ? ' · SAVED ' + esc(r.saved.slice(0, 10)) : '') + '</span>' +
      '<div style="display:flex;gap:8px"><button type="button" class="ghost likebtn' + (liked ? ' on' : '') + '" id="like-view" aria-pressed="' + liked + '" aria-label="' + (liked ? 'Remove like' : 'Like') + '"><svg viewBox="0 0 24 24" width="15" height="15" fill="' + (liked ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="' + ICON.heart + '"/></svg>' + likeCount(k) + '</button>' + X + '</div></div>' +
      (title ? '<h2 class="vtitle">' + esc(title) + '</h2>' : '') + (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') + '</div>' +
      '<div class="body vbody">' + (body ? '<p class="vtext">' + esc(body) + '</p>' : '') + extra + (action ? '<div class="row">' + action + '</div>' : '') +
      '<div class="row nav"><button type="button" class="ghost" id="v-prev">← Previous</button><button type="button" class="ghost" id="v-next">Next →</button></div></div>');
    $('#sheet').classList.add('viewer');
    var list = viewable(), i = list.indexOf(p);
    $('#v-prev').addEventListener('click', function () { openView(list[(i - 1 + list.length) % list.length]); });
    $('#v-next').addEventListener('click', function () { openView(list[(i + 1) % list.length]); });
    $('#like-view').addEventListener('click', function () { toggleLike(k); openView(p); });
    var cq = $('#copy-quote'); if (cq) cq.addEventListener('click', function () { var t = r.title + ' — ' + (r.author || ''); if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('Quote copied'); }, function () { toast('Could not copy'); }); });
  }


  // ---------- ordenar por cor ----------
  function colorOf(r) {
    var k = keyOf(r);
    if (state.colors[k] != null) return Promise.resolve(state.colors[k]);
    if (r.type === 'quote') return Promise.resolve(50);
    if (!r.image) return Promise.resolve(400);
    return new Promise(function (res) {
      var img = new Image();
      img.onload = function () {
        try {
          var c = document.createElement('canvas'); c.width = c.height = 12; var x = c.getContext('2d'); x.drawImage(img, 0, 0, 12, 12);
          var d = x.getImageData(0, 0, 12, 12).data, R = 0, Gg = 0, B = 0, n = 0;
          for (var i = 0; i < d.length; i += 4) { var mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]); if (mx - mn < 25) continue; R += d[i]; Gg += d[i + 1]; B += d[i + 2]; n++; }
          if (!n) return res(state.colors[k] = 400);
          R /= n; Gg /= n; B /= n; var mx2 = Math.max(R, Gg, B), mn2 = Math.min(R, Gg, B), h = 0, dd = mx2 - mn2;
          if (mx2 === R) h = ((Gg - B) / dd) % 6; else if (mx2 === Gg) h = (B - R) / dd + 2; else h = (R - Gg) / dd + 4;
          res(state.colors[k] = (h * 60 + 360) % 360);
        } catch (e) { res(400); }
      };
      img.onerror = function () { res(400); };
      img.src = r.image;
    });
  }
  on('#btn-rainbow', 'click', function () {
    var btn = this; state.rainbow = !state.rainbow;
    btn.classList.toggle('on', state.rainbow); btn.setAttribute('aria-pressed', state.rainbow);
    btn.dataset.tip = state.rainbow ? 'Newest first' : 'Sort by color'; flash(btn, 'pop');
    var list = boardRefs();
    if (!state.rainbow) { build(7); toast('Newest first'); return; }
    Promise.all(list.map(colorOf)).then(function (hs) {
      var order = list.map(function (r, i) { return { r: r, h: hs[i] }; }).sort(function (a, b) { return a.h - b.h; }).map(function (x) { return x.r; });
      build(7, order); toast('Sorted by color');
    });
  });

  // ---------- adicionar (só nesta tela) ----------
  on('#btn-add', 'click', function () {
    var d = $('#drawer'), open = d.hidden; d.hidden = !open;
    this.classList.toggle('on', open); this.setAttribute('aria-expanded', open); flash(this, 'pop');
  });
  var SAMPLE = {
    note: { type: 'note', title: 'new note: write anything you want to keep', author: 'You', date: 'now' },
    quote: { type: 'quote', title: 'Good design is as little design as possible.', author: 'Dieter Rams', source: 'Ten principles' },
    link: { type: 'link', title: 'A link worth keeping', author: 'example.com' }
  };
  $$('[data-add]').forEach(function (b) {
    b.addEventListener('click', function () {
      state.n++;
      var base = SAMPLE[b.dataset.add];
      var r = Object.assign({}, base, { onBoard: true, saved: new Date().toISOString().slice(0, 16), title: base.title + (state.n > 1 ? ' (' + state.n + ')' : '') });
      state.extra.push(r);
      var sz = sizeOf(r), w = px(sz[0]), h = px(sz[1]), c = state.cam;
      state.pins.push({ id: 'r:' + keyOf(r), kind: r.type, group: 'ref', ref: r, w: w, h: h, rot: 0, fresh: true,
        x: Math.round((innerWidth / 2 + leftInset() / 2 - c.x) / c.z - w / 2), y: Math.round((innerHeight / 2 - c.y) / c.z - h / 2) });
      state.bounds = boundsOf(state.pins); updateZMin(); render(); drawMini(); buildEdge(); fillArchive();
      toast('Added · only on your screen');
    });
  });

  // ---------- botões ----------
  on('#btn-shuffle', 'click', function () {
    flash(this, 'spin');
    var list = boardRefs();
    for (var i = list.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    state.rainbow = false; 
    build(1 + Math.floor(Math.random() * 1e6), list); fitAll();
  });
  on('#btn-surprise', 'click', function () {
    flash(this, 'pop');
    var refs = state.pins.filter(function (p) { return p.group === 'ref'; });
    if (refs.length) focusOn(refs[Math.floor(Math.random() * refs.length)]);
  });
  $$('.seg button').forEach(function (b) { b.addEventListener('click', function () { setFilter(b.dataset.filter); if (b.dataset.filter === 'work') go('work'); else fitAll(); }); });
  $$('[data-go]').forEach(function (b) { b.addEventListener('click', function () { go(b.dataset.go); }); });
  $('#btn-fit').addEventListener('click', function () { setFilter('all'); fitAll(); });
  $('#btn-center').addEventListener('click', function () { animateTo(frame(PORT, 60, 0.8)); });
  function setTheme(t) { document.documentElement.setAttribute('data-theme', t); $('#btn-dark').setAttribute('aria-pressed', t === 'dark'); store('mosaico-theme', t); drawMini(); }
  $('#btn-dark').addEventListener('click', function () { setTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'); });

  // ---------- player (YouTube) ----------
  // A música vem do YouTube (content/profile.json → music: [{ "youtube": "ID" }]).
  // Regra do YouTube: o vídeo precisa ficar visível (mín. 200×200 px) enquanto toca,
  // por isso ele aparece numa "capa" quadrada logo abaixo do player.
  var yt = null, ytReady = false, ytWant = false, ytMeta = {};
  function tracks() { return (state.profile && state.profile.music) || []; }
  function cur() { return tracks()[state.track] || {}; }
  function ytLoad(cb) {
    if (window.YT && window.YT.Player) return cb();
    var prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = function () { if (prev) prev(); cb(); };
    if (!document.getElementById('yt-api')) { var sc = document.createElement('script'); sc.id = 'yt-api'; sc.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(sc); }
  }
  function ytEnsure() {
    if (yt) return;
    yt = 'loading';
    ytLoad(function () {
      yt = new YT.Player('yt-frame', {
        width: 200, height: 200, videoId: cur().youtube,
        playerVars: { playsinline: 1, rel: 0, modestbranding: 1, controls: 0, disablekb: 1 },
        events: {
          onReady: function () { ytReady = true; ytVol(); ytInfo(); if (ytWant) yt.playVideo(); },
          onStateChange: function (e) {
            ytInfo();
            if (e.data === YT.PlayerState.PLAYING) state.playing = true;
            else if (e.data === YT.PlayerState.PAUSED) state.playing = false;
            else if (e.data === YT.PlayerState.ENDED) { if (tracks().length > 1) return step(1); state.playing = false; }
            drawPlayer();
          },
          onError: function () { state.playing = false; ytMeta[cur().youtube] = { title: 'This video can’t play here', author: 'Open it on YouTube' }; drawPlayer(); }
        }
      });
    });
  }
  function ytInfo() {
    try { var d = yt.getVideoData(); if (d && d.title) ytMeta[d.video_id || cur().youtube] = { title: d.title, author: d.author }; } catch (e) {}
  }
  function ytVol() { if (!ytReady) return; try { yt.setVolume(state.vol); if (state.muted || state.vol === 0) yt.mute(); else yt.unMute(); } catch (e) {} }
  function play() { ytWant = true; state.sleeve = true; ytEnsure(); if (ytReady) yt.playVideo(); state.playing = true; drawPlayer(); }
  function pause() { ytWant = false; if (ytReady) try { yt.pauseVideo(); } catch (e) {} state.playing = false; drawPlayer(); }
  function step(d) {
    var n = tracks().length; if (!n) return;
    if (n === 1) { if (ytReady) yt.seekTo(0, true); return; }
    state.track = (state.track + d + n) % n;
    if (ytReady) { if (state.playing) yt.loadVideoById(cur().youtube); else yt.cueVideoById(cur().youtube); }
    drawPlayer();
  }
  function drawPlayer() {
    var t = cur(); if (!t.youtube) { $('#player').hidden = true; return; }
    var m = ytMeta[t.youtube] || {}, name = m.title || t.name || 'Music', who = m.author || t.artist || 'YouTube';
    var showSleeve = state.playing || (state.playerOpen && state.sleeve);
    $('#player').classList.toggle('open', state.playerOpen);
    $('#player-controls').hidden = !state.playerOpen;
    $('#player-toggle').setAttribute('aria-expanded', state.playerOpen);
    $('#player-toggle').setAttribute('aria-label', state.playerOpen ? 'Close player controls' : 'Music: ' + name + '. Open player controls');
    $('#disc').classList.toggle('on', state.playing);
    $('#disc-label').style.background = 'center / cover url("https://i.ytimg.com/vi/' + t.youtube + '/mqdefault.jpg"), #F59E0B';
    $('#track-name').textContent = name;
    $('#track-status').textContent = who + (state.playing ? (state.muted ? ' · muted' : '') : ' · paused');
    $('#eq').classList.toggle('on', state.playing && !state.playerOpen);
    $('#play').setAttribute('aria-label', state.playing ? 'Pause' : 'Play');
    $('#play-icon').setAttribute('d', state.playing ? 'M6 5h4v14H6zM14 5h4v14h-4z' : 'M7 5v14l12-7Z');
    $('#spotify').href = 'https://www.youtube.com/watch?v=' + t.youtube;
    $('#spotify').setAttribute('aria-label', 'Open this video on YouTube');
    var single = tracks().length < 2;
    $('#prev').setAttribute('aria-label', single ? 'Restart' : 'Previous track');
    $('#next').disabled = single; $('#next').style.opacity = single ? '.35' : '';
    $('#mute').setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
    $('#wave').style.display = state.muted || state.vol === 0 ? 'none' : '';
    $('#vol').value = state.muted ? 0 : state.vol;
    $('#yt-sleeve').hidden = !showSleeve;
    $('#yt-sleeve').setAttribute('aria-hidden', showSleeve ? 'false' : 'true');
  }
  $('#player-toggle').addEventListener('click', function () { state.playerOpen = !state.playerOpen; drawPlayer(); });
  $('#play').addEventListener('click', function () { if (state.playing) pause(); else play(); });
  $('#prev').addEventListener('click', function () { step(-1); });
  $('#next').addEventListener('click', function () { step(1); });
  $('#mute').addEventListener('click', function () { state.muted = !state.muted; if (!state.muted && state.vol === 0) state.vol = 40; ytVol(); drawPlayer(); });
  $('#vol').addEventListener('input', function () { state.vol = +this.value; state.muted = false; ytVol(); drawPlayer(); });
  $('#yt-close').addEventListener('click', function () { pause(); state.sleeve = false; drawPlayer(); });

  // ---------- gestos ----------
  var drag = null, pointers = {}, pinch = null, justDragged = false, hold = null;
  viewport.addEventListener('pointerdown', function (e) {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (ids.length === 2) { var a = pointers[ids[0]], b = pointers[ids[1]]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: state.cam.z, last: null }; drag = null; return; }
    drag = { x: e.clientX, y: e.clientY, cx: state.cam.x, cy: state.cam.y, moved: false };
  });
  window.addEventListener('pointermove', function (e) {
    if (pointers[e.pointerId]) pointers[e.pointerId] = { x: e.clientX, y: e.clientY };
    var ids = Object.keys(pointers);
    if (pinch && ids.length === 2) {
      var a = pointers[ids[0]], b = pointers[ids[1]], d = Math.hypot(a.x - b.x, a.y - b.y), target = pinch.z * d / pinch.d;
      if (atMin() && (target < Z_MIN || state.over > 0)) { if (pinch.last != null) scrub((pinch.last - d) / 300); pinch.last = d; }
      else { pinch.last = null; zoomAt(target, (a.x + b.x) / 2, (a.y + b.y) / 2); }
      return;
    }
    if (!drag) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) > 4) { drag.moved = true; viewport.classList.add('dragging'); cancelAnimationFrame(camAnim); if (state.filter === 'work') setFilter('all'); }
    if (drag.moved) { state.cam.x = drag.cx + dx; state.cam.y = drag.cy + dy; applyCam(); }
  });
  function endPointer(e) {
    delete pointers[e.pointerId];
    if (Object.keys(pointers).length < 2) pinch = null;
    if (drag && drag.moved) { justDragged = true; setTimeout(function () { justDragged = false; }, 0); }
    drag = null; viewport.classList.remove('dragging');
  }
  window.addEventListener('pointerup', endPointer);
  window.addEventListener('pointercancel', endPointer);
  viewport.addEventListener('wheel', boardWheel, { passive: false });
  // Ctrl + scroll / pinça do trackpad em cima dos menus (nome, All/Work, Go to…) dava zoom na página inteira
  // e o controle de zoom sumia da tela. Agora o gesto é desviado para o zoom do board.
  document.addEventListener('wheel', function (e) {
    if (!(e.ctrlKey || e.metaKey) || viewport.contains(e.target)) return;
    e.preventDefault();
    if (state.open || !$('#sheet').hidden) return;
    boardWheel(e);
  }, { passive: false });
  function boardWheel(e) {
    e.preventDefault();
    // normaliza: Firefox pode mandar o scroll em linhas ou páginas, não em pixels
    var unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1, ddx = e.deltaX * unit, ddy = e.deltaY * unit;
    if (e.ctrlKey || e.metaKey) {
      var f = Math.exp(-Math.max(-60, Math.min(60, ddy)) * 0.01);
      if (atMin() && (f < 1 || state.over > 0)) { scrub((1 - f) * 0.9); return; }
      cancelAnimationFrame(camAnim);
      zoomAt(state.cam.z * f, e.clientX, e.clientY);
    } else {
      if (state.over > 0) return;
      cancelAnimationFrame(camAnim);
      if (state.filter === 'work') setFilter('all');
      state.cam.x -= ddx; state.cam.y -= ddy; applyCam();
    }
  }

  // segurar o "−" continua afastando: zoom, depois Borda do mapa, depois Archive
  function stopHold() { if (!hold) return; clearInterval(hold); hold = null; settle(); }
  $('#zoom-out').addEventListener('pointerdown', function (e) {
    e.preventDefault(); if (hold) { clearInterval(hold); hold = null; }
    try { this.setPointerCapture(e.pointerId); } catch (x) {}
    var cx = innerWidth / 2, cy = innerHeight / 2;
    var tick = function () { if (atMin()) scrub(0.012); else zoomAt(state.cam.z * 0.97, cx, cy); };
    tick(); hold = setInterval(tick, 16);
  });
  $('#zoom-out').addEventListener('pointerup', stopHold);
  $('#zoom-out').addEventListener('pointercancel', stopHold);
  $('#zoom-out').addEventListener('lostpointercapture', stopHold);
  window.addEventListener('blur', stopHold);
  // toque duplo rápido no controle de zoom não pode virar zoom da página inteira (bug no celular)
  var lastTap = 0;
  $('.zoom').addEventListener('touchend', function (e) {
    var now = Date.now();
    if (now - lastTap < 350) { e.preventDefault(); if (e.target.closest('#zoom-in')) $('#zoom-in').click(); }
    lastTap = now;
  }, { passive: false });
  $('.zoom').addEventListener('dblclick', function (e) { e.preventDefault(); });
  $('#zoom-out').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (atMin()) scrub(0.3); else zoomAt(state.cam.z / 1.25, innerWidth / 2, innerHeight / 2); } });
  $('#zoom-in').addEventListener('click', function () { if (state.over > 0) return animOver(0); zoomAt(state.cam.z * 1.25, innerWidth / 2, innerHeight / 2); });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    if (!$('#sheet').hidden) return closeSheet();
    if (state.open) return closeArchive();
    
    if (state.playerOpen) { state.playerOpen = false; drawPlayer(); }
  });
  window.addEventListener('resize', function () { updateZMin(); buildEdge(); applyCam(); });

  // ---------- início ----------
  try { state.likes = JSON.parse(store('mosaico-likes') || '{}') || {}; } catch (e) { state.likes = {}; }
  Promise.all([fetch('content/profile.json').then(function (r) { return r.json(); }), fetch('content/refs.json').then(function (r) { return r.json(); })])
    .then(function (res) {
      state.profile = res[0]; state.refs = setSizes(res[1]);
      $('#p-name').textContent = state.profile.name; $('#p-headline').textContent = state.profile.headline;
      var t = store('mosaico-theme'); if (t) setTheme(t);
      build(7);
      state.cam = frame(PORT, 60, 0.8); applyCam();
      buildEdge(); fillArchive(); drawPlayer();
    })
    .catch(function (err) {
      document.body.insertAdjacentHTML('beforeend', '<p style="position:fixed;left:24px;bottom:24px;font:14px sans-serif">Could not load the content (' + esc(err.message) + '). Open the site through a web server, not as a file.</p>');
    });
})();
