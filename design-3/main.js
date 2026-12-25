/* Pranika Foundation, design 3: Copybook.
   One ink line, drawn by the scroll. The path is worked out from where the
   words really are, so phones and wide screens each get their own route.
   The line stays in the margin and only leaves it to mark something. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const book = $('.book'), ink = $('#ink'), group = $('#ink-pieces');
  const penS = $('#pen-small'), penB = $('#pen-big');
  const letter = $('#letter'), stage = $('.letter__stage'), air = $('.letter__air'), lsvg = $('.letter__svg');
  const strokes = [1, 2, 3].map(n => $('#pa-' + n));
  const steps = $$('.letter__steps li');
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const n1 = v => Math.round(v * 10) / 10;
  const P = (...a) => a.map(n1).join(' ');

  let pieces = [], starts = [], total = 0, cur = 0, raf = 0, started = false;
  let G = {};                       // geometry of this build
  const TIP = 0.6;                  // the pen tip rides at 60% of the screen height

  /* ---------- path pieces ---------- */
  function lane(y0, y1) {
    const { L, amp } = G;
    const wob = y => Math.sin(y * 0.011) * amp + Math.sin(y * 0.0047 + 1.3) * amp * 0.6;
    const n = Math.max(1, Math.round((y1 - y0) / 140));
    let d = `M${P(L, y0)}`, px = L, py = y0;
    for (let i = 1; i <= n; i++) {
      const y = y0 + (y1 - y0) * i / n, x = i === n ? L : L + wob(y), h = (y - py) * 0.4;
      d += `C${P(px, py + h, x, y - h, x, y)}`; px = x; py = y;
    }
    return d;
  }
  const shapes = {
    // double underline, out and back
    underline(r, yA, yB, fromStart) {
      const { L } = G, y = r.base + 5, m = (r.l + r.r) / 2;
      const lead = fromStart ? `M${P(r.l - 2, y + 1)}` : `M${P(L, yA)}C${P(L, (yA + y) / 2 + 8, L + 6, y, r.l - 2, y + 1)}`;
      return lead + `Q${P(m, y - 2.5, r.r + 8, y)}C${P(r.r + 19, y + .5, r.r + 17, y + 6.5, r.r + 4, y + 6)}` +
        `Q${P(m, y + 8.5, r.l + 10, y + 6.5)}C${P(L + 14, y + 7, L, y + 14, L, yB)}`;
    },
    // a small loop in the margin
    curl(r, yA, yB) {
      const { L, k } = G, y = r.cy;
      return `M${P(L, yA)}C${P(L, y - 6, L + 12 * k, y + 8 * k, L + 12 * k, y - 3 * k)}` +
        `C${P(L + 12 * k, y - 13 * k, L - 8 * k, y - 12 * k, L - 7 * k, y - 1)}C${P(L - 6 * k, y + 9 * k, L, y + 10 * k, L, yB)}`;
    },
    // a ring round a price, drawn the way a hand does it: not quite closed
    circle(r, yA, yB) {
      const { L } = G, cx = (r.l + r.r) / 2, cy = r.cy, rx = r.w / 2 + 13, ry = Math.min(r.h / 2 + 3, 44);
      const tilt = -5 * Math.PI / 180, pt = (deg, grow) => {
        const a = deg * Math.PI / 180, x = Math.cos(a) * rx * grow, y = Math.sin(a) * ry * grow;
        return [cx + x * Math.cos(tilt) - y * Math.sin(tilt), cy + x * Math.sin(tilt) + y * Math.cos(tilt)];
      };
      const a0 = 158, sweep = 396, s = pt(a0, 1);
      let d = `M${P(L, yA)}C${P(L, cy + ry * .95, s[0] - 12, s[1] + 26, s[0], s[1])}`;
      for (let a = 6; a <= sweep; a += 6) d += `L${P(...pt(a0 + a, 1 + 0.075 * a / sweep))}`;
      const e = pt(a0 + sweep, 1.075);
      return d + `C${P(e[0] - 3, e[1] - 16, L + 3, e[1] - 12, L, e[1] + 14)}L${P(L, yB)}`;
    },
    // a tick in the margin
    tick(r, yA, yB) {
      const { L } = G, k = Math.min(G.k, 1.2), y = r.cy;
      // short leg down, long leg up, back along the long leg, then on down the margin
      return `M${P(L, yA)}C${P(L, y - 14 * k, L - 7 * k, y - 11 * k, L - 7 * k, y - 1 * k)}L${P(L, y + 9 * k)}` +
        `Q${P(L + 7 * k, y - 5 * k, L + 18 * k, y - 15 * k)}Q${P(L + 7 * k, y - 5 * k, L, y + 9 * k)}L${P(L, yB)}`;
    },
    // the last mark: one underline and a small flick, then the pen stops
    end(r, yA) {
      const { L } = G, y = r.base + 6, m = (r.l + r.r) / 2;
      return `M${P(L, yA)}C${P(L, y - 4, L + 8, y, r.l - 4, y + 1)}Q${P(m, y - 3, r.r + 10, y - 1)}` +
        `C${P(r.r + 24, y, r.r + 30, y - 9, r.r + 22, y - 13)}`;
    }
  };
  const span = {                    // how much scroll each mark takes, above and below its middle
    underline: [44, 52], curl: [26, 28], circle: [0, 0], tick: [24, 24], end: [46, 30]
  };

  function add(d, t0, t1, o = {}) {
    let el = o.el;
    if (!el) {
      el = document.createElementNS(NS, 'path');
      el.setAttribute('d', d);
      el.setAttribute('class', o.air ? 'ink-air' : 'ink-line');
      if (o.air) el.setAttribute('fill', 'none');
      (o.stage ? G.airGroup : group).appendChild(el);
    }
    const unit = o.unit || 1, len = el.getTotalLength() * unit;
    if (!o.air) { el.style.strokeDasharray = `${len / unit + 1} ${len / unit + 1}`; }
    pieces.push({ el, len, unit, t0, t1, drawn: -1, ...o });
  }

  /* ---------- build the whole line ---------- */
  function build() {
    const br = book.getBoundingClientRect(), W = book.clientWidth, H = book.offsetHeight;
    const css = getComputedStyle(document.documentElement);
    const mx = parseFloat(css.getPropertyValue('--mx')), cx = parseFloat(css.getPropertyValue('--cx'));
    const phone = W < 700, desk = W >= 1000, vh = window.innerHeight;
    G = { W, H, phone, vh, L: phone ? mx / 2 : desk ? mx - 54 : mx - 40, amp: phone ? 2.4 : desk ? 8 : 5, k: phone ? 1 : desk ? 1.5 : 1.2 };
    ink.setAttribute('viewBox', `0 0 ${W} ${H}`);
    ink.setAttribute('preserveAspectRatio', 'none');
    group.textContent = '';
    $$('.ink-line,.ink-air', air).forEach(e => e.remove());
    let ag = $('#air-pieces', air);
    if (!ag) { ag = document.createElementNS(NS, 'g'); ag.id = 'air-pieces'; air.insertBefore(ag, air.firstChild); }
    ag.textContent = ''; G.airGroup = ag;
    pieces = [];

    const rect = el => {
      const r = el.getBoundingClientRect();
      const probe = document.createElement('span');
      probe.style.cssText = 'display:inline-block;width:0;height:0';
      el.appendChild(probe);
      const base = probe.getBoundingClientRect().bottom - br.top; probe.remove();
      return { l: r.left - br.left, r: r.right - br.left, t: r.top - br.top, b: r.bottom - br.top, w: r.width, h: r.height, cy: (r.top + r.bottom) / 2 - br.top, base };
    };

    const marks = $$('[data-ink]', book);
    let y = 0, begun = false, ended = false;

    for (const el of marks) {
      if (ended) break;
      const type = el.dataset.ink;

      if (type === 'letter') {
        const S = letter.getBoundingClientRect().top - br.top, Hs = letter.offsetHeight, sh = stage.offsetHeight;
        add(lane(y, S), y, S);
        const sr = stage.getBoundingClientRect(), lr = lsvg.getBoundingClientRect();
        const lx = lr.left - sr.left, ly = lr.top - sr.top, u = lr.width / 100, L = G.L;
        const X = v => lx + v * u, Y = v => ly + v * u;
        G.letter = { lx, ly, u };
        if (still.matches || Hs - sh < 80) {            // no hold: the letter is simply there
          add(`M${P(L, 0)}L${P(L, sh)}`, S, S + sh, { stage: true });
          strokes.forEach(s => { s.style.strokeDasharray = 'none'; s.style.strokeDashoffset = 0; });
          G.noHold = true;
        } else {
          const hold = Hs - sh, T0 = S + TIP * vh, yD = Y(20), at = f => T0 + hold * f;
          const st = (i, a, b) => add('', at(a), at(b), { el: strokes[i], unit: u, stage: true, letter: true, step: i });
          const fly = (d, a, b) => add(d, at(a), at(b), { stage: true, air: true });
          add(`M${P(L, 0)}C${P(L - 2, yD * .4, L + 2, yD * .7, L, yD)}`, S, T0, { stage: true, grow: 1 });
          fly(`M${P(L, yD)}Q${P((L + X(32)) / 2, yD - 26, X(32), Y(20))}`, 0, .06);
          st(0, .06, .40);
          fly(`M${P(X(70), Y(42))}Q${P(X(78), Y(31), X(70), Y(20))}`, .40, .46);
          st(1, .46, .68);
          fly(`M${P(X(70), Y(80))}Q${P(X(34), Y(66), X(13), Y(20))}`, .68, .74);
          st(2, .74, .93);
          fly(`M${P(X(89), Y(20))}Q${P((L + X(89)) / 2, yD - 46, L, yD)}`, .93, 1);
          add(`M${P(L, yD)}C${P(L + 2, yD + (sh - yD) * .3, L - 2, yD + (sh - yD) * .7, L, sh)}`, at(1), S + Hs, { stage: true, grow: -1 });
          G.noHold = false;
        }
        y = S + Hs; begun = true;
        continue;
      }

      const r = rect(el);
      if (type === 'start') {
        const yB = r.base + 62;
        add(shapes.underline(r, 0, yB, true), -yB, yB, { snap: true });   // drawn as the page opens
        y = yB; begun = true; continue;
      }
      if (!begun) continue;
      if (type !== 'circle' && type !== 'tick' && type !== 'curl' && r.l > cx + 40) continue;   // not beside the margin: leave it alone
      let mid = (type === 'underline' || type === 'end') ? r.base + 5 : r.cy, a = span[type][0], b = span[type][1];
      if (type === 'circle') { a = r.h / 2 + 40; b = r.h / 2 + 34; }
      if (type === 'curl') { a *= G.k; b *= G.k; }
      let yA = mid - a, yB = mid + b;
      if (yA < y + 4) { if (type === 'curl') continue; yA = y + 4; }
      add(lane(y, yA), y, yA);
      add(shapes[type](r, yA, yB), yA, yB, { snap: true, last: type === 'end' });
      y = yB;
      if (type === 'end') ended = true;
    }

    starts = []; total = 0;
    for (const p of pieces) { starts.push(total); total += p.len; }
    cur = still.matches ? total : clamp(cur, 0, total);
  }

  /* ---------- scroll to length ---------- */
  function wanted() {
    if (still.matches) return total;
    const T = window.scrollY + window.innerHeight * TIP - (book.getBoundingClientRect().top + window.scrollY);
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i];
      if (T >= p.t1) continue;
      if (T <= p.t0) return starts[i];
      let f = (T - p.t0) / (p.t1 - p.t0);
      if (p.snap) f = f > 0.25 ? 1 : 0;       // marks finish themselves, so the pen never rests on a word
      return starts[i] + f * p.len;
    }
    return total;
  }

  function place(pen, x, y, rot, s) { pen.setAttribute('transform', `translate(${n1(x)} ${n1(y)}) rotate(${rot}) scale(${s})`); }

  function render() {
    let at = 0;
    for (let i = 0; i < pieces.length; i++) {
      const p = pieces[i], d = clamp(cur - starts[i], 0, p.len);
      if (cur >= starts[i]) at = i;
      if (d === p.drawn) continue;
      p.drawn = d;
      if (!p.air) {
        p.el.style.strokeDashoffset = (p.len - d) / p.unit + (d >= p.len ? 0 : 0.5);
        p.el.style.visibility = d > 0.4 ? 'visible' : 'hidden';
      }
    }
    if (still.matches) return;
    const p = pieces[at]; if (!p) return;
    const d = clamp(cur - starts[at], 0, p.len), pt = p.el.getPointAtLength(d / p.unit);
    const small = G.phone ? 0.3 : G.W >= 1000 ? 0.44 : 0.36, rotS = G.phone ? 9 : 18;
    if (p.stage) {
      const sh = stage.offsetHeight, big = clamp(sh * 0.4, 170, G.W >= 1000 ? 320 : 250) / 302, rotB = G.W >= 1000 ? 26 : 34;
      let x = pt.x, y = pt.y, f = 1;
      if (p.letter) { x = G.letter.lx + pt.x * G.letter.u; y = G.letter.ly + pt.y * G.letter.u; }
      if (p.grow === 1) f = d / p.len; else if (p.grow === -1) f = 1 - d / p.len;
      f = f * f * (3 - 2 * f);
      place(penB, x, y, rotS + (rotB - rotS) * f, small + (big - small) * f);
      penB.classList.toggle('is-air', !!p.air);
      penB.classList.remove('is-off'); penS.classList.add('is-off');
    } else {
      place(penS, pt.x, pt.y, rotS, small);
      penS.classList.toggle('is-off', cur >= total - 1);
      penB.classList.add('is-off');
    }
    // the three captions follow the three strokes
    let now = -1;
    for (const q of pieces) if (q.letter && q.drawn > 1) now = q.step;
    steps.forEach((li, i) => { li.classList.toggle('on', i <= now); li.classList.toggle('now', i === now); });
    const last = pieces.find(q => q.letter && q.step === 2);
    letter.classList.toggle('is-done', G.noHold || (last && last.drawn >= last.len - 1));
  }

  function tick() {
    raf = 0;
    const want = wanted(), gap = want - cur;
    if (Math.abs(gap) < 0.6) cur = want;
    else cur += gap * 0.17;
    render();
    if (cur !== want) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };

  function rebuild(jump) {
    build();
    if (still.matches) { steps.forEach(li => li.classList.add('on')); letter.classList.add('is-done'); }
    if (jump || window.scrollY > 40) cur = wanted();
    if (!started) { started = true; if (window.scrollY <= 40 && !still.matches) cur = 0; }
    render(); kick();
  }

  letter.dataset.ink = 'letter';
  rebuild(false);
  addEventListener('scroll', kick, { passive: true });
  let rt = 0, lastW = book.clientWidth, lastH = innerHeight;
  const onSize = () => { clearTimeout(rt); rt = setTimeout(() => rebuild(true), 140); };
  if ('ResizeObserver' in window) new ResizeObserver(onSize).observe(book);
  addEventListener('resize', () => { if (book.clientWidth !== lastW || Math.abs(innerHeight - lastH) > 120) { lastW = book.clientWidth; lastH = innerHeight; onSize(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => rebuild(true));
  addEventListener('load', () => rebuild(true));
  still.addEventListener('change', () => rebuild(true));

  /* ---------- supply list: a preview only, nothing is sent ---------- */
  const give = $('#give-form'), nameEl = $('#slip-name'), amt = $('#slip-amt'), btn = $('#slip-btn'), note = $('#slip-note');
  const PREVIEW = 'This is a preview. No payment is taken.';
  give.addEventListener('change', () => {
    const c = give.querySelector('input:checked'); if (!c) return;
    nameEl.textContent = c.dataset.name; amt.textContent = '₹' + c.value;
    btn.innerHTML = 'Donate <span class="hand">₹' + c.value + '</span>';
    note.textContent = PREVIEW;
    rebuild(true);
  });
  give.addEventListener('submit', e => {
    e.preventDefault();
    note.innerHTML = '<strong>' + PREVIEW + '</strong> To ask about giving, <a href="https://wa.me/917876361971">message the Foundation on WhatsApp</a>.';
  });

  /* ---------- volunteer form: a preview only, nothing is sent or stored ---------- */
  const vol = $('#vol-form'), msg = $('#vol-msg');
  vol.addEventListener('submit', e => { e.preventDefault(); msg.hidden = false; msg.focus && msg.setAttribute('tabindex', '-1'); msg.focus(); });
})();
