// Live dot-matrix clock for the Dot Standby card, echoing the app's own clock face.
// Digits change in a staggered diagonal wave, like the app does.
(() => {
  const FONT = {
    0: ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
    1: ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
    2: ['01110', '10001', '00001', '00010', '00100', '01000', '11111'],
    3: ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
    4: ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
    5: ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
    6: ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
    7: ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
    8: ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
    9: ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  };
  window.DOT_FONT = FONT;

  const pad = (n) => String(n).padStart(2, '0');
  const nowDigits = () => { const d = new Date(); return pad(d.getHours()) + pad(d.getMinutes()); };

  const build = (el) => {
    el.textContent = '';
    const digits = [];
    for (let k = 0; k < 4; k++) {
      if (k === 2) {
        const colon = document.createElement('span');
        colon.className = 'dc-colon';
        colon.append(document.createElement('i'), document.createElement('i'));
        el.append(colon);
      }
      const dg = document.createElement('span');
      dg.className = 'dc-digit';
      dg.style.setProperty('--k', k);
      const dots = [];
      for (let r = 0; r < 7; r++) for (let c = 0; c < 5; c++) {
        const i = document.createElement('i');
        i.style.setProperty('--d', r + c);
        dg.append(i);
        dots.push(i);
      }
      el.append(dg);
      digits.push(dots);
    }
    return digits;
  };

  const render = (digits, str) => {
    digits.forEach((dots, k) => {
      const rows = FONT[str[k]];
      dots.forEach((dot, idx) => dot.classList.toggle('on', rows[Math.floor(idx / 5)][idx % 5] === '1'));
    });
  };

  const clocks = Array.from(document.querySelectorAll('[data-dotclock]')).map((el) => ({ el, digits: build(el), shown: '' }));
  const dates = document.querySelectorAll('[data-dotdate]');
  const fmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
  const tick = () => {
    const s = nowDigits();
    clocks.forEach((c) => { if (c.shown !== s) { render(c.digits, s); c.shown = s; } });
    const d = fmt.format(new Date());
    dates.forEach((el) => { if (el.textContent !== d) el.textContent = d; });
  };
  if (clocks.length || dates.length) { tick(); setInterval(tick, 1000); }
})();
