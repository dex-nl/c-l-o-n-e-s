// De Robotfabriek (hoofdstuk 11, idee van Dex): wereld 9 van de schatkaart. Nog moeilijker dan de ruimte!
// Een grote fabriek vol machines. Van de ingang (zuid) naar de Controlekamer (noord):
//   1. Het Laadperron: hier kom je binnen vanuit de woestijn.
//   2. De Bandenhal: LOPENDE BANDEN slepen je opzij (kijk naar de pijltjes). Aan de kanten zitten schrootbakken:
//      val je erin? Dan kost dat een hartje en word je teruggezet.
//   3. De Persenstraat: STAMPENDE PERSEN. Een rode schaduw = daar komt de pers naar beneden. BONK! En de band trekt je terug...
//   4. De Stroomhal: ELEKTRISCHE VLOEREN gaan aan en uit. Geel knipperen = er komt zo stroom: snel eraf!
//      Op de grijze rubbermatten ben je altijd veilig.
//   5. De Robothal: ROBOTS die je achtervolgen (zie mats.js).
//   6. De Controlekamer: hier woont BIG BOY MATS, de gekke robotbaas met een computerbrein (zie mats.js). Hij bewaakt stukje 9.
// Er staan 3 schatkisten. De Wolkenflitser mag hier niet komen (dan vlieg je zo over alles heen).
import * as THREE from 'three';
import { mat } from './characters.js';
import { mesh, makeSignpost, seeded } from './props.js';
import { makePortal } from './world.js';

export const FACTORY_BOUNDS = { minX: -21, maxX: 21, minZ: -104, maxZ: 34 };
// Lopende banden: rechthoeken (x, z = midden, hw/hd = half breed/diep) en de richting (dx, dz) met snelheid v
export const BELTS = [
  { id: 'band1', x: 0, z: 9, hw: 16.5, hd: 1.6, dx: 1, dz: 0, v: 3.2 },
  { id: 'band2', x: 0, z: 3.4, hw: 16.5, hd: 1.6, dx: -1, dz: 0, v: 3.6 },
  { id: 'band3', x: 0, z: -2.2, hw: 16.5, hd: 1.6, dx: 1, dz: 0, v: 4.0 },
  { id: 'band4', x: 0, z: -7.8, hw: 16.5, hd: 1.6, dx: -1, dz: 0, v: 4.3 },
  { id: 'band5', x: 0, z: -26, hw: 2.4, hd: 11.5, dx: 0, dz: 1, v: 2.6 }, // in de Persenstraat: trekt je terug!
];
// De schrootbakken naast de banden (val je erin, dan kost het een hartje)
export const PITS = [
  { x: -18.8, z: 0.6, hw: 2.3, hd: 12.2 },
  { x: 18.8, z: 0.6, hw: 2.3, hd: 12.2 },
];
// Stampende persen (in 3 rijen). Elke pers heeft een eigen ritme (off = wanneer hij begint).
export const PRESS_T = { period: 2.8, warn: 0.9, down: 0.32, hold: 0.28 }; // seconden: wachten, waarschuwen (rood), naar beneden, blijven staan
export const PRESSES = [
  { id: 'p1', x: -6, z: -18, off: 0 }, { id: 'p2', x: 0, z: -18, off: 1.0 }, { id: 'p3', x: 6, z: -18, off: 1.9 },
  { id: 'p4', x: -6, z: -26, off: 1.4 }, { id: 'p5', x: 0, z: -26, off: 0.3 }, { id: 'p6', x: 6, z: -26, off: 2.2 },
  { id: 'p7', x: -6, z: -34, off: 0.7 }, { id: 'p8', x: 0, z: -34, off: 1.7 }, { id: 'p9', x: 6, z: -34, off: 0.1 },
];
export const PRESS_HW = 2.9, PRESS_HD = 2.2;
// Elektrische vloeren: stroken over de hele hal. Groep A en B gaan om de beurt aan.
// Eerst knipperen ze GEEL (waarschuwing, nog veilig), dan zit er stroom op (blauw met vonken = au!).
export const FLOOR_T = { period: 6, on: 2.4, warn: 1.4, shift: 3 }; // groep B begint 'shift' seconden later
export const FLOORS = [
  { id: 'v1', z: -42.6, g: 0 }, { id: 'v2', z: -46.2, g: 1 }, { id: 'v3', z: -49.8, g: 0 },
  { id: 'v4', z: -53.4, g: 1 }, { id: 'v5', z: -57, g: 0 }, { id: 'v6', z: -60.6, g: 1 },
];
export const FLOOR_HW = 16.5, FLOOR_HD = 1.8;
// grijze rubbermatten in de Stroomhal: daar ben je altijd veilig
export const MATS_SAFE = [
  { x: -12, z: -46.2, hw: 1.3, hd: 1.3 }, { x: 11, z: -49.8, hw: 1.3, hd: 1.3 }, { x: -3, z: -53.4, hw: 1.2, hd: 1.2 },
  { x: -13, z: -57, hw: 1.3, hd: 1.3 }, { x: 8, z: -60.6, hw: 1.2, hd: 1.2 },
];
export const ARENA = { x: 0, z: -91, r: 11.5 };
export const CHESTS = [
  { id: 'fkist1', x: -13, z: 12.2, n: 50 },
  { id: 'fkist2', x: 8, z: -37.2, n: 60 },
  { id: 'fkist3', x: -13, z: -57, n: 70 },
];
// achtervolg-robots: waar ze wonen (home + hoe ver ze je achterna gaan)
export const ROBOTS = [
  { x: 8, z: 12, hx: 0, hz: 2, homeR: 15 },
  { x: -6, z: -51, hx: 0, hz: -51, homeR: 14 },
  { x: -9, z: -68, hx: 0, hz: -71, homeR: 13 },
  { x: 9, z: -69, hx: 0, hz: -71, homeR: 13 },
  { x: -4, z: -74, hx: 0, hz: -71, homeR: 13 },
  { x: 5, z: -75, hx: 0, hz: -71, homeR: 13 },
];
// tussenmuren (oost-west) met een deuropening in het midden: [z, gat-breedte]
const WALLS = [[15.2, 8], [-12.4, 18], [-38.2, 18], [-64, 10], [-79.2, 6]];

const inRect = (p, r, pad = 0) => Math.abs(p.x - r.x) < r.hw + pad && Math.abs(p.z - r.z) < r.hd + pad;
export function beltAt(p) { for (const b of BELTS) if (inRect(p, b)) return b; return null; }
export function inPit(p) { return PITS.some((q) => inRect(p, q, -0.35)); }
// hoe ver is pers q in zijn ritme? 0 = boven, 1 = helemaal beneden
export function pressPhase(q, t) {
  const T = PRESS_T, k = (((t + q.off) % T.period) + T.period) % T.period;
  const wait = T.period - T.warn - T.down - T.hold - 0.4; // 0.4 = weer omhoog
  if (k < wait) return { s: 'boven', y: 0 };
  if (k < wait + T.warn) return { s: 'waarschuwing', y: 0.12 * ((k - wait) / T.warn) };
  if (k < wait + T.warn + T.down) return { s: 'omlaag', y: (k - wait - T.warn) / T.down };
  if (k < wait + T.warn + T.down + T.hold) return { s: 'beneden', y: 1 };
  return { s: 'omhoog', y: 1 - (k - wait - T.warn - T.down - T.hold) / 0.4 };
}
// staat de vloer van groep g aan? 'uit' | 'waarschuwing' | 'aan'
export function floorState(g, t) {
  const F = FLOOR_T, k = (((t - g * F.shift) % F.period) + F.period) % F.period;
  if (k < F.on) return 'aan';
  if (k >= F.period - F.warn) return 'waarschuwing';
  return 'uit';
}
export function floorAt(p) {
  if (Math.abs(p.x) > FLOOR_HW) return null;
  if (MATS_SAFE.some((m) => inRect(p, m))) return null;
  for (const f of FLOORS) if (Math.abs(p.z - f.z) < FLOOR_HD) return f;
  return null;
}

// een plaatje met pijltjes voor de lopende band (schuift mee als de band draait)
function arrowTexture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#343a40'; g.fillRect(0, 0, 64, 64);
  g.fillStyle = '#212529'; for (let i = 0; i < 64; i += 16) g.fillRect(i, 0, 3, 64);
  g.fillStyle = '#ffd43b';
  g.beginPath(); g.moveTo(18, 14); g.lineTo(46, 32); g.lineTo(18, 50); g.lineTo(26, 32); g.closePath(); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function stripeTexture(a, b) {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = a; g.fillRect(0, 0, 64, 64);
  g.fillStyle = b;
  for (let i = -64; i < 128; i += 32) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 16, 0); g.lineTo(i + 80, 64); g.lineTo(i + 64, 64); g.closePath(); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function createFactory(group) {
  const rand = seeded(2111);
  const B = FACTORY_BOUNDS;
  const colliders = [], boxes = [], updaters = [], talkables = [];
  const W = B.maxX - B.minX, D = B.maxZ - B.minZ, cz = (B.maxZ + B.minZ) / 2;

  // ---------- Vloer en muren ----------
  const floor = mesh(new THREE.PlaneGeometry(W + 30, D + 30).rotateX(-Math.PI / 2), mat(0x868e96, { roughness: 0.95 }), 0, 0, cz, group);
  floor.castShadow = false; floor.receiveShadow = true;
  // tegels (lijntjes op de vloer)
  const lineM = new THREE.MeshBasicMaterial({ color: 0x6c757d });
  for (let z = B.maxZ; z > B.minZ; z -= 4) mesh(new THREE.PlaneGeometry(W, 0.06).rotateX(-Math.PI / 2), lineM, 0, 0.01, z, group).castShadow = false;
  const wallM = mat(0x495057, { flatShading: true, roughness: 0.8 }), trimM = mat(0xf08c00, { flatShading: true });
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(1, 6, D), wallM, sx * (B.maxX + 0.5), 3, cz, group);
    mesh(new THREE.BoxGeometry(1.05, 0.4, D), trimM, sx * (B.maxX + 0.5), 1.2, cz, group);
    // dikke buizen langs de muur
    const pipe = mesh(new THREE.CylinderGeometry(0.35, 0.35, D, 8), mat(0x74c0fc, { metalness: 0.4, roughness: 0.4 }), sx * (B.maxX - 0.2), 4.2, cz, group);
    pipe.rotation.x = Math.PI / 2;
  }
  mesh(new THREE.BoxGeometry(W + 2, 6, 1), wallM, 0, 3, B.minZ - 0.5, group);
  // tussenmuren met een deuropening
  for (const [z, gap] of WALLS) {
    const len = (W - gap) / 2;
    for (const sx of [-1, 1]) {
      const x = sx * (gap / 2 + len / 2);
      mesh(new THREE.BoxGeometry(len, 1.6, 0.6), wallM, x, 0.8, z, group);
      mesh(new THREE.BoxGeometry(len, 0.12, 0.64), trimM, x, 1.62, z, group);
      boxes.push({ x, z, hw: len / 2, hd: 0.3, h: 1.6 });
    }
    // geel-zwarte deurposten
    for (const sx of [-1, 1]) mesh(new THREE.BoxGeometry(0.5, 2.6, 0.7), mat(0xffd43b), sx * (gap / 2 + 0.25), 1.3, z, group);
  }

  // ---------- Bandenhal: lopende banden ----------
  const arrowTex = arrowTexture();
  const beltParts = [];
  for (const b of BELTS) {
    const tex = arrowTex.clone(); tex.needsUpdate = true;
    const along = b.dx !== 0;
    const len = along ? b.hw * 2 : b.hd * 2, wid = along ? b.hd * 2 : b.hw * 2;
    tex.repeat.set(len / 2, wid / 2);
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
    const top = mesh(new THREE.PlaneGeometry(len, wid).rotateX(-Math.PI / 2), m, b.x, 0.05, b.z, group);
    top.castShadow = false;
    // pijltjes wijzen de goede kant op
    top.rotation.y = along ? (b.dx > 0 ? 0 : Math.PI) : (b.dz > 0 ? -Math.PI / 2 : Math.PI / 2);
    // rolletjes aan de randen
    const rollM = mat(0xadb5bd, { metalness: 0.5, roughness: 0.4 });
    for (const s of [-1, 1]) {
      const r = mesh(new THREE.CylinderGeometry(0.16, 0.16, along ? len : wid, 6), rollM, b.x + (along ? 0 : s * b.hw), 0.08, b.z + (along ? s * b.hd : 0), group);
      r.rotation.z = along ? Math.PI / 2 : 0; if (!along) r.rotation.x = Math.PI / 2;
      r.castShadow = false;
    }
    beltParts.push({ b, tex });
  }
  // schrootbakken: diepe bakken met tandwielen (geel-zwarte rand)
  const hazTex = stripeTexture('#ffd43b', '#212529');
  for (const q of PITS) {
    mesh(new THREE.PlaneGeometry(q.hw * 2, q.hd * 2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1a1a1a }), q.x, 0.03, q.z, group).castShadow = false;
    const ht = hazTex.clone(); ht.needsUpdate = true; ht.repeat.set(q.hd, 0.5);
    const edge = mesh(new THREE.PlaneGeometry(q.hd * 2, 0.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ht }), q.x - Math.sign(q.x) * (q.hw - 0.1), 0.04, q.z, group);
    edge.rotation.y = Math.PI / 2; edge.castShadow = false;
    for (let i = 0; i < 4; i++) {
      const gear = mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.3, 10), mat(0x868e96, { flatShading: true, metalness: 0.5 }), q.x, -0.2, q.z - 9 + i * 6, group);
      gear.castShadow = false;
      updaters.push((t) => { gear.rotation.y = t * (i % 2 ? 2 : -2); });
    }
  }
  // dozen op de band (alleen voor de sfeer, ze schuiven mee)
  const crateM = mat(0xc08552, { flatShading: true });
  const crates = [];
  for (const b of BELTS.slice(0, 4)) for (let i = 0; i < 2; i++) {
    const c = mesh(new THREE.BoxGeometry(0.8, 0.6, 0.8), crateM, 0, 0.35, b.z, group);
    crates.push({ c, b, x: -b.hw + rand() * b.hw * 2 });
  }

  // ---------- Persenstraat ----------
  // muren links en rechts, zodat je onder de persen door MOET
  for (const sx of [-1, 1]) {
    mesh(new THREE.BoxGeometry(0.8, 2.2, 25.4), wallM, sx * 9.6, 1.1, -25.3, group);
    boxes.push({ x: sx * 9.6, z: -25.3, hw: 0.4, hd: 12.7, h: 2.2 });
  }
  // grote machines achter de muren (om naar te kijken)
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const g = mesh(new THREE.BoxGeometry(5, 3 + rand() * 2, 5), mat(sx < 0 ? 0x1c7ed6 : 0xe8590c, { flatShading: true }), sx * 15.5, 2, -17 - i * 8, group);
    g.castShadow = false;
  }
  const pressM = mat(0x495057, { flatShading: true, metalness: 0.5, roughness: 0.5 });
  const pressFaceM = mat(0xadb5bd, { flatShading: true, metalness: 0.6 });
  const presses = PRESSES.map((q) => {
    const g = new THREE.Group(); g.position.set(q.x, 0, q.z); group.add(g);
    // poten en de balk bovenop
    for (const sx of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), pressM, sx * (PRESS_HW - 0.1), 2.3, -PRESS_HD + 0.2, g);
      mesh(new THREE.BoxGeometry(0.35, 4.6, 0.35), pressM, sx * (PRESS_HW - 0.1), 2.3, PRESS_HD - 0.2, g);
    }
    mesh(new THREE.BoxGeometry(PRESS_HW * 2, 0.5, PRESS_HD * 2), mat(0xf08c00, { flatShading: true }), 0, 4.7, 0, g);
    const head = new THREE.Group(); g.add(head);
    mesh(new THREE.BoxGeometry(PRESS_HW * 2 - 0.8, 0.7, PRESS_HD * 2 - 0.6), pressFaceM, 0, 0, 0, head);
    mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.4, 8), pressM, 0, 0.9, 0, head);
    head.position.y = 3.8;
    // rode schaduw: daar komt hij naar beneden!
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(PRESS_HW * 2 - 0.8, PRESS_HD * 2 - 0.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0, depthWrite: false }));
    shadow.position.set(0, 0.07, 0); g.add(shadow);
    return { ...q, g, head, shadow, last: 'boven' };
  });

  // ---------- Stroomhal: elektrische vloeren ----------
  const floorMs = [0, 1].map(() => new THREE.MeshStandardMaterial({ color: 0x5c5f66, emissive: 0x000000, roughness: 0.6, metalness: 0.3 }));
  const floorTiles = FLOORS.map((f) => {
    const m = mesh(new THREE.BoxGeometry(FLOOR_HW * 2, 0.08, FLOOR_HD * 2 - 0.12), floorMs[f.g], 0, 0.04, f.z, group);
    m.castShadow = false;
    // bliksem-tekens op de vloer
    for (const x of [-10, 0, 10]) {
      const bolt = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: boltTexture(), transparent: true, depthWrite: false }));
      bolt.position.set(x, 0.09, f.z); group.add(bolt);
    }
    return { ...f, m };
  });
  const safeM = mat(0x343a40, { roughness: 1 });
  for (const s of MATS_SAFE) mesh(new THREE.BoxGeometry(s.hw * 2, 0.14, s.hd * 2), safeM, s.x, 0.07, s.z, group).castShadow = false;
  // vonkjes boven een vloer die aan staat
  const sparkM = new THREE.MeshBasicMaterial({ color: 0x99e9f2 });
  const sparks = [];
  for (let i = 0; i < 36; i++) { const s = mesh(new THREE.OctahedronGeometry(0.12, 0), sparkM, 0, -5, 0, group); s.castShadow = false; sparks.push(s); }
  // Tesla-spoelen in de hoeken (zoem!)
  for (const [x, z] of [[-18.5, -41], [18.5, -41], [-18.5, -62], [18.5, -62]]) {
    mesh(new THREE.CylinderGeometry(0.5, 0.8, 3, 8), mat(0x495057, { flatShading: true }), x, 1.5, z, group);
    mesh(new THREE.TorusGeometry(0.8, 0.25, 6, 12), mat(0xadb5bd, { metalness: 0.6 }), x, 3.2, z, group).rotation.x = Math.PI / 2;
    colliders.push({ x, z, r: 0.9 });
  }

  // ---------- Robothal ----------
  for (const [x, z] of [[-6, -68], [6, -73], [-12, -74], [13, -67]]) {
    const c = mesh(new THREE.BoxGeometry(1.8, 1.4, 1.8), crateM, x, 0.7, z, group);
    c.rotation.y = rand() * 0.4;
    boxes.push({ x, z, hw: 0.95, hd: 0.95, h: 1.4 });
  }
  // onaffe robots aan de muur (ze doen niks... toch?)
  for (const x of [-17, -13.5, 13.5, 17]) {
    mesh(new THREE.BoxGeometry(1.2, 1.6, 0.9), mat(0xadb5bd, { flatShading: true }), x, 0.8, -77.6, group);
    mesh(new THREE.BoxGeometry(0.8, 0.7, 0.7), mat(0xadb5bd, { flatShading: true }), x, 2, -77.6, group);
    mesh(new THREE.BoxGeometry(0.5, 0.12, 0.05), new THREE.MeshBasicMaterial({ color: 0x212529 }), x, 2.05, -77.2, group);
  }

  // ---------- De Controlekamer (arena van Big Boy Mats) ----------
  const arenaG = new THREE.Group();
  const gridM = new THREE.MeshBasicMaterial({ color: 0x1971c2, transparent: true, opacity: 0.45, depthWrite: false });
  const circle = mesh(new THREE.CircleGeometry(ARENA.r, 32).rotateX(-Math.PI / 2), mat(0x343a40, { roughness: 0.7 }), ARENA.x, 0.02, ARENA.z, arenaG);
  circle.castShadow = false; circle.receiveShadow = true;
  const ringM = new THREE.MeshBasicMaterial({ color: 0x4dabf7, transparent: true, opacity: 0.7, depthWrite: false });
  for (const r of [3.5, 7, ARENA.r - 0.2]) { const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.1, r, 40).rotateX(-Math.PI / 2), ringM); m.position.set(ARENA.x, 0.04, ARENA.z); arenaG.add(m); }
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI;
    const l = mesh(new THREE.PlaneGeometry(ARENA.r * 2, 0.08).rotateX(-Math.PI / 2), gridM, ARENA.x, 0.03, ARENA.z, arenaG);
    l.rotation.y = a; l.castShadow = false;
  }
  // grote computerschermen aan de achtermuur
  const screens = [];
  for (let i = -2; i <= 2; i++) {
    const frame = mesh(new THREE.BoxGeometry(3.2, 2.2, 0.3), mat(0x212529), i * 3.6, 3.4, B.minZ + 0.3, arenaG);
    frame.castShadow = false;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.8), new THREE.MeshBasicMaterial({ color: 0x40c057 }));
    scr.position.set(i * 3.6, 3.4, B.minZ + 0.47); arenaG.add(scr); screens.push(scr);
  }
  // knipperlampjes rond de arena
  const lampMs = [];
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const m = new THREE.MeshBasicMaterial({ color: 0xff922b });
    mesh(new THREE.SphereGeometry(0.2, 6, 4), m, ARENA.x + Math.cos(a) * (ARENA.r + 0.4), 0.2, ARENA.z + Math.sin(a) * (ARENA.r + 0.4), arenaG);
    lampMs.push(m);
  }
  group.add(arenaG);

  // ---------- Stroomtegels in de arena (Big Boy Mats zet ze aan) ----------
  const padGeo = new THREE.BoxGeometry(2.6, 0.06, 2.6);
  const pads = [];
  const zapPad = (x, z, warnT = 1.2, onT = 1.4) => {
    let p = pads.find((q) => !q.on);
    if (!p) {
      if (pads.length >= 12) return null;
      const m = new THREE.Mesh(padGeo, new THREE.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.6, depthWrite: false }));
      group.add(m); p = { m }; pads.push(p);
    }
    p.x = x; p.z = z; p.t = 0; p.warnT = warnT; p.onT = onT; p.on = true; p.live = false;
    p.m.visible = true; p.m.position.set(x, 0.06, z);
    return p;
  };
  const padAt = (pt) => pads.find((p) => p.on && p.live && Math.abs(pt.x - p.x) < 1.3 && Math.abs(pt.z - p.z) < 1.3) || null;

  // ---------- Schatkisten ----------
  const chestM = mat(0x495057, { metalness: 0.4, roughness: 0.5 }), bandM = mat(0xf08c00, { emissive: 0x7a3d00, emissiveIntensity: 0.5 });
  const chests = CHESTS.map((c) => {
    const g = new THREE.Group();
    mesh(new THREE.BoxGeometry(1.0, 0.6, 0.7), chestM, 0, 0.3, 0, g);
    mesh(new THREE.BoxGeometry(1.05, 0.08, 0.75), bandM, 0, 0.45, 0, g);
    const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.35); g.add(lid);
    mesh(new THREE.BoxGeometry(1.0, 0.25, 0.7), chestM, 0, 0.12, 0.35, lid);
    mesh(new THREE.BoxGeometry(0.16, 0.18, 0.06), bandM, 0, 0.05, 0.72, lid);
    g.position.set(c.x, 0.14, c.z);
    group.add(g);
    colliders.push({ x: c.x, z: c.z, r: 0.5 });
    return { ...c, g, lid, opened: false, k: 0 };
  });

  // ---------- Ingang: portaal en bord ----------
  const portal = makePortal(group, 0, B.maxZ - 2.6, 0, 'WOESTIJN', '#d4a017');
  updaters.push(portal.update);
  talkables.push(makeSignpost(group, {
    id: 'bord-fabriek', x: 5.2, z: B.maxZ - 8, title: 'ROBOTFABRIEK', color: '#f08c00',
    lines: [
      'DE ROBOTFABRIEK',
      'Achterin, in de Controlekamer, woont BIG BOY MATS: een gekke robotbaas met een computerbrein. Hij bewaakt stukje 9!',
      'LOPENDE BANDEN slepen je mee. Kijk naar de gele pijltjes en pas op voor de schrootbakken aan de kant!',
      'STAMPENDE PERSEN: een rode schaduw = daar komt de pers naar beneden. Wacht, en ren er dan snel onderdoor!',
      'ELEKTRISCHE VLOEREN: knippert de vloer GEEL? Dan komt er zo stroom op. Snel eraf! Op de zwarte rubbermatten ben je veilig.',
      'En pas op voor de robots. Als hun oog ROOD wordt, komen ze je achterna!',
    ],
  }));

  // ---------- Zone ----------
  const inArena = (p) => Math.hypot(p.x - ARENA.x, p.z - ARENA.z) < ARENA.r + 0.3;
  const zone = {
    id: 'fabriek', name: 'De Robotfabriek', group, colliders, boxes, talkables, npcs: [],
    bounds: { ...B },
    music: 'fabriek',
    env: { sky: [0x343a40, 0x868e96], fog: [0x5c5f66, 40, 120], hemi: [0xfff4e6, 0x495057, 1.25], sun: [0xfff0dd, 2.4], cam: [0, 10, 11.5] },
    spawns: { fromWoestijn: { x: 0, z: B.maxZ - 6, rot: Math.PI } },
    exit: { x: 0, z: B.maxZ - 2.4 },
    chests, arena: ARENA, belts: BELTS, pits: PITS, presses, floors: floorTiles, robots: ROBOTS,
    boss: { x: ARENA.x, z: ARENA.z - 3 },
    heartSpots: [{ x: -5, z: 26 }, { x: 4, z: 12.2 }, { x: -4, z: -14 }, { x: 4, z: -39.8 }, { x: -12, z: -46.2 }, { x: 0, z: -66 }, { x: -6, z: -78 }],
    slimeSpots: [[-6, 12], [10, 6.2], [-3, -14.5], [12, -40], [-14, -66], [12, -75]].map(([x, z]) => ({ x, z, kind: 'fabriek' })),
    labels: [
      { x: 0, z: 22, text: 'Laadperron' }, { x: 0, z: 0.6, text: 'Bandenhal' }, { x: 0, z: -26, text: 'Persenstraat' },
      { x: 0, z: -51.6, text: 'Stroomhal' }, { x: 0, z: -71, text: 'Robothal' }, { x: 0, z: -91, text: 'Controlekamer' },
    ],
    beltAt, inPit, floorAt, inArena, zapPad, padAt, pads,
    pressAt(p) {
      for (const q of presses) if (Math.abs(p.x - q.x) < PRESS_HW - 0.4 && Math.abs(p.z - q.z) < PRESS_HD - 0.3) return q;
      return null;
    },
    floorOn(f) { return f && zone.floorState[f.g] === 'aan'; },
    floorState: ['uit', 'uit'],
    clock: 0, // de fabrieksklok (alle persen en vloeren lopen hierop)
    lastSafe: { x: 0, z: B.maxZ - 6 },
    onStamp: null, onFloorWarn: null, // main.js: geluid en pijn
    drawMap(g, px, pz, scale) {
      g.fillStyle = '#5c5f66'; g.fillRect(0, 0, 2000, 2000);
      g.fillStyle = '#868e96'; g.fillRect(px(B.minX), pz(B.minZ), (B.maxX - B.minX) * scale, (B.maxZ - B.minZ) * scale);
      g.fillStyle = '#212529';
      for (const q of PITS) g.fillRect(px(q.x - q.hw), pz(q.z - q.hd), q.hw * 2 * scale, q.hd * 2 * scale);
      g.fillStyle = '#ffd43b';
      for (const b of BELTS) g.fillRect(px(b.x - b.hw), pz(b.z - b.hd), b.hw * 2 * scale, b.hd * 2 * scale);
      g.fillStyle = '#4dabf7';
      for (const f of FLOORS) g.fillRect(px(-FLOOR_HW), pz(f.z - FLOOR_HD), FLOOR_HW * 2 * scale, FLOOR_HD * 2 * scale);
      g.fillStyle = '#e8590c';
      for (const q of PRESSES) g.fillRect(px(q.x - PRESS_HW), pz(q.z - PRESS_HD), PRESS_HW * 2 * scale, PRESS_HD * 2 * scale);
      g.fillStyle = '#343a40'; g.beginPath(); g.arc(px(ARENA.x), pz(ARENA.z), ARENA.r * scale, 0, Math.PI * 2); g.fill();
    },
    applyState(st) {
      for (const c of chests) {
        const o = st.chests.includes(c.id);
        c.opened = o; c.k = o ? 1 : 0; c.lid.rotation.x = -1.9 * c.k;
      }
    },
    reset() { for (const p of pads) { p.on = false; p.live = false; p.m.visible = false; } },
    // ster op de kaart: steeds naar de volgende hal, tot de Controlekamer
    goal(p) {
      const stops = [{ x: 0, z: 15.2 }, { x: 0, z: -12.4 }, { x: 0, z: -38.2 }, { x: 0, z: -64 }, { x: 0, z: -79.2 }, { x: ARENA.x, z: ARENA.z }];
      for (const s of stops) if (p.z > s.z + 0.5) return s;
      return stops[stops.length - 1];
    },
    update(t, dt) {
      updaters.forEach((f) => f(t, dt));
      zone.clock += dt;
      const ck = zone.clock;
      // banden draaien (de pijltjes schuiven)
      for (const { b, tex } of beltParts) tex.offset.x -= dt * b.v / 2;
      for (const c of crates) {
        c.x += c.b.dx * c.b.v * dt;
        if (c.x > c.b.hw - 0.5) c.x = -c.b.hw + 0.5; if (c.x < -c.b.hw + 0.5) c.x = c.b.hw - 0.5;
        c.c.position.x = c.x;
      }
      // persen
      for (const q of presses) {
        const ph = pressPhase(q, ck);
        q.head.position.y = 3.8 - ph.y * 3.4 + (ph.s === 'waarschuwing' ? Math.sin(t * 60) * 0.04 : 0);
        const danger = ph.s === 'waarschuwing' || ph.s === 'omlaag' || ph.s === 'beneden';
        q.shadow.material.opacity = danger ? 0.35 + Math.abs(Math.sin(t * 12)) * 0.3 : 0;
        if (ph.s === 'beneden' && q.last !== 'beneden') zone.onStamp?.(q);
        q.last = ph.s; q.state = ph.s;
      }
      // elektrische vloeren
      for (let g = 0; g < 2; g++) {
        const s = floorState(g, ck), m = floorMs[g];
        if (s === 'waarschuwing' && zone.floorState[g] !== 'waarschuwing') zone.onFloorWarn?.(g);
        if (s === 'aan' && zone.floorState[g] !== 'aan') zone.onFloorOn?.(g);
        zone.floorState[g] = s;
        if (s === 'aan') { m.color.setHex(0x1c7ed6); m.emissive.setHex(0x1c7ed6); m.emissiveIntensity = 0.6 + Math.abs(Math.sin(t * 25)) * 0.5; }
        else if (s === 'waarschuwing') { const on = Math.sin(t * 14) > 0; m.color.setHex(on ? 0xffd43b : 0x5c5f66); m.emissive.setHex(on ? 0xf59f00 : 0x000000); m.emissiveIntensity = 0.5; }
        else { m.color.setHex(0x5c5f66); m.emissive.setHex(0x000000); }
      }
      let si = 0;
      for (const f of floorTiles) {
        if (zone.floorState[f.g] !== 'aan') continue;
        for (let k = 0; k < 6 && si < sparks.length; k++, si++) sparks[si].position.set((Math.random() - 0.5) * FLOOR_HW * 2, 0.2 + Math.random() * 0.4, f.z + (Math.random() - 0.5) * FLOOR_HD * 2);
      }
      for (; si < sparks.length; si++) sparks[si].position.y = -5;
      // stroomtegels in de arena
      for (const p of pads) {
        if (!p.on) continue;
        p.t += dt;
        if (p.t < p.warnT) { p.m.material.color.setHex(Math.sin(p.t * 16) > 0 ? 0xffd43b : 0x5c5f66); p.m.material.opacity = 0.65; }
        else if (p.t < p.warnT + p.onT) { if (!p.live) { p.live = true; zone.onPadOn?.(p); } p.m.material.color.setHex(0x4dabf7); p.m.material.opacity = 0.6 + Math.abs(Math.sin(t * 25)) * 0.35; }
        else { p.on = false; p.live = false; p.m.visible = false; }
      }
      for (const c of chests) {
        if (c.opened && c.k < 1) { c.k = Math.min(1, c.k + dt * 2.2); c.lid.rotation.x = -1.9 * c.k; }
      }
      for (let i = 0; i < screens.length; i++) screens[i].material.color.setHSL(((t * 0.15 + i * 0.13) % 1), 0.7, 0.45);
      for (let i = 0; i < lampMs.length; i++) lampMs[i].color.setHex(Math.floor(t * 4 + i) % 2 ? 0xff922b : 0x5c2a00);
    },
  };
  return zone;
}

let boltTex = null;
function boltTexture() {
  if (boltTex) return boltTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd43b';
  g.beginPath(); g.moveTo(36, 2); g.lineTo(12, 36); g.lineTo(30, 36); g.lineTo(24, 62); g.lineTo(52, 24); g.lineTo(34, 24); g.closePath(); g.fill();
  boltTex = new THREE.CanvasTexture(c);
  return boltTex;
}
