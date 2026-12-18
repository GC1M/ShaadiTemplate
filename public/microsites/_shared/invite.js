// Shared invite helpers: scroll loop, reveals, countdown, scratch card, calendar, RSVP, music, haptics.
// Plain ES module, no dependencies. Each site imports what it needs.

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const ease = (t) => 1 - (1 - t) ** 3;
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const buzz = (p = 12) => navigator.vibrate?.(p);

/* ---------- one rAF loop for the page ---------- */
const subs = new Set();
(function loop(t) { subs.forEach((fn) => fn(t)); requestAnimationFrame(loop); })(0);
export const onFrame = (fn) => (subs.add(fn), () => subs.delete(fn));

/** render(p) for a tall section with a sticky child, only while on screen and when p moved. */
export function drive(section, render) {
  let last = -1;
  return onFrame(() => {
    const r = section.getBoundingClientRect(), vh = innerHeight;
    if (r.bottom < 0 || r.top > vh) return;
    const p = clamp(-r.top / Math.max(1, r.height - vh));
    if (Math.abs(p - last) < 0.00005) return;
    last = p;
    render(p);
  });
}

/* ---------- reveals: content is visible by default, JS only adds the entrance ---------- */
export function reveals(sel = '[data-reveal]') {
  const els = [...document.querySelectorAll(sel)];
  if (reduced || !('IntersectionObserver' in window)) return;
  els.forEach((el) => el.classList.add('pre'));
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove('pre'); io.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  els.forEach((el) => io.observe(el));
}

/* ---------- guest name from ?to= ---------- */
export function guest() {
  const n = new URLSearchParams(location.search).get('to');
  return n ? n.trim().slice(0, 40) : '';
}
/** The name on a guest pass the host site sends into the frame (?guest= on the couple's link); fn(name) runs once it arrives. */
export function onGuest(fn) {
  const take = (pass) => {
    const n = String(pass?.guest ?? '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    if (n) fn(n);
  };
  addEventListener('message', (e) => {
    if (e.origin !== location.origin || e.source !== parent || e.data?.type !== 'microsite-pass') return;
    take(e.data.pass);
  });
  // One that came before this script ran (fill.js keeps it).
  if (window.msPass) take(window.msPass);
}

/* ---------- the couple's own words (public/microsites/fill.js fills data-f markup, then fires microsite:content) ---------- */
/** Every piece of user text goes into the page through textContent or esc(), never raw. */
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
/** fn(content) on every fill: the sample page once, a couple's page each time the editor sends new words. */
export const live = (fn) => { document.addEventListener('microsite:content', (e) => fn(e.detail)); if (window.msContent) fn(window.msContent); };
/** fill.js start ("20270212T221400", the venue's wall time) as an ISO instant in the couple's time zone, or ''.
 *  The app sends the instant as `iso` beside each start; opened on its own, the guest's clock stands in. */
export const isoOf = (s) => {
  const c = window.msContent, hit = [c?.main, ...(c?.events || [])].find((x) => x && x.start === s && x.iso);
  if (hit) return hit.iso;
  const d = window.msDate?.(s); return d ? d.toISOString() : '';
};

/* ---------- countdown ---------- */
export function countdown(iso, els, onDone) {
  let end = new Date(iso).getTime();
  const pad = (n) => String(n).padStart(2, '0');
  const tick = () => {
    let s = Math.max(0, Math.floor((end - Date.now()) / 1000));
    els.d.textContent = Math.floor(s / 86400); s %= 86400;
    els.h.textContent = pad(Math.floor(s / 3600)); s %= 3600;
    els.m.textContent = pad(Math.floor(s / 60));
    els.s.textContent = pad(s % 60);
    if (end <= Date.now()) { clearInterval(id); onDone?.(); }
  };
  const id = setInterval(tick, 1000); tick();
  return { set(next) { end = new Date(next).getTime(); tick(); } };
}

/** A date in another calendar, e.g. 'islamic-umalqura', 'indian', 'hebrew'. Empty if unsupported. */
export function calDate(iso, calendar, locale = 'en') {
  try { return new Intl.DateTimeFormat(`${locale}-u-ca-${calendar}`, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso)); }
  catch { return ''; }
}

/* ---------- scratch card ---------- */
/** Covers `canvas` with foil drawn by paint(ctx,w,h); scratching clears it. done() at `goal` cleared. */
export function scratch(canvas, { paint, goal = 0.55, brush = 26, done }) {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  let w, h, finished = false, last = null, strokes = 0;
  const size = () => {
    const r = canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2);
    w = canvas.width = r.width * d; h = canvas.height = r.height * d;
    ctx.globalCompositeOperation = 'source-over'; paint(ctx, w, h);
  };
  size();
  const at = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * w / r.width, (e.clientY - r.top) * h / r.height]; };
  const cut = (p) => {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = brush * 2 * w / canvas.clientWidth;
    ctx.beginPath(); ctx.moveTo(...(last || p)); ctx.lineTo(...p); ctx.stroke();
    last = p;
    if (++strokes % 8 === 0) { buzz(4); check(); }
  };
  const check = () => {
    const d = ctx.getImageData(0, 0, w, h).data; let clear = 0, n = 0;
    for (let i = 3; i < d.length; i += 64) { n++; if (d[i] < 40) clear++; }
    if (!finished && clear / n > goal) {
      finished = true; canvas.style.transition = 'opacity .8s'; canvas.style.opacity = 0;
      setTimeout(() => canvas.remove(), 900); buzz([20, 40, 20]); done?.();
    }
  };
  let down = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); last = null; down = [e.clientX, e.clientY]; cut(at(e)); });
  canvas.addEventListener('pointermove', (e) => { if (e.buttons || e.pointerType === 'touch') cut(at(e)); });
  canvas.addEventListener('pointerup', (e) => {
    last = null;
    // a plain tap (no scratching) wipes the whole foil, for anyone who does not want to scratch
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10) ctx.clearRect(0, 0, w, h);
    down = null; check();
  });
  // keyboard / no-pointer path
  canvas.tabIndex = 0;
  canvas.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ctx.clearRect(0, 0, w, h); check(); } });
}

/* ---------- calendar (.ics) ---------- */
const icsDate = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
export function ics({ title, start, end, place, details = '' }) {
  if (!start || Number.isNaN(new Date(start).getTime())) return; // a function with no date has nothing to add
  const esc = (s) => s.replace(/[,;\\]/g, '\\$&').replace(/\n/g, '\\n');
  const body = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//invite//EN', 'BEGIN:VEVENT',
    `UID:${icsDate(start)}-${title.length}@invite`, `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(start)}`, `DTEND:${icsDate(end)}`, `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(place)}`, `DESCRIPTION:${esc(details)}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = Object.assign(document.createElement('a'), {
    href: URL.createObjectURL(new Blob([body], { type: 'text/calendar' })),
    download: title.replace(/[^\w]+/g, '-').toLowerCase() + '.ics',
  });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export const mapUrl = (q) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);

/* ---------- RSVP: no backend, remembered locally, sent as a WhatsApp message ---------- */
export function rsvp(form, { key, phone, compose, onSaved }) {
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  if (saved) for (const [k, v] of Object.entries(saved)) {
    const f = form.elements[k]; if (!f) continue;
    if (f instanceof RadioNodeList || f.type === 'checkbox') [...(f.length ? f : [f])].forEach((x) => (x.checked = [].concat(v).includes(x.value)));
    else f.value = v;
  }
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(form), data = {};
    for (const k of new Set(fd.keys())) data[k] = form.querySelector(`[name="${k}"][type=checkbox]`) ? fd.getAll(k) : fd.get(k);
    localStorage.setItem(key, JSON.stringify(data));
    buzz([15, 30, 15]);
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(compose(data))}`, '_blank', 'noopener');
    onSaved?.(data);
  });
  return saved;
}

export async function share(title, text) {
  const url = location.href.split('#')[0];
  if (navigator.share) { try { await navigator.share({ title, text, url }); } catch {} return; }
  window.open(`https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}`, '_blank', 'noopener');
}

/* ---------- generative music (no licensed audio) ---------- */
/** scale: semitone offsets from root; returns { toggle(), playing } */
export function music({ root = 146.83, scale = [0, 1, 4, 5, 7, 8, 10, 12], tempo = 0.62, gain = 0.16 } = {}) {
  let ac, master, timer, playing = false, nodes = [];
  const start = () => {
    ac ??= new (window.AudioContext || window.webkitAudioContext)();
    ac.resume();
    master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
    master.gain.linearRampToValueAtTime(gain, ac.currentTime + 2);
    // reverb from a decaying noise impulse
    const verb = ac.createConvolver(), len = ac.sampleRate * 3, ir = ac.createBuffer(2, len, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3; }
    verb.buffer = ir; const wet = ac.createGain(); wet.gain.value = 0.5; verb.connect(wet).connect(master);
    // drone: root + fifth, slow filter breathing
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500; lp.connect(master); lp.connect(verb);
    [root / 2, root * 0.75].forEach((f) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = 0.06;
      o.connect(g).connect(lp); o.start(); nodes.push(o);
    });
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 260; lfo.connect(lg).connect(lp.frequency); lfo.start(); nodes.push(lfo);
    // plucks wandering the scale
    let i = 3;
    const pluck = () => {
      i = clamp(i + [-2, -1, -1, 1, 1, 2][Math.floor(Math.random() * 6)], 0, scale.length - 1);
      const t = ac.currentTime, f = root * 2 ** (scale[i] / 12) * (Math.random() < 0.2 ? 2 : 1);
      const o = ac.createOscillator(), g = ac.createGain(), bp = ac.createBiquadFilter();
      o.type = 'triangle'; o.frequency.value = f; bp.type = 'lowpass'; bp.frequency.setValueAtTime(f * 6, t); bp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 0.8);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
      o.connect(bp).connect(g); g.connect(master); g.connect(verb); o.start(t); o.stop(t + 2);
      timer = setTimeout(pluck, tempo * 1000 * (Math.random() < 0.3 ? 2 : 1));
    };
    pluck();
  };
  const api = {
    get playing() { return playing; },
    toggle(on = !playing) {
      if (on === playing) return playing;
      playing = on;
      if (on) start();
      else { clearTimeout(timer); master?.gain.linearRampToValueAtTime(0, ac.currentTime + 0.6); const m = master, old = nodes; nodes = []; setTimeout(() => { old.forEach((o) => o.stop()); m?.disconnect(); }, 700); }
      return playing;
    },
  };
  return api;
}
