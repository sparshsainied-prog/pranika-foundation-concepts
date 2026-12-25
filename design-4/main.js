/* Pranika Foundation, design concept 4. No data leaves this page. */
(function () {
  'use strict';

  /* Ways to give: a preview only */
  var out = document.getElementById('give-out');
  var gifts = document.querySelectorAll('.gift');
  gifts.forEach(function (b) {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', function () {
      gifts.forEach(function (o) { o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
      out.textContent = 'You picked ' + b.dataset.name + ', ' + b.dataset.price + '. This is a preview. No payment is taken.';
    });
  });

  /* Volunteer form: nothing is sent or stored */
  var form = document.getElementById('vol-form');
  if (form) form.addEventListener('submit', function (e) {
    e.preventDefault();
    var o = document.getElementById('vol-out');
    o.hidden = false;
    o.querySelector('a').focus({ preventScroll: true });
    o.scrollIntoView({ block: 'nearest' });
  });

  /* The climb */
  var climb = document.getElementById('climb');
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!climb || still || !window.requestAnimationFrame || !(window.CSS && CSS.supports('position', 'sticky'))) return;

  var view = climb.querySelector('.climb__view');
  var hills = [].slice.call(climb.querySelectorAll('.hill'));
  var marks = [].slice.call(climb.querySelectorAll('.mk')).reverse(); /* aim 1 is on the nearest hill */
  var steps = [].slice.call(climb.querySelectorAll('.step'));
  var sun = climb.querySelector('.sun');
  var day = climb.querySelector('.sky--day');
  var glow = climb.querySelector('.glow');
  var summit = climb.querySelector('.summit');

  /* where each hill's top sits, as a share of the scene height: valley, then ridge */
  var START = [0.40, 0.35, 0.29, 0.23, 0.17];
  var END = [0.52, 0.61, 0.71, 0.82, 0.93];
  var SUN_START = 0.27; /* how far below its final place the sun starts */
  var CUTS = [0.11, 0.25, 0.39, 0.53, 0.67, 0.84]; /* intro | aims 1 to 5 | summit */

  climb.classList.add('is-live');
  var vh = 0, target = 0, cur = -1, step = -1, running = false, seen = false;

  function measure() { vh = view.clientHeight; }
  function read() {
    var r = climb.getBoundingClientRect();
    var span = r.height - window.innerHeight;
    target = span > 0 ? Math.min(1, Math.max(0, -r.top / span)) : 1;
  }
  function ease(t) { return t < .5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function draw(p) {
    var e = ease(Math.min(1, Math.max(0, (p - 0.04) / 0.86)));
    for (var i = 0; i < hills.length; i++) {
      hills[i].style.transform = 'translate3d(0,' + ((START[i] - END[i]) * (1 - e) * vh).toFixed(1) + 'px,0)';
    }
    sun.style.transform = 'translate3d(0,' + (SUN_START * (1 - e) * vh).toFixed(1) + 'px,0)';
    day.style.opacity = Math.min(1, e * 1.25).toFixed(3);
    glow.style.opacity = (Math.sin(Math.min(1, e * 1.4) * Math.PI) * 0.9).toFixed(3);
    var s = 0;
    while (s < CUTS.length && p >= CUTS[s]) s++;
    if (s !== step) {
      step = s;
      steps.forEach(function (el, i) { el.classList.toggle('is-on', i === s); });
      marks.forEach(function (m, i) { m.classList.toggle('is-on', s > i); m.classList.toggle('is-now', s === i + 1); });
      summit.classList.toggle('is-on', s === 6);
    }
  }
  function tick() {
    read();
    var d = target - cur;
    cur = Math.abs(d) < 0.0006 ? target : cur + d * 0.16;
    draw(cur);
    if (cur !== target) requestAnimationFrame(tick); else running = false;
  }
  function wake() { if (!running) { running = true; requestAnimationFrame(tick); } }

  measure(); read(); cur = target; draw(cur);
  window.addEventListener('resize', function () { measure(); wake(); });
  window.addEventListener('scroll', function () { if (seen) wake(); }, { passive: true });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (en) { seen = en[0].isIntersecting; if (seen) wake(); }, { rootMargin: '200px' }).observe(climb);
  } else { seen = true; wake(); }
})();
