/* Favicon "Peça curiosa": os olhos seguem o cursor, piscam, e a peça dorme quando a aba fica em segundo plano.
   Sem JS, com movimento reduzido ou em telas de toque, fica a versão parada (assets/favicon.svg). */
(function () {
  'use strict';
  var link = document.getElementById('favicon');
  var still = matchMedia('(prefers-reduced-motion: reduce)'), touch = matchMedia('(hover: none)'), dark = matchMedia('(prefers-color-scheme: dark)');
  var canvas = document.createElement('canvas'), c = canvas.getContext && canvas.getContext('2d');
  if (!link || !c || !c.roundRect) return;
  var STILL = link.getAttribute('href'), S = 64, FRAME = 80;
  canvas.width = canvas.height = S; c.scale(S / 32, S / 32);

  var target = { x: 0.5, y: 0.3 }, eye = { x: 0.5, y: 0.3 }, lastMove = 0, nextGlance = 0, nextBlink = performance.now() + 2500, blinkEnd = 0, timer = null, shown = '';

  function dot(x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color; c.fill(); }
  function box(x, y, w, h, r, color) { c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = color; c.fill(); }
  // pose: 'sleep0' | 'sleep1' | 'blink' | 'open'
  function paint(pose, ex, ey) {
    var key = [pose, ex, ey, dark.matches].join();
    if (key === shown) return;                       // só troca o ícone quando o desenho muda
    shown = key;
    var ink = dark.matches ? '#F5F5F4' : '#1C1917', paper = dark.matches ? '#1C1917' : '#FFFFFF';
    c.clearRect(0, 0, 32, 32);
    box(2, 3, 28, 27, 8, ink);
    if (pose.indexOf('sleep') === 0) {
      c.strokeStyle = paper; c.lineWidth = 2.2; c.lineCap = 'round';
      [10, 22].forEach(function (x) { c.beginPath(); c.arc(x, 16, 3.2, 0.3, 2.84); c.stroke(); });
      if (pose === 'sleep0') box(24, 0, 7, 7, 2, '#F2CE4B'); else box(22, 3, 7, 7, 2, '#F2CE4B');
    } else [10.5, 21.5].forEach(function (x) {
      if (pose === 'blink') return box(x - 4, 15.5, 8, 2, 1, paper);
      dot(x, 16, 4.8, paper); dot(x + ex * 2.3, 16 + ey * 2.3, 2.4, ink);
    });
    link.href = canvas.toDataURL('image/png');
  }
  function q(n) { return Math.round(n * 5) / 5; }
  function awake() {
    var now = performance.now();
    if (now - lastMove > 4000 && now > nextGlance) {  // sem cursor: olha em volta de vez em quando
      var a = Math.random() * Math.PI * 2; target = { x: Math.cos(a) * 0.8, y: Math.sin(a) * 0.5 };
      nextGlance = now + 2500 + Math.random() * 3000;
    }
    if (now > nextBlink) { blinkEnd = now + 160; nextBlink = now + 3000 + Math.random() * 3500; }
    eye.x += (target.x - eye.x) * 0.45; eye.y += (target.y - eye.y) * 0.45;
    if (now < blinkEnd) paint('blink', 0, 0); else paint('open', q(eye.x), q(eye.y));
  }
  var z = 0;
  function asleep() { paint('sleep' + (z++ % 2), 0, 0); }
  function start() {
    clearInterval(timer); timer = null; shown = '';
    if (still.matches || touch.matches) { link.href = STILL; return; }
    if (document.hidden) { asleep(); timer = setInterval(asleep, 1500); }
    else { awake(); timer = setInterval(awake, FRAME); }
  }
  window.addEventListener('pointermove', function (e) {
    var x = (e.clientX / innerWidth - 0.5) * 2.4, y = (e.clientY / innerHeight - 0.5) * 2.4, l = Math.max(1, Math.hypot(x, y));
    target = { x: x / l, y: y / l }; lastMove = performance.now();
  }, { passive: true, capture: true });
  document.addEventListener('visibilitychange', start);
  [still, touch, dark].forEach(function (m) { if (m.addEventListener) m.addEventListener('change', start); });
  start();
})();
