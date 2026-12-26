(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const root = document.documentElement;
  const body = document.body;

  requestAnimationFrame(() => body.classList.add('is-ready'));

  /* ---------- pause / play all looping motion ---------- */
  const toggle = document.querySelector('.motion-toggle');
  const setCalm = (on) => {
    root.classList.toggle('calm', on);
    toggle.setAttribute('aria-pressed', String(on));
    toggle.setAttribute('aria-label', on ? 'Play animations' : 'Pause animations');
    try { localStorage.setItem('calm', on ? '1' : '0'); } catch (_) { /* storage blocked */ }
  };
  let stored = null;
  try { stored = localStorage.getItem('calm'); } catch (_) { /* storage blocked */ }
  if (stored === '1') setCalm(true);
  toggle.addEventListener('click', () => setCalm(!root.classList.contains('calm')));
  // Remove the intro curtain once its stripes have slid away.
  const curtain = document.querySelector('.curtain');
  if (curtain) setTimeout(() => curtain.remove(), reduce ? 0 : 1400);

  /* ---------- reveal on scroll ---------- */
  document.querySelectorAll('.cloud li').forEach((li, k) => li.style.setProperty('--k', k));
  const revealables = document.querySelectorAll('[data-reveal], .lang, .cloud');
  if ('IntersectionObserver' in window && !reduce) {
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    revealables.forEach((el) => io.observe(el));
  } else {
    revealables.forEach((el) => el.classList.add('in'));
  }

  /* ---------- counters ---------- */
  const counters = document.querySelectorAll('[data-count]');
  const fmt = (v, dec) => v.toFixed(dec);
  const runCounter = (el) => {
    const target = parseFloat(el.dataset.count);
    const dec = parseInt(el.dataset.dec || '0', 10);
    if (reduce) { el.textContent = fmt(target, dec); return; }
    const dur = 1400;
    const t0 = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      const eased = 1 - Math.pow(1 - p, 4);
      el.textContent = fmt(target * eased, dec);
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  if ('IntersectionObserver' in window) {
    const cio = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) { runCounter(e.target); cio.unobserve(e.target); }
      }
    }, { threshold: 0.6 });
    counters.forEach((el) => { if (!reduce) el.textContent = fmt(0, parseInt(el.dataset.dec || '0', 10)); cio.observe(el); });
  }

  /* ---------- scroll-driven effects ---------- */
  const bar = document.querySelector('.progress i');
  const bigword = document.querySelector('.bigword span');
  const workHead = document.querySelector('.work__head');
  const cards = Array.from(document.querySelectorAll('.card'));
  const nav = document.querySelector('.nav');
  const themed = Array.from(document.querySelectorAll('[data-bg]'));
  const meta = document.querySelector('meta[name="theme-color"]');
  const stackMQ = matchMedia('(min-width: 1101px)');

  const isDark = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.299 * r + 0.587 * g + 0.114 * b) < 140;
  };
  let currentBg = '';

  let ticking = false;
  const update = () => {
    ticking = false;
    const vh = innerHeight;
    const max = root.scrollHeight - vh;
    if (bar) bar.style.setProperty('--p', max > 0 ? (scrollY / max).toFixed(4) : 0);

    // Nav takes the colour of the section under it.
    const navH = nav.offsetHeight;
    for (const s of themed) {
      const r = s.getBoundingClientRect();
      if (r.top <= navH && r.bottom > navH) {
        const bg = s.dataset.bg;
        if (bg !== currentBg) {
          currentBg = bg;
          nav.style.setProperty('--navbg', bg);
          nav.classList.toggle('nav--dark', isDark(bg));
          if (meta) meta.setAttribute('content', bg);
        }
        break;
      }
    }

    if (reduce) return;

    if (bigword && workHead) {
      const r = workHead.getBoundingClientRect();
      const p = (vh - r.top) / (vh + r.height);
      bigword.style.setProperty('--x', `${(-p * 30).toFixed(2)}%`);
    }

    // Stacked cards: each card shrinks and dims as the next one slides over it.
    const stacking = stackMQ.matches;
    for (let i = 0; i < cards.length; i++) {
      const c = cards[i];
      const r = c.getBoundingClientRect();
      if (stacking && i < cards.length - 1) {
        const next = cards[i + 1].getBoundingClientRect();
        const h = c.offsetHeight;
        const p = Math.min(1, Math.max(0, (r.top + h - next.top) / h));
        c.style.setProperty('--s', (1 - p * 0.07).toFixed(4));
        c.style.setProperty('--o', (p * 0.55).toFixed(3));
      } else {
        c.style.setProperty('--s', 1);
        c.style.setProperty('--o', 0);
      }
      // Screenshot parallax while the card travels into view.
      if (r.top < vh && r.bottom > 0) {
        const d = (r.top + r.height / 2 - vh / 2) / vh;
        c.style.setProperty('--py', `${(d * 40).toFixed(1)}px`);
        c.style.setProperty('--py2', `${(d * -30).toFixed(1)}px`);
      }
    }
  };
  const onScroll = () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', onScroll);
  update();

  if (reduce) return;

  /* ---------- custom cursor ---------- */
  if (finePointer) {
    const cursor = document.querySelector('.cursor');
    const dot = cursor.querySelector('.cursor__dot');
    const ring = cursor.querySelector('.cursor__ring');
    const label = cursor.querySelector('.cursor__label');
    let mx = innerWidth / 2, my = innerHeight / 2, rx = mx, ry = my;
    addEventListener('pointermove', (e) => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
      const t = e.target instanceof Element ? e.target : null;
      if (!t) return;
      const labelled = t.closest('[data-cursor]');
      const linky = t.closest('a, button');
      cursor.classList.toggle('is-label', !!labelled);
      cursor.classList.toggle('is-link', !labelled && !!linky);
      if (labelled) label.textContent = labelled.dataset.cursor;
      const dark = t.closest('.card--dark') || (t.closest('.work, .stack-sec, .closing__marquee') && !t.closest('.card:not(.card--dark)'));
      cursor.classList.toggle('is-dark', !!dark);
    }, { passive: true });
    document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
    document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
    const loop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.transform = `translate(${rx.toFixed(1)}px, ${ry.toFixed(1)}px)`;
      requestAnimationFrame(loop);
    };
    loop();

    /* ---------- magnetic buttons ---------- */
    document.querySelectorAll('.magnetic').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = e.clientX - (r.left + r.width / 2);
        const y = e.clientY - (r.top + r.height / 2);
        el.style.transform = `translate(${(x * 0.25).toFixed(1)}px, ${(y * 0.35).toFixed(1)}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });

    /* ---------- tilting lab tiles with colour flood from the pointer ---------- */
    document.querySelectorAll('.tile__link').forEach((el) => {
      el.addEventListener('pointerenter', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
      });
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', `${(px * 10).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(-py * 10).toFixed(2)}deg`);
      });
      el.addEventListener('pointerleave', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', `${e.clientX - r.left}px`);
        el.style.setProperty('--my', `${e.clientY - r.top}px`);
        el.style.setProperty('--rx', '0deg');
        el.style.setProperty('--ry', '0deg');
      });
    });
  }
})();

// Looping recordings: play only on screen, and stop for the pause button and for reduced motion.
(() => {
  const vids = document.querySelectorAll('video[data-autoplay]');
  if (!vids.length || !('IntersectionObserver' in window)) return;
  const root = document.documentElement;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const seen = new Set();
  const sync = () => vids.forEach((v) => {
    if (seen.has(v) && !reduce.matches && !root.classList.contains('calm')) v.play().catch(() => { /* the poster stays */ });
    else v.pause();
  });
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    sync();
  }, { threshold: 0.2 });
  vids.forEach((v) => io.observe(v));
  reduce.addEventListener('change', sync);
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
