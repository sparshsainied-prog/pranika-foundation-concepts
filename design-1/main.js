(function () {
  'use strict';

  /* ---------- The thaali that fills ---------- */
  var sec = document.querySelector('.fill');
  var stage = sec && sec.querySelector('.fill__stage');
  var mq = window.matchMedia('(prefers-reduced-motion: reduce)');

  if (sec && stage) {
    var q = function (s) { return sec.querySelector(s); };
    var ra = q('.dish--roti-a'), rb = q('.dish--roti-b'), dal = q('.dish--dal'),
        rice = q('.dish--rice'), sab = q('.dish--sabzi'), tag = q('.tag');
    var all = [ra, rb, dal, rice, sab, tag];
    var steps = [].slice.call(sec.querySelectorAll('[data-step]'));
    var live = false, target = 0, cur = 0, raf = 0, shown = -1;

    var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
    var seg = function (p, a, b) { return clamp((p - a) / (b - a)); };
    var out = function (t) { return 1 - Math.pow(1 - t, 3); };
    var back = function (t) { var u = t - 1; return 1 + 2.6 * u * u * u + 1.6 * u * u; };

    var render = function (p) {
      var t, e;
      /* rotis are tossed on from the left */
      t = seg(p, 0.02, 0.13); e = out(t);
      ra.style.opacity = clamp(t * 6);
      ra.style.transform = 'translate3d(' + (-58 * (1 - e)) + '%,' + (-16 * (1 - e)) + '%,0) rotate(' + (-80 * (1 - e)) + 'deg) scale(' + (1 + 0.14 * (1 - e)) + ')';
      t = seg(p, 0.09, 0.20); e = out(t);
      rb.style.opacity = clamp(t * 6);
      rb.style.transform = 'translate3d(' + (-58 * (1 - e)) + '%,' + (14 * (1 - e)) + '%,0) rotate(' + (70 * (1 - e)) + 'deg) scale(' + (1 + 0.14 * (1 - e)) + ')';
      /* dal is poured and spreads */
      t = seg(p, 0.22, 0.37); e = out(t);
      dal.style.opacity = clamp(t * 8);
      var r = (2 + 40 * e).toFixed(2);
      dal.style.clipPath = dal.style.webkitClipPath = 'circle(' + r + '% at 60% 27%)';
      /* rice and sabzi are set down from above */
      t = seg(p, 0.40, 0.53); e = out(t);
      rice.style.opacity = clamp(t * 4);
      rice.style.transform = 'translate3d(0,' + (-5 * (1 - e)) + '%,0) scale(' + (1 + 0.45 * (1 - e)) + ')';
      t = seg(p, 0.57, 0.70); e = out(t);
      sab.style.opacity = clamp(t * 4);
      sab.style.transform = 'translate3d(' + (4 * (1 - e)) + '%,' + (-4 * (1 - e)) + '%,0) rotate(' + (24 * (1 - e)) + 'deg) scale(' + (1 + 0.45 * (1 - e)) + ')';
      /* the price lands last */
      t = seg(p, 0.76, 0.86); e = t <= 0 ? 0 : back(t);
      tag.style.opacity = clamp(t * 5);
      tag.style.transform = 'rotate(' + (-8 - 30 * (1 - e)) + 'deg) scale(' + Math.max(0, e) + ')';

      var s = p < 0.02 ? 0 : p < 0.22 ? 1 : p < 0.40 ? 2 : p < 0.57 ? 3 : p < 0.75 ? 4 : 5;
      if (s !== shown) {
        shown = s;
        steps.forEach(function (el) { el.classList.toggle('is-on', +el.getAttribute('data-step') === s); });
      }
    };

    var measure = function () {
      var total = sec.offsetHeight - stage.offsetHeight;
      target = total > 0 ? clamp(-sec.getBoundingClientRect().top / total) : 1;
    };

    var tick = function () {
      raf = 0;
      var d = target - cur;
      if (Math.abs(d) < 0.0008) { cur = target; } else { cur += d * 0.18; raf = requestAnimationFrame(tick); }
      render(cur);
    };

    var onScroll = function () {
      if (!live) { return; }
      measure();
      if (!raf) { raf = requestAnimationFrame(tick); }
    };

    var start = function () {
      live = true;
      sec.classList.add('fill--live');
      measure(); cur = target; shown = -1; render(cur);
    };
    var stop = function () {
      live = false;
      sec.classList.remove('fill--live');
      if (raf) { cancelAnimationFrame(raf); raf = 0; }
      all.forEach(function (el) { el.removeAttribute('style'); });
      steps.forEach(function (el) { el.classList.remove('is-on'); });
    };
    var sync = function () { if (mq.matches) { stop(); } else { start(); } };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    if (mq.addEventListener) { mq.addEventListener('change', sync); }
    sync();
  }

  /* ---------- Menu board: preview only, nothing is sent ---------- */
  var rows = [].slice.call(document.querySelectorAll('.menu__row'));
  var chit = document.getElementById('chit');
  var item = document.getElementById('chit-item');
  var amt = document.getElementById('chit-amt');

  var pick = function (row) {
    rows.forEach(function (r) { r.setAttribute('aria-pressed', r === row ? 'true' : 'false'); });
    item.textContent = row.getAttribute('data-name');
    amt.textContent = row.getAttribute('data-price') + ' ' + row.getAttribute('data-unit');
    amt.hidden = false;
    chit.classList.remove('chit--on');
    void chit.offsetWidth;
    chit.classList.add('chit--on');
  };
  rows.forEach(function (row) { row.addEventListener('click', function () { pick(row); }); });
  [].slice.call(document.querySelectorAll('[data-pick]')).forEach(function (a) {
    a.addEventListener('click', function () {
      var row = rows[+a.getAttribute('data-pick')];
      if (row) { pick(row); }
    });
  });

  /* ---------- Volunteer form: preview only, nothing is sent or stored ---------- */
  var form = document.getElementById('vol-form');
  var done = document.getElementById('vol-done');
  if (form && done) {
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      done.textContent = 'This is a design preview, so nothing was sent. ';
      var a = document.createElement('a');
      a.href = 'https://wa.me/917876361971';
      a.rel = 'noopener';
      a.textContent = 'Message us on WhatsApp instead';
      done.appendChild(a);
      done.appendChild(document.createTextNode('.'));
      done.classList.add('form__done--on');
      form.reset();
    });
  }
})();
