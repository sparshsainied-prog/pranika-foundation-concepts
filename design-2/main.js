(function () {
  'use strict';
  var root = document.documentElement;
  var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Give: choosing a gift shows a preview line. Nothing is sent. */
  var giveForm = document.getElementById('give-form');
  var giveOut = document.getElementById('give-out');
  if (giveForm && giveOut) {
    giveForm.addEventListener('submit', function (e) { e.preventDefault(); });
    giveForm.addEventListener('change', function (e) {
      var t = e.target;
      if (!t || t.name !== 'gift') return;
      giveOut.textContent = '';
      var b = document.createElement('b');
      b.textContent = t.value + ', ' + t.dataset.price + ' ' + t.dataset.unit + '.';
      giveOut.appendChild(b);
      giveOut.appendChild(document.createTextNode(' This is a preview. No payment is taken.'));
    });
  }

  /* Volunteer: preview only. */
  var volForm = document.getElementById('vol-form');
  var volOut = document.getElementById('vol-out');
  if (volForm && volOut) {
    volForm.addEventListener('submit', function (e) {
      e.preventDefault();
      volOut.hidden = false;
    });
  }

  if (still) return;

  /* Photos uncover once as they arrive. */
  if ('IntersectionObserver' in window) {
    root.classList.add('js');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -12% 0px' });
    document.querySelectorAll('.ph').forEach(function (el) { io.observe(el); });
  }

  /* The lamp row. Native scroll drives it; one flame lights the next. */
  var sec = document.querySelector('.lamps');
  if (!sec || !window.CSS || !CSS.supports('position', 'sticky')) return;
  var row = sec.querySelector('.row');
  var lamps = [].slice.call(sec.querySelectorAll('.lamp'));
  var caps = lamps.map(function (l) { return l.querySelector('.cap'); });
  var ember = sec.querySelector('.ember');
  var warm = sec.querySelector('.warm');
  var finale = sec.querySelector('.finale');
  var N = lamps.length;
  root.classList.add('js-lamps');

  var S = 0, artX = 0, artY = 0, artW = 0, artH = 0, kEnd = 1, vh = 1, ticking = false;

  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
  function smooth(t) { return t * t * (3 - 2 * t); }

  function measure() {
    var art = lamps[0].querySelector('.lamp-art');
    S = lamps[0].offsetWidth;
    artX = lamps[0].offsetLeft + art.offsetLeft;
    artY = art.offsetTop;
    artW = art.offsetWidth;
    artH = art.offsetHeight;
    vh = window.innerHeight;
    kEnd = Math.min(1, (window.innerWidth * 0.94) / (S * N));
    ember.style.width = artW + 'px';
    ember.style.height = artH + 'px';
    update();
  }

  function update() {
    ticking = false;
    var r = sec.getBoundingClientRect();
    var total = sec.offsetHeight - vh;
    if (total <= 0) return;
    var p = clamp(-r.top / total);

    var steps = N - 1;            /* three hand-overs */
    var panEnd = 0.76;            /* then the row pulls back to show all four */
    var tp = Math.min(p / (panEnd / steps), steps);
    var i = Math.min(Math.floor(tp), steps - 1);
    var t = tp - i;               /* 0..1 inside this hand-over */

    var lit = [];
    for (var j = 0; j < N; j++) lit[j] = j <= i ? 1 : 0;
    lit[i + 1] = smooth(clamp((t - 0.66) / 0.22));

    var focus = i + ease(clamp(t / 0.8));
    var u = ease(clamp((t - 0.1) / 0.58));
    var emberOn = t > 0.08 && t < 0.86 ? Math.min(clamp((t - 0.08) / 0.08), 1 - smooth(clamp((t - 0.68) / 0.16))) : 0;

    var q = ease(clamp((p - 0.8) / 0.17));
    focus = focus + (((N - 1) / 2) - focus) * q;
    var k = 1 + (kEnd - 1) * q;

    var ox = (focus + 0.5) * S;
    var oy = artY + artH * 0.62;
    row.style.transformOrigin = ox + 'px ' + oy + 'px';
    row.style.transform = 'translate3d(' + (-ox) + 'px,0,0) scale(' + k + ')';

    var sum = 0;
    for (j = 0; j < N; j++) {
      lamps[j].style.setProperty('--lit', lit[j].toFixed(3));
      caps[j].style.opacity = (lit[j] * (1 - clamp(q * 2.2))).toFixed(3);
      sum += lit[j];
    }
    warm.style.opacity = (((sum - 1) / (N - 1)) * 0.86 + q * 0.14).toFixed(3);
    finale.style.opacity = clamp((q - 0.45) / 0.5).toFixed(3);

    /* the travelling flame: rises off one wick, arcs over, settles on the next */
    var ex = artX + (i + u) * S - ox;
    var ey = artY - Math.sin(Math.PI * u) * artH * 0.34;
    ember.style.opacity = emberOn.toFixed(3);
    ember.style.transform = 'translate3d(' + ex + 'px,' + ey + 'px,0) rotate(' + (Math.sin(Math.PI * u) * -7) + 'deg) scale(' + (0.72 + 0.1 * Math.sin(Math.PI * u)) + ')';
  }

  function onScroll() {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }

  ember.style.transformOrigin = '89.3% 43%';
  measure();
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', measure);
  window.addEventListener('load', measure);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
})();
