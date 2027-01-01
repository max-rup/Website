// 3D-Platzhalter für das Intro-Video. Wird nur geladen, solange keine Videobilder vorliegen.
import * as T from '../vendor/three.module.min.js';

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new T.Scene();
  const haze = new T.Color('#8fa3ad');
  scene.fog = new T.FogExp2(haze, 0.00155);
  const cam = new T.PerspectiveCamera(42, 1, 0.1, 3000);

  // reproduzierbarer Zufall
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mat = (color, roughness = 0.85, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness });
  const M = { beton: mat('#a3a5a1'), dunkel: mat('#5b6468', 0.7, 0.2), stahl: mat('#7d8b92', 0.5, 0.45), hell: mat('#c9cdca'), halle: mat('#7b898f', 0.7, 0.15), rost: mat('#8a6a55'), gruen: mat('#95c11f', 0.6) };

  // Quader gesammelt als Instanzen zeichnen
  const boxes = {};
  const box = (m, x, y, z, w, h, d, ry = 0, rz = 0) => (boxes[m] ||= []).push([x, y, z, w, h, d, ry, rz]);
  const add = (geo, m, x, y, z, rot) => {
    const o = new T.Mesh(geo, typeof m === 'string' ? M[m] : m);
    o.position.set(x, y, z); if (rot) o.rotation.set(...rot);
    o.castShadow = o.receiveShadow = true; scene.add(o); return o;
  };
  const cyl = (m, x, y, z, rt, rb, h, rot, seg = 40) => add(new T.CylinderGeometry(rt, rb, h, seg), m, x, y, z, rot);

  // Himmel
  const sky = new T.Mesh(new T.SphereGeometry(2000, 32, 16), new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 p;void main(){float h=max(p.y,0.);vec3 a=vec3(.93,.72,.50),b=vec3(.42,.55,.62),c=vec3(.10,.22,.33);
      float s=pow(max(dot(normalize(p),normalize(vec3(-.5,.06,-.85))),0.),6.);
      vec3 col=mix(mix(b,a,s*.9),c,smoothstep(0.,.55,h));gl_FragColor=vec4(col,1.);
      #include <colorspace_fragment>
    }`
  }));
  scene.add(sky);

  const ground = add(new T.PlaneGeometry(4000, 4000), mat('#59645c', 1), 0, 0, 0, [-Math.PI / 2, 0, 0]);
  ground.castShadow = false;
  add(new T.PlaneGeometry(520, 300), mat('#83867f', 1), 40, 0.25, 10, [-Math.PI / 2, 0, 0]);
  for (let i = 0; i < 16; i++) { // Hügel am Horizont
    const a = i / 16 * 6.283, r = 1050 + rnd() * 250;
    const h = add(new T.SphereGeometry(260 + rnd() * 160, 24, 12), mat('#4f6266', 1), Math.cos(a) * r, -40, Math.sin(a) * r);
    h.scale.y = 0.35 + rnd() * 0.15; h.castShadow = false;
  }

  // Vorwärmerturm
  const TW = 20, FL = 13, N = 7;
  for (let f = 0; f <= N; f++) {
    const y = f * FL;
    if (f === N) for (const s of [-1, 1]) { box('beton', 0, y, s * 8, TW + 3, 0.9, 7); box('beton', s * 8, y, 0, 7, 0.9, 9); }
    else if (f) box('beton', 0, y, 0, TW + 3, 0.9, TW + 3);
    const g = f === N ? 0.12 : 0.2; // dünnere Geländer würden aus der Ferne flimmern
    if (f) for (const s of [-1, 1]) for (const k of [0.6, 1.2]) {
      box('stahl', 0, y + k + 0.3, s * (TW / 2 + 1.4), TW + 3, g, g); box('stahl', s * (TW / 2 + 1.4), y + k + 0.3, 0, g, g, TW + 3);
    }
    if (f < N) {
      for (const x of [-1, 1]) for (const z of [-1, 1]) box('beton', x * TW / 2, y + FL / 2, z * TW / 2, 1.7, FL, 1.7);
      const L = Math.hypot(TW, FL), a = Math.atan2(FL, TW) * (f % 2 ? 1 : -1);
      box('stahl', 0, y + FL / 2, TW / 2, L, 0.5, 0.5, 0, a); box('stahl', 0, y + FL / 2, -TW / 2, L, 0.5, 0.5, 0, a);
      for (let s = 0; s < 14; s++) box('dunkel', TW / 2 + 4, y + s * FL / 14 + 0.5, (f % 2 ? 1 : -1) * (s - 7) * 0.75, 2, 0.15, 0.8); // Treppe
      box('stahl', TW / 2 + 5.2, y + FL / 2, 0, 0.25, FL, 0.25);
    }
  }
  // Zyklone sind geschlossen und über Gasleitungen verbunden: vom Dach des unteren seitlich in den nächsthöheren
  const cyclone = (x, y, z, r, h) => {
    cyl('hell', x, y + h / 2, z, r, r, h); cyl('hell', x, y - h * 0.55, z, r, r * 0.22, h * 1.1);
    cyl('stahl', x, y + h + 0.4, z, r * 0.45, r, 0.8); cyl('dunkel', x, y + h * 0.1, z, r + 0.12, r + 0.12, 0.4);
  };
  cyclone(-4, 72, 3, 4.3, 7); cyclone(5, 58, -3, 4.3, 7); cyclone(-4, 46, 3, 4.5, 7); cyclone(5, 32, -3, 4.5, 7); cyclone(-3, 20, 2, 4.5, 6);
  const duct = (pts, r, m = 'hell') => add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((q) => new T.Vector3(...q)), false, 'centripetal'), 72, r, 28), m, 0, 0, 0);
  duct([[22, 17.5, 6], [15, 18, 6], [7, 21, 4.5], [0.5, 23.5, 3]], 1.7);                                              // Ofen zum untersten Zyklon
  duct([[-3, 26, 2], [-3, 31, 2], [-2.2, 35, 1.5], [0, 36.6, 0.2], [1.6, 36.6, -0.8]], 1.6);
  duct([[5, 39, -3], [5, 45, -3], [4.2, 49, -2.5], [2, 50.6, -1], [-0.4, 50.6, 0.6]], 1.6);
  duct([[-4, 53, 3], [-4, 57.5, 3], [-3.2, 61, 2.5], [-1, 62.5, 1], [1.6, 62.5, -0.8]], 1.6);
  duct([[5, 65, -3], [5, 71, -3], [4.2, 75, -2.5], [2, 76.6, -1], [-0.4, 76.6, 0.6]], 1.6);
  duct([[-4, 79, 3], [-4.4, 82, 3.4], [-5.8, 86, 4.8], [-6, 92, 4.9], [-6, 97.5, 4.9], [-5.3, 100.4, 4.3], [-3.3, 101.4, 2.7]], 1.4);
  duct([[0, 104, 0], [0, 107.5, 0], [-1.2, 110.4, 0.3], [-4.5, 111.6, 1.5], [-9, 111, 3.8], [-11.6, 108, 5.6], [-12.4, 102, 6], [-12.4, 60, 6], [-12.4, 8, 6]], 1.6);
  for (const [x, y, z] of [[-4, 64.5, 3], [5, 50.5, -3], [-4, 38.3, 3]]) cyl('stahl', x, y - 1.8, z, 0.55, 0.55, 4);     // Mehlleitungen
  duct([[0, 84, 0], [0.4, 82, -0.3], [3.4, 77.5, -2.2], [5, 72, -3]], 0.5, 'stahl'); cyl('stahl', 5, 16, -3, 0.55, 0.55, 18); cyl('stahl', -3, 8, 2, 0.55, 0.55, 12);

  // Oberster Zyklon: Dach geschlossen, Zugang durch das seitliche Mannloch
  const R = 4, BOT = 93, TOP = 104, MY = 94.25, MA = 0.25, MR = 0.66;
  const MN = new T.Vector3(Math.sin(MA), 0, Math.cos(MA)), MT = new T.Vector3(Math.cos(MA), 0, -Math.sin(MA));
  const loch = (m) => { // schneidet die Öffnung in die Wand
    m.onBeforeCompile = (s) => {
      s.vertexShader = 'varying vec3 vO;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      s.fragmentShader = 'varying vec3 vO;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (dot(vO.xz, vec2(${MN.x.toFixed(5)}, ${MN.z.toFixed(5)})) > 0. && length(vec2(dot(vO.xz, vec2(${MT.x.toFixed(5)}, ${MT.z.toFixed(5)})), vO.y - (${(MY - (TOP + BOT) / 2).toFixed(4)}))) < ${MR.toFixed(3)}) discard;`);
    }; return m;
  };
  const shell = (rt, rb, h, m, y, side) => { const o = add(new T.CylinderGeometry(rt, rb, h, 72, 1, true), m, 0, y, 0); m.side = side; return o; };
  shell(R + 0.35, R + 0.35, TOP - BOT, loch(mat('#c9cdca')), (TOP + BOT) / 2, T.FrontSide);
  shell(R + 0.35, 1.1, 10, mat('#b9c0c0'), BOT - 5, T.FrontSide);
  cyl('stahl', 0, TOP + 0.4, 0, 1.9, R + 0.35, 0.8, null, 72);
  for (const y of [96.6, 100.4]) add(new T.TorusGeometry(R + 0.36, 0.1, 8, 72), 'stahl', 0, y, 0, [Math.PI / 2, 0, 0]);
  const innen = (c, r = 0.95) => { const m = mat(c, r); m.side = T.DoubleSide; return m; };
  add(new T.CircleGeometry(R, 64), innen('#7b7066'), 0, TOP - 0.02, 0, [Math.PI / 2, 0, 0]);                         // Decke
  add(new T.CylinderGeometry(1.5, 1.5, 2.8, 48, 1, true), innen('#6f6a64', 0.8), 0, TOP - 1.4, 0);                   // Tauchrohr
  const schwarz = new T.MeshBasicMaterial({ color: '#0a0908', side: T.DoubleSide });
  add(new T.CircleGeometry(1.49, 48), schwarz, 0, TOP - 0.3, 0, [Math.PI / 2, 0, 0]);
  add(new T.CircleGeometry(1.25, 40), schwarz, -2.87, 101.4, 2.36, [0, Math.atan2(2.87, -2.36), 0]);                // Gaseintritt
  { // Mannloch mit Flansch und aufgeklapptem Deckel
    const up = new T.Vector3(0, 1, 0), an = (o, f) => { o.position.copy(MN).multiplyScalar(f); o.position.y = MY; return o; };
    an(add(new T.CylinderGeometry(MR, MR, 0.85, 96, 1, true), innen('#8d9799', 0.6), 0, 0, 0), 4.25).quaternion.setFromUnitVectors(up, MN);
    an(add(new T.TorusGeometry(MR + 0.1, 0.09, 12, 56), 'stahl', 0, 0, 0), 4.66).quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), MN);
    const lid = an(add(new T.CylinderGeometry(MR + 0.16, MR + 0.16, 0.1, 48), 'dunkel', 0, 0, 0), 5.55); lid.position.addScaledVector(MT, 0.98); lid.quaternion.setFromUnitVectors(up, MT);
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, b = an(add(new T.CylinderGeometry(0.035, 0.035, 0.14, 8), 'dunkel', 0, 0, 0), 4.76); b.position.addScaledVector(MT, Math.cos(a) * (MR + 0.1)); b.position.y += Math.sin(a) * (MR + 0.1); b.quaternion.setFromUnitVectors(up, MN); }
  }

  // Ausmauerung
  const brick = () => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d');
    const b = document.createElement('canvas'); b.width = 2048; b.height = 1024; const q = b.getContext('2d');
    g.fillStyle = '#4a4039'; g.fillRect(0, 0, 2048, 1024); q.fillStyle = '#000'; q.fillRect(0, 0, 2048, 1024);
    const bw = 64, bh = 32;
    for (let r = 0; r < 32; r++) for (let i = -1; i < 33; i++) {
      const x = i * bw + (r % 2) * bw / 2, l = 40 + rnd() * 17, v = 130 + rnd() * 110;
      g.fillStyle = `hsl(${22 + rnd() * 12} ${14 + rnd() * 12}% ${l}%)`; g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
      q.fillStyle = `rgb(${v},${v},${v})`; q.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
    }
    for (let i = 0; i < 260; i++) { // Anbackungen
      const x = rnd() * 2048, y = 300 + rnd() * 760, s = 12 + rnd() * 75, gr = g.createRadialGradient(x, y, 0, x, y, s);
      gr.addColorStop(0, 'rgba(176,164,148,.75)'); gr.addColorStop(1, 'rgba(176,164,148,0)'); g.fillStyle = gr; g.fillRect(x - s, y - s, 2 * s, 2 * s);
      const g2 = q.createRadialGradient(x, y, 0, x, y, s); g2.addColorStop(0, 'rgba(255,255,255,.55)'); g2.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = g2; q.fillRect(x - s, y - s, 2 * s, 2 * s);
    }
    const t = new T.CanvasTexture(c), bt = new T.CanvasTexture(b); t.colorSpace = T.SRGBColorSpace;
    for (const k of [t, bt]) { k.repeat.set(1.5, 1.5); k.wrapT = T.RepeatWrapping; k.wrapS = T.RepeatWrapping; k.anisotropy = 8; }
    return [t, bt];
  };
  const [map, bump] = brick();
  const lining = () => new T.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 3, roughness: 0.95, side: T.BackSide });
  shell(R, R, TOP - BOT, loch(lining()), (TOP + BOT) / 2, T.BackSide);
  shell(R, 0.9, 10, lining(), BOT - 5, T.BackSide);
  add(new T.CircleGeometry(0.95, 32), new T.MeshBasicMaterial({ color: '#050404' }), 0, BOT - 9.95, 0, [-Math.PI / 2, 0, 0]);

  // Kletterer, sitzen im Gurt und stemmen die Füße gegen die Wand
  const Jk = mat('#95c11f', 0.75), Tr = mat('#2b3238', 0.85), Sk = mat('#c89a7c', 0.7), Gl = mat('#1d2124', 0.8), He = mat('#f2f4f3', 0.35), Or = mat('#0090da', 0.6);
  const klettern = (winkel, y) => { // winkel: Blickrichtung zur Wand
  const man = new T.Group(); scene.add(man); man.position.set(-Math.cos(winkel) * 2.72, y, Math.sin(winkel) * 2.72); man.rotation.y = winkel;
  const limb = (a, b, r, m, r2) => {
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length();
    const o = new T.Mesh(new T.CylinderGeometry(r2 || r, r, L, 14), m); o.position.copy(A).addScaledVector(d, 0.5);
    o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); o.castShadow = true; man.add(o);
    for (const [p, q] of [[A, r], [B, r2 || r]]) { const s = new T.Mesh(new T.SphereGeometry(q, 14, 10), m); s.position.copy(p); s.castShadow = true; man.add(s); }
  };
  limb([0.05, 0, 0], [0.2, 0.34, 0], 0.15, Jk, 0.17); limb([0.2, 0.34, 0], [0.24, 0.5, 0], 0.17, Jk, 0.13);   // Rumpf
  limb([0.24, 0.45, -0.17], [0.24, 0.45, 0.17], 0.085, Jk);                                                      // Schultern
  limb([0.24, 0.5, 0], [0.23, 0.64, 0], 0.055, Sk);
  for (const s of [-1, 1]) {
    limb([0.02, -0.04, s * 0.1], [-0.42, 0.06 + s * 0.05, s * 0.15], 0.095, Tr, 0.075);                          // Oberschenkel
    limb([-0.42, 0.06 + s * 0.05, s * 0.15], [-0.86 - (s > 0 ? 0.28 : 0.2), -0.12 + s * 0.06, s * 0.2], 0.07, Tr, 0.052);
    const fx = -0.9 - (s > 0 ? 0.3 : 0.22); limb([fx, -0.2 + s * 0.06, s * 0.2], [fx - 0.05, 0.05 + s * 0.06, s * 0.2], 0.055, Gl);
  }
  limb([0.24, 0.45, 0.2], [0.02, 0.34, 0.3], 0.058, Jk, 0.048); limb([0.02, 0.34, 0.3], [-0.13, 0.58, 0.08], 0.046, Jk, 0.04); limb([-0.13, 0.58, 0.08], [-0.13, 0.65, 0.08], 0.05, Gl);
  limb([0.24, 0.45, -0.2], [0.0, 0.24, -0.28], 0.058, Jk, 0.048); limb([0.0, 0.24, -0.28], [-0.13, 0.1, -0.08], 0.046, Jk, 0.04); limb([-0.13, 0.1, -0.08], [-0.13, 0.15, -0.08], 0.05, Gl);
  const head = new T.Mesh(new T.SphereGeometry(0.115, 20, 16), Sk); head.position.set(0.19, 0.74, 0); head.scale.y = 1.15; man.add(head);
  const helm = new T.Mesh(new T.SphereGeometry(0.148, 24, 14, 0, 6.3, 0, 1.75), He); helm.position.set(0.2, 0.775, 0); helm.rotation.z = 0.15; helm.castShadow = true; man.add(helm);
  const lampM = new T.Mesh(new T.SphereGeometry(0.03, 10, 8), new T.MeshBasicMaterial({ color: '#fff4d6' })); lampM.position.set(0.05, 0.8, 0); man.add(lampM);
  const belt = new T.Mesh(new T.TorusGeometry(0.155, 0.03, 8, 28), Or); belt.position.set(0.06, 0.03, 0); belt.rotation.set(Math.PI / 2, 0.4, 0); man.add(belt);
  for (const s of [-1, 1]) limb([0.06, 0.02, s * 0.15], [0.14, 0.46, s * 0.08], 0.018, Or);
  const rope = (z, c) => { const o = new T.Mesh(new T.CylinderGeometry(0.016, 0.016, TOP - y - 0.1 + y - 90.2, 8), mat(c, 0.7)); o.position.set(-0.13, (TOP - 0.1 + 90.2) / 2 - y, z); man.add(o); const d = new T.Mesh(new T.CylinderGeometry(0.06, 0.06, 0.06, 12), Gl); d.position.set(-0.13, TOP - 0.06 - y, z); man.add(d); };
  rope(0.08, '#f0f2ef'); rope(-0.08, '#95c11f');                                                     // Trag- und Sicherungsseil
  for (const z of [0.08, -0.08]) { limb([-0.13, 0.24, z], [-0.13, 0.34, z], 0.028, Gl); limb([-0.13, 0.24, z], [-0.03, 0.08, z * 0.5], 0.014, Or); }
  const la = new T.PointLight('#ffd9a0', 0, 12, 1.6); la.position.set(-0.55, 0.98, 0.45); man.add(la); return la;
  };
  const lampen = [klettern(-0.35, 95.3), klettern(-1.15, 96.35)];

  // Werksgelände
  cyl('stahl', 84, 15, 6, 3, 3, 120, [0, 0, Math.PI / 2 - 0.045]);                          // Drehofen
  for (const x of [36, 70, 104, 136]) { box('beton', x, 6, 6, 6, 12, 9); cyl('dunkel', x, 17 - (x - 84) * 0.045 - 2, 6, 3.6, 3.6, 2, [0, 0, Math.PI / 2 - 0.045]); }
  box('halle', 166, 11, 6, 46, 22, 26); box('dunkel', 166, 22.5, 6, 47, 1, 27); box('halle', 200, 8, -30, 50, 16, 40); box('dunkel', 200, 16.3, -30, 51, 0.8, 41);
  for (let i = 0; i < 4; i++) { const x = -62 - i * 23; cyl('beton', x, 26, -18, 10, 10, 52, null, 48); cyl('dunkel', x, 52.6, -18, 10.3, 10.3, 1.2, null, 48); box('halle', x, 56, -18, 13, 6, 8); }
  box('stahl', -96, 60, -18, 92, 3.4, 4);
  for (let i = 0; i < 3; i++) cyl('hell', -66 - i * 17, 17, 22, 7, 7, 34, null, 40);
  { const a = [-50, 61, -18], b = [-9, 88, -6], d = Math.hypot(b[0] - a[0], b[1] - a[1]); box('halle', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -12, d, 3.2, 4, 0.28, Math.atan2(b[1] - a[1], b[0] - a[0])); }
  for (let i = 0; i < 9; i++) { const y = 6 + i * 11; cyl(i % 2 ? 'beton' : 'hell', 46, y, -42, 4.3 - i * 0.16, 4.45 - i * 0.16, 11, null, 32); }  // Kamin
  const dome = add(new T.SphereGeometry(34, 48, 20, 0, 6.3, 0, 1.45), 'hell', -40, -3, 92); dome.scale.y = 0.72;
  { const d = 94; box('halle', -30, 23, 55, 3.4, 3.4, 78, 0.35); for (const k of [0.25, 0.75]) box('stahl', -44 + k * 28, 11, 90 - k * 72, 1, 23, 1); }
  box('halle', 76, 10, 62, 70, 20, 34); box('dunkel', 76, 20.4, 62, 71, 0.8, 35); box('hell', 138, 7, 62, 30, 14, 20); box('halle', 20, 7, -62, 50, 14, 26); box('halle', -30, 14, -62, 26, 28, 26);
  for (let i = 0; i < 210; i++) { // Industriegebiet rundherum
    const a = rnd() * 6.283, r = 230 + rnd() * 520, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x - 40) < 250 && Math.abs(z) < 140) continue;
    const h = 5 + rnd() * 13, w = 18 + rnd() * 50, d = 16 + rnd() * 36; const ry = Math.round(rnd() * 3) * 0.08;
    box(['halle', 'hell', 'beton', 'dunkel'][i % 4], x, h / 2, z, w, h, d, ry); if (i % 3 === 0) box('stahl', x + w * 0.2, h + 1, z, 5, 2, 5, ry);
  }
  const dummy = new T.Object3D(), unit = new T.BoxGeometry(1, 1, 1);
  for (const k in boxes) {
    const im = new T.InstancedMesh(unit, M[k], boxes[k].length);
    boxes[k].forEach((b, i) => { dummy.position.set(b[0], b[1], b[2]); dummy.rotation.set(0, b[6], b[7]); dummy.scale.set(b[3], b[4], b[5]); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.castShadow = im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  }
  // Werksbeleuchtung
  const pts = [];
  for (let f = 1; f <= N; f++) for (const [x, z] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) pts.push(x * 11, f * FL + 2.6, z * 11);
  for (let i = 0; i < 300; i++) pts.push((rnd() - 0.4) * 560, 5 + rnd() * 9, (rnd() - 0.5) * 460);
  const dot = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,240,205,1)'); q.addColorStop(0.2, 'rgba(255,214,145,.7)'); q.addColorStop(1, 'rgba(255,190,110,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(c); })();
  const points = (arr, size, op) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3)); const p = new T.Points(g, new T.PointsMaterial({ map: dot, size, transparent: true, opacity: op, depthWrite: false, blending: T.AdditiveBlending })); scene.add(p); return p; };
  const plantLights = points(pts, 3.4, 0.9);
  const du = []; for (let i = 0; i < 420; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * 3.6; du.push(Math.cos(a) * r, 90 + rnd() * 14, Math.sin(a) * r); }
  const dust = points(du, 0.035, 0.5);

  // Licht
  const sun = new T.DirectionalLight('#ffc48a', 3.6); sun.position.set(-330, 130, 60); sun.target.position.set(20, 30, 0);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -230, right: 230, top: 150, bottom: -120, near: 10, far: 700 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.6;
  const hemi = new T.HemisphereLight('#a8c4d4', '#4a4d48', 1.5); scene.add(sun, sun.target, hemi);
  const tag = new T.SpotLight('#dcebf5', 0, 16, 0.42, 0.8, 1); tag.position.set(MN.x * 7, MY + 0.9, MN.z * 7); tag.target.position.set(-1.6, 95.4, -2.4); scene.add(tag, tag.target); // Tageslicht durchs Mannloch
  const fill = new T.PointLight('#a9cfe6', 0, 16, 1.4); fill.position.set(1.4, 99.5, 1.6); scene.add(fill);

  // Kameraflug: gleichmäßig verteilte Stationen, Abstand bestimmt die Geschwindigkeit
  const V = (a) => a.map((p) => new T.Vector3(...p));
  const pos = new T.CatmullRomCurve3(V([[-330, 128, 400], [-215, 116, 300], [-110, 112, 195], [-34, 108, 105], [2, 100, 46], [4.08, 95.4, 16], [1.55, 94.3, 6.1], [0.75, 94.35, 2.95], [0.95, 95.4, 2.85], [1.0, 96, 3.1]]), false, 'centripetal');
  const look = new T.CatmullRomCurve3(V([[20, 28, 0], [10, 45, 0], [0, 68, 0], [0, 86, 0], [0, 95, 0], [0.4, 94.7, 1.6], [-0.1, 94.3, -0.4], [-1.3, 95.3, -1.7], [-1.8, 95.6, -1.7], [-1.8, 95.65, -1.7]]), false, 'centripetal');
  const P = new T.Vector3(), L = new T.Vector3(), ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  let first = true;
  return {
    resize(w, h) { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h;  },
    render(p) {
      p = Math.min(1, Math.max(0, p));
      pos.getPoint(p, P); look.getPoint(p, L); cam.position.copy(P);
      // Im Zyklon müssen immer beide Kletterer ins Bild passen, auch im Hochformat
      const nah = ss(0.72, 0.9, p), breit = ss(1, 1.5, cam.aspect), aussen = cam.aspect < 1 ? 58 : 42;
      const innen = Math.min(76, Math.max(46, 2 * Math.atan(0.5 / cam.aspect) * 57.296));
      cam.fov = aussen + (innen - aussen) * nah; L.x -= 0.75 * breit * nah; L.z += 0.7 * breit * nah;
      cam.lookAt(L);
      // Nahe Schnittebene wandert mit: in der Ferne weit vorn, sonst flimmern dicht beieinander liegende Flächen
      cam.near = 0.05 + 0.25 * (1 - ss(0.64, 0.69, p)) + 3.7 * (1 - ss(0.3, 0.56, p)); cam.updateProjectionMatrix();
      const inn = ss(0.64, 0.76, p);
      sun.intensity = 5.2 * (1 - inn); hemi.intensity = 2.3 - 2.05 * inn; scene.fog.density = 0.00155 * (1 - inn);
      tag.intensity = 60 * inn; for (const l of lampen) l.intensity = 5.5 * inn; fill.intensity = 5 * inn; dust.material.opacity = 0.35 * inn;
      plantLights.material.opacity = 0.9 * (1 - ss(0.5, 0.64, p)); plantLights.visible = p < 0.64;
      renderer.toneMappingExposure = 1.12 + 0.05 * inn;
      if (first) { renderer.shadowMap.needsUpdate = true; first = false; }
      renderer.render(scene, cam);
    }
  };
}
