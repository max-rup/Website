(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Menü
  const knopf = $('.menue-knopf');
  const menue = (auf) => { knopf.setAttribute('aria-expanded', auf); document.body.classList.toggle('menue-offen', auf); };
  knopf.addEventListener('click', () => menue(knopf.getAttribute('aria-expanded') !== 'true'));
  addEventListener('keydown', (e) => e.key === 'Escape' && menue(false));
  // Formular
  const form = $('form[data-mail]');
  form?.addEventListener('submit', (e) => {
    e.preventDefault(); const m = $('.meldung', form);
    if (!form.dataset.mail) { m.textContent = 'Das Formular ist noch nicht angeschlossen: In inhalte/firma.json fehlt die E-Mail-Adresse.'; return; }
    const d = new FormData(form), text = [...d].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n');
    location.href = `mailto:${form.dataset.mail}?subject=${encodeURIComponent('Anfrage: ' + d.get('Leistung'))}&body=${encodeURIComponent(text)}`;
    m.textContent = 'Die E-Mail ist vorbereitet. Bitte im Mailprogramm absenden.';
  });
  if (form) { const w = () => { const o = $$('option', form).find((x) => x.dataset.slug === location.hash.slice(1)); if (o) o.selected = true; }; w(); addEventListener('hashchange', w); }
  if (!window.gsap) { document.documentElement.classList.remove('js'); return; }
  gsap.registerPlugin(ScrollTrigger, SplitText);

  // Kamera über der Werkszeichnung: x, y = Mittelpunkt, b = sichtbare Breite
  function kamera(box, platz) {
    const welt = $('[data-welt]', box), c = { x: 2180, y: 420, b: 4480 };
    const setze = () => {
      const w = box.clientWidth, h = box.clientHeight, [px, py, pw, ph] = platz(w, h), k = Math.min(pw * w, ph * h * 1.5) / c.b;
      welt.setAttribute('transform', `translate(${px * w} ${py * h}) scale(${k}) translate(${-c.x} ${-c.y})`);
    };
    setze(); new ResizeObserver(setze).observe(box);
    return { c, setze };
  }
  const lese = (el) => { const [x, y, b] = el.split(',').map(Number); return { x, y, b }; };
  const schmal = (w) => w < 900;

  if (!still) {
    $$('[data-rotor]').forEach((r) => gsap.to(r, { rotation: 360, svgOrigin: '182 322', duration: 16, ease: 'none', repeat: -1 }));
  }
  // Kopfzeile
  const kopf = $('.kopf'), intro = $('[data-intro]');
  const kopfstand = () => kopf.classList.toggle('hell', !intro || scrollY > intro.offsetHeight - innerHeight * 1.08 || (still && scrollY > innerHeight * 0.8));
  addEventListener('scroll', kopfstand, { passive: true }); kopfstand();

  // Leistungsseite: Kamera fährt vom Überblick an die Einsatzstelle
  const ziel = $('[data-ziel]');
  if (ziel) {
    const cam = kamera(ziel, (w) => (schmal(w) ? [0.5, 0.36, 1, 0.6] : [0.77, 0.5, 0.46, 1])), z = lese(ziel.dataset.ziel);
    if (still) { Object.assign(cam.c, z); cam.setze(); }
    else {
      gsap.to(cam.c, { ...z, duration: 2.4, ease: 'power3.inOut', delay: 0.15, onUpdate: cam.setze });
      gsap.to($('svg', ziel), { yPercent: 14, ease: 'none', scrollTrigger: { trigger: ziel, start: 'top top', end: 'bottom top', scrub: true } });
    }
  }
  // Übersicht: Zeichnung folgt dem ausgewählten Eintrag
  const ueb = $('.uebersicht');
  if (ueb) {
    const cam = kamera($('.anlage', ueb), (w) => (schmal(innerWidth) ? [0.5, 0.62, 1, 0.8] : [0.5, 0.5, 1, 1]));
    $$('[data-kamera]', ueb).forEach((a) => { const hin = () => gsap.to(cam.c, { ...lese(a.dataset.kamera), duration: still ? 0 : 1.1, ease: 'power3.inOut', overwrite: true, onUpdate: cam.setze }); a.addEventListener('pointerenter', hin); a.addEventListener('focus', hin); if (!still && schmal(innerWidth)) ScrollTrigger.create({ trigger: a, start: 'top 62%', end: 'bottom 62%', onToggle: (s) => s.isActive && hin() }); });
  }
  // Startseite: Rundgang durchs Werk
  const werk = $('[data-werk]');
  if (werk) {
    const cam = kamera($('.anlage', werk), (w) => (schmal(w) ? [0.5, 0.3, 1, 0.5] : [0.69, 0.5, 0.62, 1])), li = $$('li', werk);
    if (!still) {
      werk.classList.add('gefuehrt'); werk.style.height = `${(li.length + 1.4) * 85}vh`;
      const tl = gsap.timeline({ scrollTrigger: { trigger: werk, start: 'top top', end: 'bottom bottom', scrub: 0.7 }, defaults: { ease: 'power2.inOut' } });
      tl.fromTo($('h2', werk), { scale: schmal(innerWidth) ? 2 : 2.6 }, { scale: 1, duration: 0.35 }, 0.15);
      li.forEach((l, i) => {
        const t = 0.5 + i; gsap.set(l, { autoAlpha: 0, y: 50 });
        tl.to(cam.c, { ...lese(l.dataset.kamera), duration: 0.62, onUpdate: cam.setze }, t).to(l, { autoAlpha: 1, y: 0, duration: 0.28, ease: 'power2.out' }, t + 0.34);
        if (i < li.length - 1) tl.to(l, { autoAlpha: 0, y: -50, duration: 0.24, ease: 'power2.in' }, t + 1);
      });
      tl.to({}, { duration: 0.35 });
    }
  }
  if (still) return;

  if ($('.am-t svg')) gsap.fromTo('.am-t svg', { rotation: 14, transformOrigin: '56% 0%' }, { rotation: 0, duration: 2.6, ease: 'elastic.out(1,0.3)' });
  // Aussage: Wörter füllen sich beim Scrollen
  document.fonts.ready.then(() => {
    const p = $('.aussage p');
    if (p) { const s = new SplitText(p, { type: 'words' }); gsap.fromTo(s.words, { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 78%', end: 'bottom 45%', scrub: true } }); }
    ScrollTrigger.refresh();
  });
  // Gerüst wird aufgebaut, verschwindet, zwei Seile bleiben
  const v = $('[data-vergleich]');
  if (v) {
    const st = $$('[data-stangen] path', v), sa = $$('[data-satz]', v);
    v.classList.add('gefuehrt');
    gsap.set(st, { attr: { pathLength: 1 }, strokeDasharray: 1, strokeDashoffset: 1 });
    gsap.set($('[data-seile]', v), { scaleY: 0, transformOrigin: '50% 0%' }); gsap.set($('[data-mann]', v), { y: -60, autoAlpha: 0 }); gsap.set(sa[1], { autoAlpha: 0, y: 40 });
    gsap.timeline({ scrollTrigger: { trigger: v, start: 'top top', end: 'bottom bottom', scrub: 0.5 } })
      .to(st, { strokeDashoffset: 0, duration: 0.3, stagger: 0.02, ease: 'none' })
      .to({}, { duration: 0.3 })
      .to(st, { y: 300, rotation: () => gsap.utils.random(-24, 24), autoAlpha: 0, duration: 0.6, stagger: { each: 0.006, from: 'end' }, ease: 'power2.in' })
      .to(sa[0], { autoAlpha: 0, y: -40, duration: 0.3 }, '<0.45').to(sa[1], { autoAlpha: 1, y: 0, duration: 0.4 }, '>-0.05')
      .to($('[data-seile]', v), { scaleY: 1, duration: 0.5, ease: 'power2.in' }, '<')
      .to($('[data-mann]', v), { autoAlpha: 1, duration: 0.1 }, '>-0.1').to($('[data-mann]', v), { y: 330, duration: 1.1, ease: 'sine.inOut' }, '<').to({}, { duration: 0.25 });
  }
  // Ablauf: der aktive Schritt wird breit
  $$('.ablauf li').forEach((l) => gsap.timeline({ scrollTrigger: { trigger: l, start: 'top 82%', end: 'bottom 18%', scrub: true } })
    .fromTo($('h3', l), { '--b': 62, opacity: 0.3 }, { '--b': 125, opacity: 1, ease: 'power1.inOut' }).to({}, { duration: 0.3 }).to($('h3', l), { '--b': 62, opacity: 0.3, ease: 'power1.inOut' }));
  // Notrufnummer spannt sich auf
  $$('.notruf h2').forEach((h) => gsap.fromTo(h, { '--b': 62 }, { '--b': 125, ease: 'none', scrollTrigger: { trigger: h, start: 'top 95%', end: 'top 40%', scrub: true } }));
  // Fußlogo steigt auf
  gsap.from('.fuss .logo', { yPercent: 60, ease: 'none', scrollTrigger: { trigger: '.fuss', start: 'top bottom', end: 'top 40%', scrub: true } });

  // Der Abseiler: Position = Lesefortschritt. Beide Seile hängen dabei immer im Lot
  const ab = $('.abseiler'), mann = $('svg', ab);
  const nr = $('.notruf'), ruhig = [werk, v].filter(Boolean);
  const stelle = () => {
    const von = intro ? intro.offsetHeight - innerHeight : 0, max = document.documentElement.scrollHeight - innerHeight, p = gsap.utils.clamp(0, 1, (scrollY - von) / Math.max(1, max - von));
    const y = 90 + p * (innerHeight - 250); gsap.set(mann, { y }); ab.classList.toggle('da', intro ? scrollY > von + innerHeight * 0.5 : scrollY > 80);
    const r = nr?.getBoundingClientRect(); ab.classList.toggle('auf-blau', !!r && r.top < y + 40 && r.bottom > y + 40);
    ab.classList.toggle('pause', ruhig.some((x) => { const q = x.getBoundingClientRect(); return q.top < innerHeight * 0.6 && q.bottom > innerHeight * 0.4; }));
  };
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: stelle, onRefresh: stelle });
  ab.addEventListener('click', () => scrollTo({ top: 0, behavior: 'smooth' }));
})();
