/* Cursor do board, "Peça que fala": uma peça do mosaico que estica com o movimento e, em cima de um card,
   vira uma etiqueta com o que o clique vai fazer (data-cursor, definido em app.js).
   Só com mouse e só no board. Menus, folhas e Archive ficam com o cursor normal. */
(function () {
  'use strict';
  var root = document.documentElement, viewport = document.getElementById('viewport');
  var mouse = matchMedia('(hover: hover) and (pointer: fine)'), still = matchMedia('(prefers-reduced-motion: reduce)');
  if (!viewport || !window.PointerEvent) return;

  var node = document.createElement('div'), body = document.createElement('div'), text = document.createElement('span');
  node.className = 'cursor'; node.setAttribute('aria-hidden', 'true'); body.className = 'cursor-body'; text.className = 'cursor-text';
  node.appendChild(body); node.appendChild(text); document.body.appendChild(node);

  var DOT = 14, TAG = 28, SIZE = 0.9;   // SIZE: escala do cursor inteiro (peça e etiqueta)
  var m = { x: 0, y: 0 }, s = { x: 0, y: 0 }, v = { x: 0, y: 0 }, k = 0, press = 0, label = '', width = 0, over = false, down = false, on = false, raf = 0, last = 0;

  function show(yes) {
    if (yes === on) return;
    on = yes;
    if (yes) { s.x = m.x; s.y = m.y; v.x = v.y = 0; k = 0; }   // entra já embaixo do mouse, sem voar pela tela
    root.classList.toggle('board-cursor', yes);
    wake();
  }
  function read(target) {
    var inside = !!(target && target.nodeType === 1 && viewport.contains(target));
    var hit = inside && target.closest('[data-cursor],[data-like]'), t = '';
    if (hit) t = hit.hasAttribute('data-like') ? (hit.getAttribute('aria-pressed') === 'true' ? 'Unlike' : 'Like') : hit.getAttribute('data-cursor');
    if (t && t !== label) { label = t; text.textContent = t; width = text.offsetWidth + 24; }
    over = !!t;
    show(mouse.matches && (inside || down));
  }
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }
  function tick(now) {
    var dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000)), calm = still.matches; last = now;
    var ease = function (rate) { return calm ? 1 : 1 - Math.exp(-dt * rate); };
    var ox = s.x, oy = s.y, f = ease(34);
    s.x += (m.x - s.x) * f; s.y += (m.y - s.y) * f;
    var g = ease(24);
    v.x += ((s.x - ox) / dt - v.x) * g; v.y += ((s.y - oy) / dt - v.y) * g;
    var wantK = over && !down ? 1 : 0, wantP = down ? 1 : 0;
    k += (wantK - k) * ease(16); press += (wantP - press) * ease(22);
    if (Math.abs(wantK - k) < 0.002) k = wantK;
    if (Math.abs(wantP - press) < 0.002) press = wantP;

    var speed = Math.hypot(v.x, v.y), stretch = calm ? 0 : Math.min(1, speed / 1600) * (1 - k);
    var w = (DOT + (Math.max(DOT, width) - DOT) * k) * (1 + stretch * 0.9) * (1 - press * 0.2);
    var h = (DOT + (TAG - DOT) * k) * (1 - stretch * 0.3) * (1 - press * 0.2);
    var angle = stretch > 0.03 ? Math.atan2(v.y, v.x) : 0;
    node.style.transform = 'translate3d(' + s.x.toFixed(1) + 'px,' + s.y.toFixed(1) + 'px,0) scale(' + SIZE + ')';
    body.style.width = w.toFixed(1) + 'px'; body.style.height = h.toFixed(1) + 'px';
    body.style.transform = 'translate(-50%,-50%) rotate(' + angle.toFixed(3) + 'rad)';
    body.style.borderRadius = (4 + 5 * k).toFixed(1) + 'px';
    text.style.opacity = Math.max(0, (k - 0.6) / 0.4).toFixed(2);
    node.classList.toggle('is-down', down);

    var idle = Math.abs(m.x - s.x) + Math.abs(m.y - s.y) < 0.1 && speed < 2 && k === wantK && press === wantP;
    raf = idle || !on ? 0 : requestAnimationFrame(tick);   // parado, não gasta nada
  }

  function move(e) {
    if (e.pointerType !== 'mouse') { over = down = false; show(false); return; }
    m.x = e.clientX; m.y = e.clientY; read(e.target); wake();
  }
  window.addEventListener('pointermove', move, { passive: true, capture: true });
  // o board também anda embaixo do mouse parado (zoom, scroll, Go to…)
  document.addEventListener('pointerover', move, { passive: true, capture: true });
  viewport.addEventListener('pointerdown', function (e) { if (e.pointerType === 'mouse' && e.button === 0) { down = true; wake(); } }, true);
  function release(e) { if (!down) return; down = false; if (e && e.target) read(e.target); wake(); }
  window.addEventListener('pointerup', release, true);
  window.addEventListener('pointercancel', release, true);
  window.addEventListener('blur', function () { down = false; wake(); });
  viewport.addEventListener('click', function (e) { setTimeout(function () { if (on) read(document.elementFromPoint(e.clientX, e.clientY)); wake(); }, 0); });
  root.addEventListener('pointerleave', function () { if (!down) show(false); });
})();
