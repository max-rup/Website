// Intro: Scrollposition steuert entweder Videobilder (assets/video/frames) oder den 3D-Platzhalter.
const intro = document.querySelector('[data-intro]');
const canvas = intro.querySelector('canvas');
const count = +intro.dataset.bilder;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const texte = [...intro.querySelectorAll('.intro-text')].map((el) => ({ el, a: +el.dataset.von, b: +el.dataset.bis }));
const licht = intro.querySelector('.intro-licht'), hinweis = intro.querySelector('.intro-hinweis');
const clamp = (x) => Math.min(1, Math.max(0, x));
let ziel = 0, ist = -1, film, br = 0, ho = 0;

function videobilder() {
  const g = canvas.getContext('2d'), bilder = []; let last = 0;
  const lade = (i) => { if (bilder[i]) return; const b = (bilder[i] = new Image()); b.decoding = 'async'; b.onload = () => { b.ok = true; ist = -1; }; b.src = `assets/video/frames/bild_${String(i + 1).padStart(4, '0')}.jpg`; };
  // Erst grob laden, den Rest beim ersten Scrollen. Am Handy genügt jedes zweite Bild.
  const fein = innerWidth < 768 ? 2 : 1;
  for (let i = 0; i < count; i += 12) lade(i);
  const rest = () => { for (const s of [6, 3, fein]) for (let i = 0; i < count; i += s) lade(i); };
  if (scrollY > 0) rest(); else addEventListener('scroll', rest, { once: true, passive: true });
  return {
    resize(w, h) { const d = Math.min(devicePixelRatio, 2); canvas.width = w * d; canvas.height = h * d; },
    render(p) {
      let i = Math.round(p * (count - 1)), n = 0;
      while (n < count && !(bilder[i - n]?.ok || bilder[i + n]?.ok)) n++;
      const b = bilder[i - n]?.ok ? bilder[i - n] : bilder[i + n]; if (!b?.ok) return;
      const s = Math.max(canvas.width / b.width, canvas.height / b.height), w = b.width * s, h = b.height * s;
      g.drawImage(b, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
    }
  };
}
try { film = count ? videobilder() : (await import('./szene.js' + new URL(import.meta.url).search)).createScene(canvas); }
catch (err) { console.warn('Intro ohne 3D:', err); intro.classList.add('ohne-bild'); film = { resize() {}, render() {} }; }

const groesse = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (w === br && h === ho) return; br = w; ho = h; film.resize(w, h); if (ist >= 0) film.render(clamp(ist / 0.93)); };
addEventListener('resize', groesse); groesse();
intro.classList.add('bereit');

function zeichne(p) {
  film.render(clamp(p / 0.93));
  if (still) return;
  for (const t of texte) {
    const o = clamp((p - t.a) / 0.05) * clamp((t.b - p) / 0.05);
    t.el.style.opacity = o; t.el.style.visibility = o > 0.01 ? 'visible' : 'hidden';
    t.el.style.transform = `translateY(${p > (t.a + t.b) / 2 ? (1 - o) * -40 : (1 - o) * 40}px)`;
  }
  hinweis.style.opacity = clamp(1 - p / 0.03);
  const q = clamp((p - 0.94) / 0.06); licht.style.clipPath = `circle(${q * q * 140}% at 50% 100%)`;
}
if (still) { zeichne(0.9); }
else {
  let vorher = performance.now();
  const tick = (jetzt = performance.now()) => {
    const dt = Math.min(0.25, (jetzt - vorher) / 1000); vorher = jetzt;
    const r = intro.getBoundingClientRect(); ziel = clamp(-r.top / (r.height - innerHeight));
    if (r.bottom > 0 && (ist < 0 || Math.abs(ziel - ist) > 0.00005)) { ist = ist < 0 ? ziel : ist + (ziel - ist) * (1 - Math.exp(-dt * 9)); zeichne(ist); }
    requestAnimationFrame(tick);
  }; requestAnimationFrame(tick);
}
