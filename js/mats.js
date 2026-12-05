// De vijanden van De Robotfabriek (idee van Dex):
//   - ACHTERVOLG-ROBOTS: rijden rond. Zien ze je? Dan wordt hun oog ROOD (!) en komen ze je achterna.
//   - BIG BOY MATS: de gekke robotbaas met een COMPUTERBREIN (onder een glazen koepel op zijn hoofd).
//     Hij schiet TELEFOONS uit zijn mond! Hij vecht in 3 fases:
//       Fase 1 (alles):      Telefoonwaaier (rode strepen = daar vliegen telefoons), Belbommen (oranje rondjes = daar
//                            landt een telefoon die TRING-BOEM doet) en de Robotrace (gele streep = hij rolt op je af;
//                            botst hij tegen de rand? Dan is hij duizelig = dubbele schade!).
//       Fase 2 (bij 2/3):    "Computerbrein overbelast!" Hij zet STROOMTEGELS aan (geel knipperen = snel eraf)
//                            en roept 2 achtervolg-robots. Meer telefoons.
//       Fase 3 (bij 1/3):    "ERROR-MODUS!" Hij is boos: sneller, klappen doen 2 hartjes, en de Telefoontornado
//                            (telefoons alle kanten op). Daarna is zijn brein OVERVERHIT: dubbele schade!
//   Hulp-robots van Mats geven altijd een hartje (zo blijft het eerlijk).
import * as THREE from 'three';
import { mat } from './characters.js';
import { difficulty } from './difficulty.js';
import { collide } from './physics.js';

export const PHONE_SPEED = 11;
const keepIn = (o, c, r) => {
  const d = Math.hypot(o.x - c.x, o.z - c.z);
  if (d > r) { o.x = c.x + (o.x - c.x) / d * r; o.z = c.z + (o.z - c.z) / d * r; }
};

// ---------- Telefoons (en de strepen en rondjes die zeggen waar ze komen) ----------
const PHONE_COLORS = [0xff6b9d, 0x4dabf7, 0xffd43b, 0x69db7c, 0xda77f2];
const caseGeo = new THREE.BoxGeometry(0.5, 0.86, 0.12), screenGeo = new THREE.PlaneGeometry(0.4, 0.62), btnGeo = new THREE.CircleGeometry(0.05, 8);
const stripGeo = new THREE.PlaneGeometry(0.6, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5);
const ringGeo = new THREE.RingGeometry(1.25, 1.55, 22).rotateX(-Math.PI / 2), fillGeo = new THREE.CircleGeometry(1.55, 22).rotateX(-Math.PI / 2);
export function makePhones(group) {
  const phones = [], strips = [], marks = [];
  const screenM = new THREE.MeshBasicMaterial({ color: 0xc5f6fa }), btnM = new THREE.MeshBasicMaterial({ color: 0x212529 });
  const getPhone = () => {
    let f = phones.find((q) => !q.on);
    if (!f) {
      const m = new THREE.Group();
      const c = new THREE.Mesh(caseGeo, mat(PHONE_COLORS[phones.length % PHONE_COLORS.length], { flatShading: true }));
      const s = new THREE.Mesh(screenGeo, screenM); s.position.z = 0.065;
      const b = new THREE.Mesh(btnGeo, btnM); b.position.set(0, -0.36, 0.066);
      m.add(c, s, b); m.scale.setScalar(1.25);
      group.add(m); f = { m }; phones.push(f);
    }
    return f;
  };
  const P = {
    phones, strips, marks,
    // rode streep: hier gaat zo een telefoon vliegen
    warn(x, z, dx, dz, len = 14, T = 0.8) {
      let s = strips.find((q) => !q.on);
      if (!s) {
        const m = new THREE.Mesh(stripGeo, new THREE.MeshBasicMaterial({ color: 0xff4d6d, transparent: true, opacity: 0.5, depthWrite: false }));
        group.add(m); s = { m }; strips.push(s);
      }
      s.on = true; s.t = 0; s.T = T;
      s.m.visible = true; s.m.position.set(x, 0.06, z); s.m.rotation.y = Math.atan2(dx, dz); s.m.scale.set(1, 1, len);
      return s;
    },
    // een telefoon recht vooruit
    fire(x, z, dx, dz, speed = PHONE_SPEED) {
      const l = Math.hypot(dx, dz) || 1, f = getPhone();
      f.on = true; f.lob = false; f.t = 0; f.x = x; f.z = z; f.y = 1.3; f.vx = dx / l * speed; f.vz = dz / l * speed;
      f.m.visible = true; f.m.position.set(x, f.y, z);
      return f;
    },
    // een belbom: vliegt in een boog en landt op het oranje rondje
    lob(x, z, tx, tz, T = 1.3) {
      const f = getPhone();
      f.on = true; f.lob = true; f.t = 0; f.T = T; f.sx = x; f.sz = z; f.tx = tx; f.tz = tz;
      let k = marks.find((q) => !q.on);
      if (!k) {
        const g = new THREE.Group();
        const r = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff922b, transparent: true, opacity: 0.85, depthWrite: false }));
        const fl = new THREE.Mesh(fillGeo, new THREE.MeshBasicMaterial({ color: 0xff922b, transparent: true, opacity: 0.25, depthWrite: false }));
        g.add(r, fl); group.add(g); k = { g, r, fl }; marks.push(k);
      }
      k.on = true; k.g.visible = true; k.g.position.set(tx, 0.07, tz); f.mark = k;
      f.m.visible = true; f.m.position.set(x, 3, z);
      return f;
    },
    update(t, dt, game) {
      for (const s of strips) {
        if (!s.on) continue;
        s.t += dt;
        s.m.material.opacity = 0.25 + Math.abs(Math.sin(s.t * 16)) * 0.45;
        if (s.t >= s.T) { s.on = false; s.m.visible = false; }
      }
      const p = game?.player?.pos;
      for (const f of phones) {
        if (!f.on) continue;
        f.t += dt;
        f.m.rotation.y += dt * 9; f.m.rotation.z = Math.sin(t * 40) * 0.2; // trillen: TRING TRING!
        if (f.lob) {
          const k = Math.min(1, f.t / f.T);
          f.m.position.set(f.sx + (f.tx - f.sx) * k, 3 + Math.sin(k * Math.PI) * 5 - k * 2.6, f.sz + (f.tz - f.sz) * k);
          f.mark.fl.scale.setScalar(Math.max(0.05, k));
          f.mark.r.material.opacity = 0.5 + Math.abs(Math.sin(t * 14)) * 0.4;
          if (k >= 1) {
            f.on = false; f.m.visible = false; f.mark.on = false; f.mark.g.visible = false;
            game?.fx?.poof?.({ x: f.tx, z: f.tz }, 0xff922b, 1.2);
            game?.sfx?.ring?.();
            if (p && Math.hypot(p.x - f.tx, p.z - f.tz) < 1.55) game.hurtPlayer?.(1, f.tx, f.tz, 9);
          }
          continue;
        }
        f.x += f.vx * dt; f.z += f.vz * dt;
        f.m.position.set(f.x, f.y, f.z);
        if (f.t > 2.2) { f.on = false; f.m.visible = false; continue; }
        if (p && Math.hypot(p.x - f.x, p.z - f.z) < 0.85) {
          f.on = false; f.m.visible = false;
          game.sfx?.ring?.();
          game.hurtPlayer?.(1, f.x - f.vx * 0.05, f.z - f.vz * 0.05, 8);
        }
      }
    },
    clear() { for (const q of [...phones, ...strips]) { q.on = false; q.m.visible = false; } for (const k of marks) { k.on = false; k.g.visible = false; } },
    remove() { for (const q of [...phones, ...strips]) group.remove(q.m); for (const k of marks) group.remove(k.g); },
  };
  return P;
}

// ================= Achtervolg-robot (gewone vijand) =================
export class ChaseRobot {
  constructor(group, x, z, opts = {}) {
    const D = difficulty('fabriek');
    this.D = D;
    this.kind = 'robot'; this.chaseRobot = true;
    this.color = 0xadb5bd;
    this.hp = this.maxHp = Math.round(4.5 * D.hp); // level 10 → 23
    this.r = 0.7; this.loot = 4;
    this.group = group; this.zone = opts.zone || null;
    this.home = { x: opts.hx ?? x, z: opts.hz ?? z };
    this.homeR = opts.homeR ?? 12;
    this.dead = false; this.removed = false; this.deadT = 0;
    this.flash = 0; this.invuln = 0; this.kx = 0; this.kz = 0; this.touchCool = 0;
    this.state = opts.chase ? 'chase' : 'patrol'; this.t = 0; this.alert = 0; this.ph = Math.random() * 6;
    this.speed = 4.4; // jij loopt 6: je kunt net ontsnappen!
    this.mesh = new THREE.Group();
    const metal = mat(0xadb5bd, { flatShading: true, metalness: 0.5, roughness: 0.4 });
    this.bodyM = metal;
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.8, 0.8), metal); body.position.y = 0.75; body.castShadow = true; this.mesh.add(body);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.5, 0.6), metal); head.position.y = 1.42; this.mesh.add(head);
    this.eyeM = new THREE.MeshBasicMaterial({ color: 0x4dabf7 });
    const eye = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.05), this.eyeM); eye.position.set(0, 1.45, 0.31); this.mesh.add(eye);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 4), mat(0x495057)); ant.position.y = 1.85; this.mesh.add(ant);
    this.bulbM = new THREE.MeshBasicMaterial({ color: 0xffd43b });
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 4), this.bulbM); bulb.position.y = 2.07; this.mesh.add(bulb);
    for (const sx of [-1, 1]) {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10), mat(0x212529)); wheel.rotation.z = Math.PI / 2; wheel.position.set(sx * 0.5, 0.28, 0); this.mesh.add(wheel);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.6), mat(0xf08c00)); arm.position.set(sx * 0.55, 0.85, 0.3); this.mesh.add(arm);
    }
    // uitroepteken als hij je ziet
    const c = document.createElement('canvas'); c.width = 32; c.height = 64;
    const g = c.getContext('2d'); g.fillStyle = '#ff3b3b'; g.font = 'bold 56px sans-serif'; g.textAlign = 'center'; g.fillText('!', 16, 54);
    this.bang = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false }));
    this.bang.scale.set(0.45, 0.9, 1); this.bang.position.y = 2.6; this.bang.visible = false; this.mesh.add(this.bang);
    this.mesh.position.set(x, 0, z);
    this.pos = this.mesh.position;
    group.add(this.mesh);
  }
  hurt(dmg, fromX, fromZ, game) {
    if (this.dead || this.invuln > 0) return false;
    this.hp -= dmg; this.flash = 0.12; this.invuln = 0.15;
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
    this.kx = dx / d * 7; this.kz = dz / d * 7;
    this.state = 'chase';
    game?.sfx?.beep?.();
    if (this.hp <= 0) { this.hp = 0; this.dead = true; game.onSlimeDefeated(this); }
    return true;
  }
  remove() {
    if (this.removed) return;
    this.removed = true;
    this.group.remove(this.mesh);
  }
  update(t, dt, game) {
    if (this.removed) return;
    if (this.dead) {
      this.deadT += dt;
      this.mesh.rotation.y += dt * 14; this.mesh.rotation.z = Math.min(1.4, this.deadT * 3);
      this.mesh.scale.setScalar(Math.max(0.01, 1 - this.deadT / 0.7));
      if (this.deadT > 0.75) this.remove();
      return;
    }
    const p = game.player.pos;
    this.invuln = Math.max(0, this.invuln - dt); this.flash = Math.max(0, this.flash - dt); this.touchCool = Math.max(0, this.touchCool - dt);
    this.bodyM.emissive.setHex(this.flash > 0 ? 0xffffff : 0x000000); this.bodyM.emissiveIntensity = this.flash > 0 ? 0.6 : 0;
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z, dist = Math.hypot(dx, dz) || 1;
    const pHome = Math.hypot(p.x - this.home.x, p.z - this.home.z);
    let mx = 0, mz = 0, sp = 0;
    if (this.state === 'patrol') {
      const a = t * 0.5 + this.ph;
      const gx = this.home.x + Math.cos(a) * 3, gz = this.home.z + Math.sin(a * 1.3) * 3;
      const ex = gx - this.pos.x, ez = gz - this.pos.z, ed = Math.hypot(ex, ez) || 1;
      mx = ex / ed; mz = ez / ed; sp = 1.6;
      if (dist < 10 && pHome < this.homeR) { this.state = 'alert'; this.alert = 0.55; game?.sfx?.beep?.(); }
    } else if (this.state === 'alert') {
      // heel even stilstaan: oog wordt rood, uitroepteken!
      this.alert -= dt;
      if (this.alert <= 0) this.state = 'chase';
    } else if (this.state === 'chase') {
      mx = dx / dist; mz = dz / dist; sp = this.speed;
      if (pHome > this.homeR + 3) this.state = 'patrol'; // te ver van huis: terug
    } else if (this.state === 'bump') {
      this.t -= dt; if (this.t <= 0) this.state = 'chase';
    }
    if (dist > this.r + 0.4 || this.state !== 'chase') { this.pos.x += mx * sp * dt; this.pos.z += mz * sp * dt; }
    if (this.kx || this.kz) {
      this.pos.x += this.kx * dt; this.pos.z += this.kz * dt;
      const f = Math.exp(-dt * 8); this.kx *= f; this.kz *= f;
      if (Math.hypot(this.kx, this.kz) < 0.2) this.kx = this.kz = 0;
    }
    keepIn(this.pos, this.home, this.homeR + 2);
    if (this.zone) collide(this.pos, this.r, this.zone);
    if (sp > 0) this.mesh.rotation.y = Math.atan2(mx, mz);
    const red = this.state === 'alert' || this.state === 'chase';
    this.eyeM.color.setHex(red ? 0xff3b3b : 0x4dabf7);
    this.bulbM.color.setHex(red && Math.sin(t * 16) > 0 ? 0xff3b3b : 0xffd43b);
    this.bang.visible = this.state === 'alert';
    this.mesh.position.y = Math.abs(Math.sin(t * 12 + this.ph)) * (sp > 2 ? 0.06 : 0.02);
    if (this.touchCool <= 0 && dist < this.r + 0.5) {
      game.hurtPlayer?.(1, this.pos.x, this.pos.z, 9); this.touchCool = 1.2;
      this.state = 'bump'; this.t = 0.9; this.kx = -dx / dist * 5; this.kz = -dz / dist * 5;
    }
  }
}

// een naambordje (getekend op een canvas)
function nameTag(text) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#212529'; g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#ffd43b'; g.font = 'bold 34px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 128, 34);
  return new THREE.CanvasTexture(c);
}

// ================= De baas: Big Boy Mats =================
export class BigBoyMats {
  constructor(group, x, z, arena, zone) {
    const D = difficulty('fabriek');
    this.D = D;
    this.mats = true; this.boss = true;
    this.name = 'Big Boy Mats'; this.kind = 'mats';
    this.color = 0xf08c00;
    this.hp = this.maxHp = Math.round(40 * D.bossHp * 1.6); // level 10 → 352 (Ufo Udo 120 + Alien Astro 150 = 270)
    this.r = 1.9; this.loot = 30;
    this.group = group; this.arena = arena; this.zone = zone;
    this.dead = false; this.removed = false; this.deadT = 0;
    this.flash = 0; this.invuln = 0; this.kx = 0; this.kz = 0; this.touchCool = 0;
    this.state = 'wait'; this.t = 0; this.cool = 1.6; this.next = 0;
    this.phase = 1; this.angry = false; this.summons = [2 / 3, 1 / 3];
    this.speed = 2.2 * D.speed; this.hitDamage = 1; this.rot = 0;

    // ---------- Mesh: een grote robot met een brein onder een glazen koepel ----------
    this.mesh = new THREE.Group();
    this.rig = new THREE.Group(); this.mesh.add(this.rig);
    const steel = mat(0x868e96, { flatShading: true, metalness: 0.5, roughness: 0.4 });
    const orange = mat(0xf08c00, { flatShading: true });
    const dark = mat(0x343a40, { flatShading: true });
    this.bodyM = steel;
    // benen
    this.legs = [];
    for (const sx of [-1, 1]) {
      const leg = new THREE.Group(); leg.position.set(sx * 0.7, 1.3, 0); this.rig.add(leg);
      const l = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.3, 0.7), dark); l.position.y = -0.6; leg.add(l);
      const foot = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.3, 1.1), orange); foot.position.set(0, -1.15, 0.12); leg.add(foot);
      this.legs.push(leg);
    }
    // romp met naambordje
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 1.6), steel); torso.position.y = 2.2; torso.castShadow = true; this.rig.add(torso);
    const belly = new THREE.Mesh(new THREE.BoxGeometry(2.45, 0.3, 1.65), orange); belly.position.y = 1.45; this.rig.add(belly);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.48), new THREE.MeshBasicMaterial({ map: nameTag('BIG BOY MATS') }));
    tag.position.set(0, 2.45, 0.81); this.rig.add(tag);
    // lampjes op zijn buik
    this.lights = [];
    for (let i = 0; i < 4; i++) {
      const l = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), new THREE.MeshBasicMaterial({ color: 0x69db7c }));
      l.position.set(-0.6 + i * 0.4, 1.9, 0.82); this.rig.add(l); this.lights.push(l);
    }
    // armen met grijpers
    this.arms = [];
    for (const sx of [-1, 1]) {
      const arm = new THREE.Group(); arm.position.set(sx * 1.45, 2.8, 0); this.rig.add(arm);
      const up = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.4, 0.45), dark); up.position.y = -0.6; arm.add(up);
      for (const fz of [-1, 1]) { const claw = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.45, 0.15), orange); claw.position.set(0, -1.45, fz * 0.16); arm.add(claw); }
      this.arms.push(arm);
    }
    // hoofd met grote ogen en een mond die open kan (daar komen de telefoons uit!)
    const head = new THREE.Group(); head.position.y = 3.35; this.rig.add(head); this.head = head;
    const skull = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 1.4), steel); skull.position.y = 0.55; head.add(skull);
    this.eyeM = new THREE.MeshBasicMaterial({ color: 0x66d9e8 });
    for (const sx of [-0.45, 0.45]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.1, 12), dark); ring.rotation.x = Math.PI / 2; ring.position.set(sx, 0.62, 0.71); head.add(ring);
      const eye = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), this.eyeM); eye.position.set(sx, 0.62, 0.77); head.add(eye);
    }
    // de mond: een zwart gat met een onderkaak
    const mouth = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.35), new THREE.MeshBasicMaterial({ color: 0x111111 })); mouth.position.set(0, 0.0, 0.71); head.add(mouth);
    this.jaw = new THREE.Group(); this.jaw.position.set(0, 0.12, 0.2); head.add(this.jaw);
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.1), steel); jaw.position.set(0, -0.14, 0.15); this.jaw.add(jaw);
    for (let i = -2; i <= 2; i++) { const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.06), mat(0xffffff)); tooth.position.set(i * 0.25, 0, 0.7); this.jaw.add(tooth); }
    // het computerbrein onder de glazen koepel
    this.brainM = mat(0xff8cc6, { flatShading: true, emissive: 0xc2255c, emissiveIntensity: 0.5 });
    const brain = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1), this.brainM); brain.scale.set(1.2, 0.8, 1); brain.position.y = 1.25; head.add(brain); this.brain = brain;
    const chipM = new THREE.MeshBasicMaterial({ color: 0x69db7c });
    for (let i = 0; i < 6; i++) { const chip = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.08), chipM); const a = i / 6 * Math.PI * 2; chip.position.set(Math.cos(a) * 0.5, 1.3, Math.sin(a) * 0.4); head.add(chip); }
    this.chipM = chipM;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.78, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x99e9f2, transparent: true, opacity: 0.35, roughness: 0.1 }));
    dome.position.y = 0.97; head.add(dome);
    // stoom als hij oververhit is
    this.steam = [];
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.18, 6, 4), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.6, depthWrite: false })); s.visible = false; head.add(s); this.steam.push(s); }
    this.mesh.position.set(x, 0, z);
    this.pos = this.mesh.position;
    group.add(this.mesh);
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.8, 16).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }));
    group.add(this.shadow);
    this.phones = makePhones(group);
  }

  inArena(p) { return Math.hypot(p.x - this.arena.x, p.z - this.arena.z) < this.arena.r + 0.3; }

  hurt(dmg, fromX, fromZ, game) {
    if (this.dead || this.invuln > 0) return false;
    if (dmg < 99 && this.state === 'wait') return false;
    this.hp -= this.state === 'dizzy' || this.state === 'hot' ? dmg * 2 : dmg; // duizelig of oververhit: dubbele schade!
    this.flash = 0.12; this.invuln = 0.16;
    const dx = this.pos.x - fromX, dz = this.pos.z - fromZ, d = Math.hypot(dx, dz) || 1;
    this.kx = dx / d * 2; this.kz = dz / d * 2;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.deadT = 0;
      this.phones.clear();
      game.onSlimeDefeated(this);
    }
    return true;
  }

  remove() {
    if (this.removed) return;
    this.removed = true;
    this.group.remove(this.mesh, this.shadow);
    this.phones.remove();
  }

  // telefoons uit zijn mond (vanaf zijn gezicht)
  mouthPos() { return { x: this.pos.x + Math.sin(this.rot) * 1.1, z: this.pos.z + Math.cos(this.rot) * 1.1 }; }

  update(t, dt, game) {
    if (this.removed) return;
    for (let i = 0; i < this.lights.length; i++) this.lights[i].material.color.setHex(Math.floor(t * 5 + i) % 2 ? 0x69db7c : (this.angry ? 0xff3b3b : 0xffd43b));
    this.chipM.color.setHex(Math.sin(t * 9) > 0 ? 0x69db7c : 0x2b8a3e);
    if (this.dead) {
      // kapot: vonken, draaien en in elkaar zakken
      this.deadT += dt;
      this.rig.rotation.z = Math.sin(this.deadT * 30) * 0.15;
      this.mesh.rotation.y += dt * 4;
      if (this.deadT > 1.0) this.mesh.scale.setScalar(Math.max(0.01, 1 - (this.deadT - 1.0) / 0.6));
      if (this.deadT > 1.65) this.remove();
      return;
    }
    const p = game.player.pos;
    this.touchCool = Math.max(0, this.touchCool - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    this.flash = Math.max(0, this.flash - dt);
    const weak = this.state === 'dizzy' || this.state === 'hot';
    this.bodyM.emissive.setHex(this.flash > 0 ? 0xffffff : (weak ? 0xffd43b : 0x000000));
    this.bodyM.emissiveIntensity = this.flash > 0 ? 0.6 : (weak ? 0.25 + Math.abs(Math.sin(t * 10)) * 0.25 : 0);
    this.brainM.emissiveIntensity = 0.4 + Math.abs(Math.sin(t * (this.angry ? 12 : 4))) * 0.6;
    this.eyeM.color.setHex(this.angry ? 0xff3b3b : (weak ? 0xffd43b : 0x66d9e8));
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z, dist = Math.hypot(dx, dz) || 1;

    if (this.state === 'wait') {
      this.rig.position.y = Math.sin(t * 2) * 0.04;
      this.rot = Math.atan2(dx, dz); this.mesh.rotation.y = this.rot;
      this.shadow.position.set(this.pos.x, 0.05, this.pos.z);
      if (this.inArena(p)) { this.state = 'idle'; this.t = 0; this.cool = 1.6; }
      this.phones.update(t, dt, game);
      return;
    }

    // ---------- fases ----------
    if (this.phase === 1 && this.hp <= this.maxHp * (2 / 3)) {
      this.phase = 2;
      game?.onBossPhase?.(this, '🧠 Big Boy Mats: "COMPUTERBREIN OVERBELAST! Stroom AAN!" Pas op voor gele tegels!');
    }
    if (this.phase === 2 && this.hp <= this.maxHp * (1 / 3)) {
      this.phase = 3; this.angry = true; this.hitDamage = this.D.bossDamage; this.speed *= 1.3;
      game?.onBossPhase?.(this, '🤖 Big Boy Mats: "ERROR! ERROR! ERROR-MODUS AAN!" Hij is boos: pas op voor de Telefoontornado!');
    }
    while (this.summons.length && this.hp <= this.maxHp * this.summons[0]) {
      this.summons.shift();
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const e = new ChaseRobot(this.group, this.arena.x + Math.cos(a) * 7, this.arena.z + Math.sin(a) * 7, { hx: this.arena.x, hz: this.arena.z, homeR: this.arena.r - 1, zone: this.zone, chase: true });
        e.helper = true;
        game?.addEnemy?.(e);
      }
      game?.onBossPhase?.(this, '🤖 Big Boy Mats roept zijn robots!');
    }

    this.cool = Math.max(0, this.cool - dt);
    this.t += dt;
    let walking = false;
    this.jaw.rotation.x = 0;

    if (this.state === 'idle') {
      if (dist > 4) { this.pos.x += dx / dist * this.speed * dt; this.pos.z += dz / dist * this.speed * dt; walking = true; }
      this.rot = Math.atan2(dx, dz);
      if (this.cool <= 0) {
        // welke aanval? fase 1: 3 aanvallen, fase 2: + stroomtegels, fase 3: + telefoontornado
        const list = this.phase === 1 ? ['fan', 'lob', 'race'] : this.phase === 2 ? ['fan', 'zap', 'lob', 'race'] : ['fan', 'tornado', 'zap', 'race', 'lob'];
        const pick = list[this.next % list.length]; this.next++;
        this.t = 0; this.state = pick;
        if (pick === 'fan') {
          const n = this.phase === 1 ? 3 : this.phase === 2 ? 5 : 7, base = Math.atan2(dx, dz), m = this.mouthPos();
          this.dirs = [];
          for (let i = 0; i < n; i++) { const an = base + (i - (n - 1) / 2) * 0.3; this.dirs.push([Math.sin(an), Math.cos(an)]); }
          for (const [ux, uz] of this.dirs) this.phones.warn(m.x, m.z, ux, uz, 15, 0.85);
        } else if (pick === 'lob') { this.lobbed = 0; this.lobT = 0; }
        else if (pick === 'race') { this.rx = dx / dist; this.rz = dz / dist; this.phones.warn(this.pos.x, this.pos.z, this.rx, this.rz, 20, 0.9); }
        else if (pick === 'zap') {
          const n = this.phase === 2 ? 4 : 6;
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.random(), r = i === 0 ? 0 : 2.6 + Math.random() * 2.5;
            let x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
            const o = { x, z }; keepIn(o, this.arena, this.arena.r - 1.4);
            this.zone?.zapPad?.(o.x, o.z, 1.3, 1.5);
          }
          game?.sfx?.buzz?.();
        } else if (pick === 'tornado') { this.spinShots = 0; this.spinT = 0.4; }
      }
    } else if (this.state === 'fan') {
      this.jaw.rotation.x = 0.6; // mond open!
      if (this.t >= 0.85 && this.dirs) {
        const m = this.mouthPos();
        for (const [ux, uz] of this.dirs) this.phones.fire(m.x, m.z, ux, uz, PHONE_SPEED + (this.angry ? 2 : 0));
        this.dirs = null; game.sfx?.ring?.();
      }
      if (this.t > 1.3) { this.state = 'idle'; this.cool = this.angry ? 1.1 : 1.7; }
    } else if (this.state === 'lob') {
      // belbommen: telefoons in een boog naar jou toe (oranje rondje = daar landt er een)
      this.jaw.rotation.x = 0.5;
      this.rot = Math.atan2(dx, dz);
      const n = this.phase === 1 ? 3 : this.phase === 2 ? 4 : 6;
      this.lobT -= dt;
      if (this.lobbed < n && this.lobT <= 0) {
        const a = Math.random() * Math.PI * 2, r = this.lobbed === 0 ? 0 : 1.6 + Math.random() * 2.4;
        const o = { x: p.x + Math.cos(a) * r, z: p.z + Math.sin(a) * r }; keepIn(o, this.arena, this.arena.r - 0.8);
        const m = this.mouthPos();
        this.phones.lob(m.x, m.z, o.x, o.z, 1.35);
        game.sfx?.boing?.(0.7);
        this.lobbed++; this.lobT = 0.28;
      }
      if (this.lobbed >= n && this.t > 1.8) { this.state = 'idle'; this.cool = this.angry ? 1.2 : 1.8; }
    } else if (this.state === 'race') {
      // eerst de gele/rode streep, dan rolt hij heel hard rechtdoor
      this.rot = Math.atan2(this.rx, this.rz);
      if (this.t > 0.9) {
        const v = this.angry ? 15 : 12.5;
        this.pos.x += this.rx * v * dt; this.pos.z += this.rz * v * dt;
        this.rig.rotation.x = 0.25;
        const d = Math.hypot(this.pos.x - this.arena.x, this.pos.z - this.arena.z);
        if (d > this.arena.r - 1.6 || this.t > 2.6) {
          // BOTS! tegen de rand: duizelig
          keepIn(this.pos, this.arena, this.arena.r - 1.6);
          game.sfx?.slam?.(); game?.shake?.(0.6);
          this.rig.rotation.x = 0;
          this.state = 'dizzy'; this.t = 0;
        }
        if (this.touchCool <= 0 && dist < this.r + 0.6) { game?.hurtPlayer?.(this.hitDamage, this.pos.x, this.pos.z, 15); this.touchCool = 1.1; }
      }
    } else if (this.state === 'dizzy') {
      this.rig.rotation.z = Math.sin(this.t * 8) * 0.15;
      if (this.t > (this.angry ? 1.6 : 2.0)) { this.state = 'idle'; this.cool = this.angry ? 0.9 : 1.4; this.rig.rotation.z = 0; }
    } else if (this.state === 'zap') {
      this.arms[0].rotation.x = this.arms[1].rotation.x = -2.6; // armen omhoog: STROOM!
      if (this.t > 2.0) { this.state = 'idle'; this.cool = this.angry ? 0.9 : 1.3; this.arms[0].rotation.x = this.arms[1].rotation.x = 0; }
    } else if (this.state === 'tornado') {
      // telefoontornado: hij draait rond en schiet telefoons alle kanten op (rode strepen eerst!)
      this.jaw.rotation.x = 0.6;
      this.spinT -= dt;
      this.rot += dt * 2.2;
      if (this.spinShots < 4 && this.spinT <= 0) {
        const m = { x: this.pos.x, z: this.pos.z };
        const dirs = [];
        for (let i = 0; i < 6; i++) { const an = (i / 6) * Math.PI * 2 + this.spinShots * 0.5; dirs.push([Math.sin(an), Math.cos(an)]); }
        for (const [ux, uz] of dirs) this.phones.warn(m.x, m.z, ux, uz, 14, 0.6);
        this.pending = { m, dirs, T: 0.6 };
        this.spinShots++; this.spinT = 0.95;
      }
      if (this.pending) {
        this.pending.T -= dt;
        if (this.pending.T <= 0) {
          for (const [ux, uz] of this.pending.dirs) this.phones.fire(this.pending.m.x, this.pending.m.z, ux, uz, PHONE_SPEED - 1);
          this.pending = null; game.sfx?.ring?.();
        }
      }
      if (this.spinShots >= 4 && !this.pending && this.spinT <= 0.3) {
        // brein oververhit! stoom! dubbele schade
        this.state = 'hot'; this.t = 0;
        game?.onBossPhase?.(this, '♨️ Het brein van Big Boy Mats is OVERVERHIT! Nu raken: dubbele schade!');
      }
    } else if (this.state === 'hot') {
      this.rig.rotation.z = Math.sin(this.t * 6) * 0.1;
      if (this.t > 2.6) { this.state = 'idle'; this.cool = 1.0; this.rig.rotation.z = 0; }
    }
    // stoom uit zijn koepel
    for (let i = 0; i < this.steam.length; i++) {
      const s = this.steam[i];
      s.visible = this.state === 'hot';
      if (s.visible) { const k = (this.t * 0.8 + i / this.steam.length) % 1; s.position.set(Math.sin(i * 2) * 0.3, 1.6 + k * 1.5, Math.cos(i * 2) * 0.3); s.material.opacity = 0.6 * (1 - k); s.scale.setScalar(0.6 + k); }
    }

    if (this.kx || this.kz) {
      this.pos.x += this.kx * dt; this.pos.z += this.kz * dt;
      const f = Math.exp(-dt * 8); this.kx *= f; this.kz *= f;
      if (Math.hypot(this.kx, this.kz) < 0.2) this.kx = this.kz = 0;
    }
    keepIn(this.pos, this.arena, this.arena.r - 1.5);
    this.mesh.rotation.y = this.rot;
    this.shadow.position.set(this.pos.x, 0.05, this.pos.z);
    // lopen: benen en armen bewegen
    const sw = walking ? Math.sin(t * 6) * 0.45 : 0;
    this.legs[0].rotation.x = sw; this.legs[1].rotation.x = -sw;
    if (this.state !== 'zap') { this.arms[0].rotation.x = -sw * 0.6; this.arms[1].rotation.x = sw * 0.6; }
    this.rig.position.y = walking ? Math.abs(Math.sin(t * 6)) * 0.08 : 0;
    if (this.touchCool <= 0 && this.state !== 'race' && dist < this.r + 0.5) { game?.hurtPlayer?.(1, this.pos.x, this.pos.z, 12); this.touchCool = 1.1; }
    this.phones.update(t, dt, game);
  }
}
