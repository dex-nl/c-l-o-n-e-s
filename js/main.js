// C.L.O.N.E.S - hier start het spel en draait de spel-lus.
import * as THREE from 'three';
import { createWorld, makeGear } from './world.js';
import { createForest } from './forest.js';
import { createCave } from './cave.js';
import { createCity } from './city.js';
import { createDesert } from './desert.js';
import { createPyramid } from './pyramid.js';
import { Scorpion } from './scorpion.js';
import { createMaze } from './maze.js';
import { Bram } from './bram.js';
import { createVolcano } from './volcano.js';
import { Dragon, ICE_DRAGON } from './dragon.js';
import { createIce, ICE_GRIP, WARM_MAX } from './ice.js';
import { Snowman } from './snowman.js';
import { createCastle } from './castle.js';
import { Ghost } from './ghosts.js';
import { GhostKing } from './ghostking.js';
import { createJungle } from './jungle.js';
import { Ape } from './ape.js';
import { createSpace, JUMP_V, GRAVITY, SPACE_GRIP, AIR_GRIP, FALL_Y } from './space.js';
import { Ufo, AlienBoss, LaserAlien, makeLasers } from './ufo.js';
import { createFactory } from './factory.js';
import { ChaseRobot, BigBoyMats } from './mats.js';
import { createSea, AIR_MAX, BUBBLE_AIR, SURFACE } from './sea.js';
import { Shark, Jelly } from './seacreatures.js';
import { Squid } from './squid.js';
import { buildTreasureMap } from './treasure.js';
import { createJobs } from './jobs.js';
import { secretCode, PRIVATE_REWARD } from './secret.js';
import { collide } from './physics.js';
import { fmt } from './format.js';
import { difficulty } from './difficulty.js';
import { buildCityShop, itemInfo, SHIRTS, DEFAULT_SHIRT, TOYS, CANDIES, BOOKS } from './cityshop.js';
import { makeSignpost } from './props.js';
import { Robot } from './robot.js';
import { buildCarShop, CARS } from './autowinkel.js';
import { MyCar, KICKFLIP_MIN_ALT, CAR_R } from './drive.js';
import { Player } from './player.js';
import { makeBolt, makeKoopman, makeOma, Dog } from './npc.js';
import { Controls } from './controls.js';
import { loadSave, writeSave, SAVE_KEY, SECRET_CODES, CODE_REWARDS, MAX_CRYSTALS, LEVER_IDS } from './save.js';
import { ui } from './ui.js';
import { GEARS_NEEDED, TEAM_SIZE, reached, maxClones, questText, boltHasNews, linesFor, isCityDone, SUN_STONE_IDS, MAP_PIECES_TOTAL,
  JOBS, jobInfo, nextJob, bertHasNews } from './quest.js';
import { CloneSquad } from './clones.js';
import { Effects } from './effects.js';
import { Slime, SLIME_COLORS } from './enemies.js';
import { Pickups } from './pickups.js';
import { buildShop } from './shop.js';
import { buildBackpack } from './backpack.js';
import { makeCode, readCode } from './voortgang.js';
import { buildMap } from './map.js';
import { createNet, playerName, PLAYER_COLORS } from './net.js';
import { sfx, setSoundOn, setMusicOn, playMusic } from './sound.js';

const TALK_DISTANCE = 3.2;
const CLONE_DISTANCE = 2.2; // zo dicht moet je bij de voorkant van de machine staan
const SWORD_REACH = 2.1;    // zo ver komt je zwaard
const canvas = document.getElementById('game');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
} catch (e) {
  ui.showError('Oeps! Deze browser kan geen 3D laten zien. Probeer Safari of Chrome.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

// ---------- Scène, licht, lucht en camera ----------
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xc4ebf8, 35, 80);
const hemi = new THREE.HemisphereLight(0xdff6ff, 0x6a994e, 1.2);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
// Een lantaarn die met je meeloopt (alleen in de grot)
const lantern = new THREE.PointLight(0xffd6a0, 28, 13, 1.5);
scene.add(lantern);

// De lucht: een grote bol met een kleurverloop van boven naar de horizon
const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 24, 12), new THREE.ShaderMaterial({
  uniforms: { top: { value: new THREE.Color() }, bottom: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform vec3 top; uniform vec3 bottom; varying vec3 vPos;
    void main() { float h = clamp(normalize(vPos).y * 1.8 + 0.15, 0.0, 1.0); gl_FragColor = vec4(mix(bottom, top, h), 1.0);
    #include <colorspace_fragment>
    }`,
  side: THREE.BackSide, depthWrite: false,
}));
scene.add(sky);

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 400);
const CAM_OFFSET = new THREE.Vector3(0, 9, 11);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- De zones: dorp, bos en grot ----------
// Er is altijd maar één zone zichtbaar. Ze liggen allemaal op dezelfde plek.
const zones = {};
function addZone(make) {
  const group = new THREE.Group();
  group.visible = false;
  scene.add(group);
  const z = make(group);
  z.group = group;
  z.npcs = z.npcs || [];
  z.talkables = z.talkables || [];
  zones[z.id] = z;
  return z;
}
const world = addZone((g) => Object.assign(createWorld(g), {
  id: 'dorp', name: 'Het Dorp', music: 'dorp',
  env: { sky: [0x58b4ea, 0xcdeefa], fog: [0xcdeefa, 35, 85], hemi: [0xdff6ff, 0x6a994e, 1.2], sun: [0xfff2d6, 2.2], cam: [0, 9, 11] },
}));
const forest = addZone(createForest);
const cave = addZone(createCave);
const city = addZone(createCity); // De Stad (idee van Joshua)
const cityJobs = createJobs(city); // de klusjes van Burgemeester Bert (idee van Dex)
const desert = addZone(createDesert); // De Grote Woestijn (hoofdstuk 3, idee van Dex)
const pyramid = addZone(createPyramid); // binnen in de Grote Piramide
const maze = addZone(createMaze); // Het Doolhof (hoofdstuk 4, idee van Dex)
const volcano = addZone(createVolcano); // De Vulkaan (hoofdstuk 5, idee van Dex). Geen auto's hier!
const sea = addZone(createSea); // De Onderwaterwereld (hoofdstuk 6, idee van Dex). Zwemmen! Geen auto's hier.
const ice = addZone(createIce); // De IJswereld (hoofdstuk 7, idee van Dex). Glad ijs en sneeuwstormen! Geen auto's hier.
const castle = addZone(createCastle); // Het Spookkasteel (hoofdstuk 8, idee van Dex). Spoken, sleutels en ridders! Geen auto's hier.
const jungle = addZone(createJungle); // De Junglewereld (hoofdstuk 9, idee van Dex). Lianen, tempels en een reuzenaap! Geen auto's hier.
const space = addZone(createSpace); // De Ruimtewereld (hoofdstuk 10, idee van Dex). Planeten, springen, meteorieten en aliens! Geen auto's hier.
const factory = addZone(createFactory); // De Robotfabriek (hoofdstuk 11, idee van Dex). Lopende banden, persen, stroom en robots! Geen auto's hier.

// Dorpelingen
const bolt = makeBolt(world.group, world.npcSpot);
const koopman = makeKoopman(world.group, world.spots.koopman);
const oma = makeOma(world.group, world.spots.oma);
const hond = new Dog(world.group, world.spots.hond);
world.colliders.push({ x: world.npcSpot.x, z: world.npcSpot.z, r: 0.5 }, { x: koopman.pos.x, z: koopman.pos.z, r: 0.45 });
world.npcs = [bolt, koopman, oma, hond];
world.talkables = [...world.npcs, makeSignpost(world.group, {
  id: 'bord-stad', x: 10.6, z: -1.6, rot: -0.25, title: 'DE STAD →', color: '#e76f51',
  lines: ['NAAR DE STAD', 'Loop rechtdoor naar de regenboogpoort.', 'In De Stad: een speelgoedwinkel, een snoepwinkel, een kledingwinkel en een boekwinkel!'],
})];

// Op de kaart
world.mapItems = [{ x: 5, z: 10, r: 4.2, color: '#4fb3e8' }, { x: 0, z: 0, r: 1.3, color: '#9aa0a6' }];
world.labels = [
  { x: -4.6, z: -14.5, text: 'Clonemachine' }, { x: 0, z: -21, text: 'Poort' },
  { x: 7, z: 0.2, text: 'Kraam' }, { x: 5, z: 10, text: 'Vijver' }, { x: 20.5, z: 0, text: 'De Stad' },
  { x: -20, z: 0, text: 'Woestijn', show: () => world.desertVisible() },
];
forest.labels = [{ x: 0, z: -20, text: 'Grotdeur' }, { x: 0, z: 21, text: 'Naar het dorp' }];
cave.labels = [{ x: 0, z: 15, text: 'Ingang' }, { x: 0, z: -15, text: 'Koningszaal' }];

// Uitgangen: waar kom je in een andere zone?
world.exits = [{
  x: 0, z: -22.4, r: 1.6, to: 'bos', spawn: () => forest.spawns.fromDorp,
  open: () => reached(state.quest, 'zwaard'), closedMsg: 'De poort is op slot. Misschien weet Professor Bolt meer...',
}, {
  x: 22.4, z: 0, r: 1.6, to: 'stad', spawn: () => city.spawns.fromDorp, open: () => true, // De Stad is altijd open
}];
// De woestijnpoort (westkant): eerst moet hij verschijnen (De Stad uitgespeeld), dan moet hoofdstuk 2 klaar zijn
const desertVisible = () => isCityDone(state) || reached(state.quest, 'woestijn');
world.exits.push({
  x: -22.4, z: 0, r: 1.6, to: 'woestijn', spawn: () => desert.spawns.fromDorp, active: desertVisible,
  open: () => reached(state.quest, 'woestijn'),
  get closedMsg() { return reached(state.quest, 'held') ? 'De poort is op slot. Praat eerst met Professor Bolt!' : 'De woestijnpoort is op slot. Versla eerst Koning Slijm in het Slijmbos!'; },
});
desert.exits = [
  { x: desert.exit.x, z: desert.exit.z, r: 1.4, to: 'dorp', spawn: () => world.spots.uitWoestijn, open: () => true },
  { x: desert.door.x, z: desert.door.z, r: 1.0, to: 'piramide', spawn: () => pyramid.spawns.fromWoestijn, open: () => desert.doorOpen, closedMsg: 'De deur zit dicht. Laat eerst de 3 zonnestenen schijnen!' },
];
// De groene poort naar Het Doolhof (verschijnt als je stukje 1 van de schatkaart hebt)
const mazeVisible = () => state.mapPieces.includes('woestijn') || reached(state.quest, 'kaart');
desert.exits.push({ x: desert.mazePortal.x, z: desert.mazePortal.z, r: 1.4, to: 'doolhof', spawn: () => maze.spawns.fromWoestijn, active: mazeVisible, open: () => true });
maze.exits = [{ x: maze.exit.x, z: maze.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromDoolhof, open: () => true }];
// De rode poort naar De Vulkaan (verschijnt als Bladkoning Bram verslagen is)
const volcanoVisible = () => state.maze.bram || state.mapPieces.includes('doolhof');
desert.exits.push({ x: desert.volcanoPortal.x, z: desert.volcanoPortal.z, r: 1.4, to: 'vulkaan', spawn: () => volcano.spawns.fromWoestijn, active: volcanoVisible, open: () => true });
volcano.exits = [{ x: volcano.exit.x, z: volcano.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromVulkaan, open: () => true }];
// De blauwe poort naar De Onderwaterwereld, bij de oase (verschijnt als Vuurdraak Vonk verslagen is)
const seaVisible = () => state.volcano.dragon || state.mapPieces.includes('vulkaan');
desert.exits.push({ x: desert.seaPortal.x, z: desert.seaPortal.z, r: 1.4, to: 'onderwater', spawn: () => sea.spawns.fromWoestijn, active: seaVisible, open: () => true });
sea.exits = [{ x: sea.exit.x, z: sea.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromZee, open: () => true }];
// De witte poort naar De IJswereld, tegenover de oase (verschijnt als Reuzeninktvis Inka verslagen is)
const iceVisible = () => state.sea.squid || state.mapPieces.includes('onderwater');
desert.exits.push({ x: desert.icePortal.x, z: desert.icePortal.z, r: 1.4, to: 'ijs', spawn: () => ice.spawns.fromWoestijn, active: iceVisible, open: () => true });
ice.exits = [{ x: ice.exit.x, z: ice.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromIjs, open: () => true }];
// De paarse poort naar Het Spookkasteel, bij de ingang van de woestijn (verschijnt als IJsdraak IJzel verslagen is)
const castleVisible = () => state.ice.dragon || state.mapPieces.includes('ijs');
desert.exits.push({ x: desert.castlePortal.x, z: desert.castlePortal.z, r: 1.4, to: 'spook', spawn: () => castle.spawns.fromWoestijn, active: castleVisible, open: () => true });
castle.exits = [{ x: castle.exit.x, z: castle.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromSpook, open: () => true }];
// De groene poort naar De Junglewereld, rechts bij de ingang van de woestijn (verschijnt als Spookkoning Sjaak verslagen is)
const jungleVisible = () => state.castle.king || state.mapPieces.includes('spook');
desert.exits.push({ x: desert.junglePortal.x, z: desert.junglePortal.z, r: 1.4, to: 'jungle', spawn: () => jungle.spawns.fromWoestijn, active: jungleVisible, open: () => true });
jungle.exits = [{ x: jungle.exit.x, z: jungle.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromJungle, open: () => true }];
// De sterrenpoort naar De Ruimtewereld, rechts van het grote pad (verschijnt als Reuzenaap Rokko verslagen is)
const spaceVisible = () => state.jungle.ape || state.mapPieces.includes('jungle');
desert.exits.push({ x: desert.spacePortal.x, z: desert.spacePortal.z, r: 1.4, to: 'ruimte', spawn: () => space.spawns.fromWoestijn, active: spaceVisible, open: () => true });
space.exits = [{ x: space.exit.x, z: space.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromRuimte, open: () => true }];
// De fabriekspoort naar De Robotfabriek, links van het grote pad (verschijnt als Alien Astro verslagen is)
const factoryVisible = () => state.ruimte.alien || state.mapPieces.includes('ruimte');
desert.exits.push({ x: desert.factoryPortal.x, z: desert.factoryPortal.z, r: 1.4, to: 'fabriek', spawn: () => factory.spawns.fromWoestijn, active: factoryVisible, open: () => true });
factory.exits = [{ x: factory.exit.x, z: factory.exit.z, r: 1.4, to: 'woestijn', spawn: () => desert.spawns.fromFabriek, open: () => true }];
pyramid.exits = [{ x: pyramid.exit.x, z: pyramid.exit.z, r: 1.0, to: 'woestijn', spawn: () => desert.spawns.fromPiramide, open: () => true }];
city.exits = [{ x: city.exit.x, z: city.exit.z, r: 1.4, to: 'dorp', spawn: () => world.spots.uitStad, open: () => true }];
forest.exits = [
  { x: 0, z: 22.6, r: 1.4, to: 'dorp', spawn: () => world.spots.uitBos, open: () => true },
  { x: 0, z: -22.3, r: 1.1, to: 'grot', spawn: () => cave.spawns.fromBos, open: () => forest.doorOpen },
];
cave.exits = [{ x: cave.exit.x, z: cave.exit.z, r: 1.0, to: 'bos', spawn: () => forest.spawns.fromGrot, open: () => true }];

// ---------- Speler, clones en effecten ----------
const player = new Player(scene);
const squad = new CloneSquad(scene);
const fx = new Effects(scene);
const pickups = new Pickups(scene);
const robot = new Robot(scene);
const myCar = new MyCar(city.group, city.colliders); // jouw eigen auto (alleen in De Stad)
let driving = false;
let driveToastCd = 0; // hoe lang tot we weer zeggen: met de auto kun je niet door de poort
const state = loadSave();
const hadSave = (() => { try { return !!localStorage.getItem(SAVE_KEY); } catch (e) { return false; } })();
let hearts = state.maxHearts;
let boost = 0; // hoe lang het Raketsnoep nog werkt (seconden)

// De autootjes in De Stad stoppen voor de speler, de clones en Robotje Bliep
city.getPeople = () => [...(driving && myCar.alt > 1.5 ? [] : [player.pos]), ...squad.list.map((c) => c.pos), ...(robot.g.visible ? [robot.pos] : []), ...(myCar.model && !driving ? [myCar.parkedA, myCar.parkedB] : [])];
let lastHonk = 0;
city.onHonk = () => {
  sfx.toet();
  const now = performance.now();
  if (now - lastHonk > 8000) { ui.toast('🚗 Toet toet! Even opzij, alsjeblieft!', 2000); lastHonk = now; }
};

// Tandwielen in het dorp
const gears = world.gearSpots.map((spot) => {
  const g = makeGear(0.45);
  g.position.set(spot.x, 1, spot.z);
  world.group.add(g);
  // een glinsterende ring eronder
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.6, 0.8, 12).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.7 }));
  ring.position.set(spot.x, 0.05, spot.z);
  world.group.add(ring);
  return { ...spot, mesh: g, ring };
});

// Waar landt Koning Slijm? (een schaduw op de grond)
const landing = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false }));
landing.position.y = 0.05;
landing.visible = false;
scene.add(landing);

// ---------- Het "spel" dat slijmpjes en zones kunnen gebruiken ----------
let enemies = [];
let king = null;
let sjors = null; // Schorpioen Sjors, de baas van de piramide
let bram = null;  // Bladkoning Bram, de baas van het doolhof
let dragon = null; // Vuurdraak Vonk, de baas van de vulkaan
let squid = null; // Reuzeninktvis Inka, de baas van de onderwaterwereld
let iceDragon = null; // IJsdraak IJzel, de baas van de ijswereld
let ghostKing = null; // Spookkoning Sjaak, de baas van het spookkasteel
let ape = null; // Reuzenaap Rokko, de baas van de junglewereld
let jungleToastCd = 0, swingToastSeen = false; // in de junglewereld
let ufo = null; // Ufo Udo, de baas van de ruimtewereld (ronde 1)
let alienBoss = null; // Alien Astro, die uit de ufo klimt (ronde 2)
let spaceVy = 0, spaceFall = false, spaceToastCd = 0, meteorCd = 2.5, ufoSeen = false; // in de ruimtewereld: springen en vallen
let mats = null; // Big Boy Mats, de baas van de robotfabriek
let factoryToastCd = 0, matsSeen = false, factoryTips = {}; // in de robotfabriek
let castleToastCd = 0, knightToastCd = 0, klonkToastCd = 0, trapToastCd = 0, doorToastCd = 0, lastDoorToast = null, booSeen = false; // in het spookkasteel
let warmth = WARM_MAX, coldHurt = 0, frozen = 0, iceLast = null, iceToastCd = 0, slipToastCd = 0, stormWasIce = 'calm', pegCd = 2; // in de ijswereld
let air = 32, airHurt = 0, inkTime = 0, airWarned = false, seaToastCd = 0, urchinToastCd = 0; // onder water: lucht (seconden), inkt
let shake = 0, hitStop = 0, fainting = false, transition = false;
let lastHitSound = 0;

const game = {
  player, squad, fx, sfx, zone: null,
  hurtPlayer(n, x, z, power = 10) {
    if (player.invuln > 0 || fainting || transition) return;
    if (driving && myCar.alt > 1.5) return; // hoog in de lucht met de Wolkenflitser kan niemand je raken
    hearts = Math.max(0, hearts - n);
    player.invuln = 1.1;
    player.knock(x, z, power);
    ui.hurtFlash();
    sfx.hurt();
    shake = Math.max(shake, 0.35);
    if (hearts <= 0) faint();
  },
  spawnSlime(x, z, kind) {
    const s = new Slime(game.zone.group, x, z, kind, game.zone.id);
    s.chasing = true;
    enemies.push(s);
    fx.poof({ x, z }, SLIME_COLORS[kind] || 0x5aa9e6);
    return s;
  },
  onSlimeDefeated(s) {
    fx.poof(s.pos, s.color || SLIME_COLORS[s.kind] || 0x7bd389, s.king || s.boss ? 3 : 1);
    sfx.poof();
    pickups.spawn('kristal', s.pos.x, s.pos.z, s.loot + Math.floor(Math.random() * 2));
    // hulpjes van een baas geven altijd een hartje (zo blijft het eerlijk)
    if (hearts < state.maxHearts && (s.helper || Math.random() < difficulty(game.zone.id).heartDrop)) pickups.spawn('hart', s.pos.x, s.pos.z); // minder hartjes in moeilijke werelden
    if (s.bram) { game.onBramDefeated(s); return; }
    if (s.dragon) { game.onDragonDefeated(s); return; }
    if (s.squid) { game.onSquidDefeated(s); return; }
    if (s.iceDragon) { game.onIceDragonDefeated(s); return; }
    if (s.ghostKing) { game.onGhostKingDefeated(s); return; }
    if (s.ape) { game.onApeDefeated(s); return; }
    if (s.ufo) { game.onUfoDefeated(s); return; }
    if (s.alienBoss) { game.onAlienDefeated(s); return; }
    if (s.mats) { game.onMatsDefeated(s); return; }
    if (s.king) {
      state.quest.kingBeaten = true; // onthouden, ook als de iPad de pagina opnieuw laadt
      game.showLanding(0, 0, 0);
      hitStop = 0.35;
      shake = 1;
      fx.confetti(s.pos, 90);
      sfx.fanfare();
      ui.toast('👑 Koning Slijm is verslagen! 👑', 3500);
      pickups.spawn('batterij', s.pos.x, s.pos.z);
      for (const e of enemies) if (!e.dead) e.hurt(99, s.pos.x, s.pos.z, game);
      save();
    }
    if (s.boss) {
      state.quest.bossBeaten = true; // onthouden tot je het kaartstuk hebt gepakt
      game.showLanding(0, 0, 0);
      hitStop = 0.35;
      shake = 1;
      fx.confetti(s.pos, 90);
      sfx.fanfare();
      ui.toast('🦂 Schorpioen Sjors is verslagen! Hij liet iets vallen...', 3500);
      pickups.spawn('kaartstuk', s.pos.x, s.pos.z);
      for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
      save();
    }
  },
  onBossPhase(boss, msg) {
    shake = Math.max(shake, 0.8);
    sfx.rumble();
    ui.toast(msg, 3200);
  },
  slam(x, z, r, color = 0x4cc96f, dmg = 1) {
    fx.ring({ x, z }, r, color === 0x4cc96f ? 0x9bf6ff : 0xffe8a3, 0.55);
    fx.ring({ x, z }, r * 0.6, 0xffffff, 0.4);
    fx.poof({ x, z }, color, 1.5);
    sfx.slam();
    shake = Math.max(shake, 0.8);
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < r) game.hurtPlayer(dmg, x, z, 16);
  },
  // Bladkoning Bram is verslagen: hij geeft je stukje 2 van de schatkaart
  onBramDefeated(s) {
    state.maze.bram = true;
    game.showLanding(0, 0, 0);
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 90);
    sfx.fanfare();
    ui.toast('🍃 Bladkoning Bram: "Wat ben jij sterk! Dit heb ik voor je bewaard..."', 4000);
    pickups.spawn('kaartstuk', s.pos.x, s.pos.z);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Vuurdraak Vonk is verslagen: hij geeft je stukje 3 van de schatkaart
  onDragonDefeated(s) {
    state.volcano.dragon = true;
    game.showLanding(0, 0, 0);
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 100);
    sfx.fanfare();
    ui.toast('🐉 Vuurdraak Vonk: "Pfoeh, wat ben jij dapper! Hier, dit lag in mijn nest..."', 4200);
    pickups.spawn('kaartstuk', s.pos.x, s.pos.z);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Reuzeninktvis Inka is verslagen: zij geeft je stukje 4 van de schatkaart
  onSquidDefeated(s) {
    state.sea.squid = true;
    hitStop = 0.35;
    shake = 1;
    ui.setInk(false);
    fx.confetti(s.pos, 100);
    sfx.fanfare();
    ui.toast('🦑 Reuzeninktvis Inka: "Blub! Jij zwemt beter dan een vis! Dit lag op de bodem..."', 4200);
    pickups.spawn('kaartstuk', s.pos.x, s.pos.z);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // IJsdraak IJzel is verslagen: hij geeft je stukje 5 van de schatkaart
  onIceDragonDefeated(s) {
    state.ice.dragon = true;
    game.showLanding(0, 0, 0);
    hitStop = 0.35;
    shake = 1;
    frozen = 0;
    fx.confetti(s.pos, 110);
    sfx.fanfare();
    ui.toast('🐲 IJsdraak IJzel: "Brrr... jij bent nog cooler dan ik! Dit lag in mijn ijskast..."', 4200);
    pickups.spawn('kaartstuk', s.pos.x, s.pos.z);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Spookkoning Sjaak is verslagen: hij geeft je stukje 6 van de schatkaart
  onGhostKingDefeated(s) {
    state.castle.king = true;
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 120);
    sfx.fanfare();
    ui.toast('👻 Spookkoning Sjaak: "Boe-hoe! Jij bent helemaal niet bang! Hier, dit lag onder mijn troon..."', 4500);
    pickups.spawn('kaartstuk', Math.max(-10, Math.min(10, s.pos.x)), Math.max(-58, Math.min(-30, s.pos.z)));
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Reuzenaap Rokko is verslagen: hij geeft je stukje 7 van de schatkaart
  onApeDefeated(s) {
    state.jungle.ape = true;
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 120);
    sfx.fanfare();
    ui.toast('🦍 Reuzenaap Rokko: "Ook... ook... jij bent sterker dan mijn kokosnoten! Dit lag onder mijn bananenboom..."', 4500);
    pickups.spawn('kaartstuk', Math.max(-8, Math.min(8, s.pos.x)), Math.max(-60, Math.min(-42, s.pos.z)));
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Ufo Udo is kapot (ronde 1)... maar dan klimt Alien Astro eruit (ronde 2)!
  onUfoDefeated(s) {
    state.ruimte.ufo = true;
    hitStop = 0.3;
    shake = 1;
    fx.confetti(s.pos, 60);
    fx.poof(s.pos, 0x9775fa, 3);
    sfx.slam();
    ui.toast('💥 Ufo Udo is kapot! Maar wacht... er klimt iets uit de ufo!', 3800);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    const a = space.arena, d = Math.hypot(s.pos.x - a.x, s.pos.z - a.z), k = d > a.r - 2 ? (a.r - 2) / d : 1;
    alienBoss = new AlienBoss(space.group, a.x + (s.pos.x - a.x) * k, a.z + (s.pos.z - a.z) * k, a);
    enemies.push(alienBoss);
    setTimeout(() => {
      if (game.zone === space && alienBoss && !alienBoss.dead) { ui.toast('👽 Alien Astro: "MIJN UFO! Nu ben je echt de klos, aardbewoner!"', 3800); sfx.rumble(); }
    }, 1900);
    save();
  },
  // Alien Astro is verslagen (ronde 2): hij geeft je stukje 8 van de schatkaart
  onAlienDefeated(s) {
    state.ruimte.ufo = true;
    state.ruimte.alien = true;
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 140);
    sfx.fanfare();
    ui.toast('👽 Alien Astro: "Oké, oké... jij bent de sterkste van het heelal! Hier, dit vond ik op de maan..."', 4500);
    const a = space.arena, d = Math.hypot(s.pos.x - a.x, s.pos.z - a.z), k = d > a.r - 3 ? (a.r - 3) / d : 1;
    pickups.spawn('kaartstuk', a.x + (s.pos.x - a.x) * k, a.z + (s.pos.z - a.z) * k);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    save();
  },
  // Big Boy Mats is verslagen: hij geeft je stukje 9 van de schatkaart
  onMatsDefeated(s) {
    state.fabriek.mats = true;
    hitStop = 0.35;
    shake = 1;
    fx.confetti(s.pos, 150);
    fx.poof(s.pos, 0xf08c00, 3);
    sfx.fanfare();
    ui.toast('🤖 Big Boy Mats: "ERROR 404... WINNEN NIET GEVONDEN... Oké, jij bent slimmer dan mijn computerbrein! Hier, stukje 9..."', 5000);
    const a = factory.arena, d = Math.hypot(s.pos.x - a.x, s.pos.z - a.z), k = d > a.r - 3 ? (a.r - 3) / d : 1;
    pickups.spawn('kaartstuk', a.x + (s.pos.x - a.x) * k, a.z + (s.pos.z - a.z) * k);
    for (const e of enemies) if (!e.dead && e !== s) e.hurt(99, s.pos.x, s.pos.z, game);
    factory.reset();
    save();
  },
  // je slaat naar Ufo Udo, maar hij zweeft te hoog (een tip)
  onUfoHigh() {
    ui.toast('🛸 Ufo Udo zweeft te hoog! SPRING (🚀) om hem te raken, of wacht tot hij moe is na zijn trekstraal.', 3600);
  },
  // de BOE van de spookkoning (de eerste keer een tip)
  onBoo() {
    shake = Math.max(shake, 0.6);
    if (!booSeen) { booSeen = true; setTimeout(() => ui.toast('⭐ Sjaak is duizelig! Nu snel slaan: dubbele schade!', 2600), 300); }
  },
  // de ijsadem van IJzel: even bevroren (dan loop je langzaam)
  freezePlayer(secs) { if (!fainting && !transition) frozen = Math.max(frozen, secs); },
  // sta je in een iglo of de ijsgrot? (dan gooien sneeuwpoppen niet)
  sheltered() { return game.zone === ice && ice.inShelter(player.pos); },
  // onder water: een haai, kwal... erbij
  addEnemy(e) { enemies.push(e); return e; },
  // de draaikolk trekt je mee
  pullPlayer(vx, vz, dt) {
    if (fainting || transition) return;
    player.pos.x += vx * dt; player.pos.z += vz * dt;
    player.resolveCollisions(game.zone);
  },
  // inkt! (alles even donker)
  onInk() { inkTime = 2.2; sfx.whoosh(); },
  shake(v) { shake = Math.max(shake, v); },
  showLanding(x, z, r) {
    landing.visible = r > 0;
    landing.position.x = x; landing.position.z = z;
    landing.scale.setScalar(Math.max(0.01, r));
  },
};

function spawnEnemies(zone) {
  enemies = [];
  king = null;
  for (const s of zone.slimeSpots || []) enemies.push(new Slime(zone.group, s.x, s.z, s.kind, zone.id));
  if (zone.id === 'grot' && state.quest.state === 'grot') {
    if (state.quest.kingBeaten) pickups.spawn('batterij', zone.king.x, zone.king.z);
    else { king = new Slime(zone.group, zone.king.x, zone.king.z, 'koning', zone.id); enemies.push(king); }
  }
  sjors = null;
  if (zone.id === 'piramide' && state.quest.state === 'piramide') {
    if (state.quest.bossBeaten) pickups.spawn('kaartstuk', zone.boss.x, zone.boss.z);
    else { sjors = new Scorpion(zone.group, zone.boss.x, zone.boss.z); enemies.push(sjors); }
  }
  bram = null;
  if (zone.id === 'doolhof') {
    if (!state.maze.bram) { bram = new Bram(zone.group, zone.roomC.x, zone.roomC.z); enemies.push(bram); }
    else if (!state.mapPieces.includes('doolhof')) pickups.spawn('kaartstuk', zone.roomC.x, zone.roomC.z);
  }
  dragon = null;
  if (zone.id === 'vulkaan') {
    if (!state.volcano.dragon) { dragon = new Dragon(zone.group, zone.boss.x, zone.boss.z); enemies.push(dragon); }
    else if (!state.mapPieces.includes('vulkaan')) pickups.spawn('kaartstuk', zone.crater.x, zone.crater.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z); // een paar hartjes onderweg
  }
  squid = null;
  if (zone.id === 'onderwater') {
    for (const sp of zone.sharkSpots) enemies.push(new Shark(zone.group, sp));
    for (const sp of zone.jellySpots) enemies.push(new Jelly(zone.group, sp.x, sp.z));
    if (!state.sea.squid) { squid = new Squid(zone.group, zone.boss.x, zone.boss.z, zone.trench); enemies.push(squid); }
    else if (!state.mapPieces.includes('onderwater')) pickups.spawn('kaartstuk', zone.trench.x, zone.trench.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
  iceDragon = null;
  if (zone.id === 'ijs') {
    zone.snowmanSpots.forEach((sp, i) => enemies.push(new Snowman(zone.group, sp.x, sp.z, i)));
    if (!state.ice.dragon) { iceDragon = new Dragon(zone.group, zone.boss.x, zone.boss.z, ICE_DRAGON); enemies.push(iceDragon); }
    else if (!state.mapPieces.includes('ijs')) pickups.spawn('kaartstuk', zone.arena.x, zone.arena.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
  ghostKing = null;
  if (zone.id === 'spook') {
    zone.ghostSpots.forEach((sp, i) => enemies.push(new Ghost(zone.group, sp.x, sp.z, { n: i })));
    if (!state.castle.king) { ghostKing = new GhostKing(zone.group, zone.boss.x, zone.boss.z, zone.throne); enemies.push(ghostKing); }
    else if (!state.mapPieces.includes('spook')) pickups.spawn('kaartstuk', zone.arena.x, zone.arena.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
  ape = null;
  if (zone.id === 'jungle') {
    if (!state.jungle.ape) { ape = new Ape(zone.group, zone.boss.x, zone.boss.z, zone.arena); enemies.push(ape); }
    else if (!state.mapPieces.includes('jungle')) pickups.spawn('kaartstuk', zone.arena.x, zone.arena.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
  ufo = null; alienBoss = null;
  if (zone.id === 'ruimte') {
    for (const a of zone.laserAliens) {
      const home = zone.platforms.find((q) => q.id === a.home);
      enemies.push(new LaserAlien(zone.group, a.x, a.z, { hx: home.x, hz: home.z, homeR: home.r - 1 }));
    }
    if (!state.ruimte.ufo) { ufo = new Ufo(zone.group, zone.boss.x, zone.boss.z, zone.arena, zone); enemies.push(ufo); }
    else if (!state.ruimte.alien) { alienBoss = new AlienBoss(zone.group, zone.boss.x, zone.boss.z, zone.arena, { wait: true }); enemies.push(alienBoss); }
    else if (!state.mapPieces.includes('ruimte')) pickups.spawn('kaartstuk', zone.arena.x, zone.arena.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
  mats = null;
  if (zone.id === 'fabriek') {
    for (const r of zone.robots) enemies.push(new ChaseRobot(zone.group, r.x, r.z, { hx: r.hx, hz: r.hz, homeR: r.homeR, zone }));
    if (!state.fabriek.mats) { mats = new BigBoyMats(zone.group, zone.boss.x, zone.boss.z, zone.arena, zone); enemies.push(mats); }
    else if (!state.mapPieces.includes('fabriek')) pickups.spawn('kaartstuk', zone.arena.x, zone.arena.z);
    for (const h of zone.heartSpots) pickups.spawn('hart', h.x, h.z);
  }
}

// ---------- Omgeving per zone ----------
function applyEnv(env) {
  sky.visible = !!env.sky;
  if (env.sky) {
    sky.material.uniforms.top.value.set(env.sky[0]);
    sky.material.uniforms.bottom.value.set(env.sky[1]);
    scene.background = null;
  } else {
    scene.background = new THREE.Color(env.background);
  }
  scene.fog.color.set(env.fog[0]);
  scene.fog.near = env.fog[1];
  scene.fog.far = env.fog[2];
  hemi.color.set(env.hemi[0]);
  hemi.groundColor.set(env.hemi[1]);
  hemi.intensity = env.hemi[2];
  sun.color.set(env.sun[0]);
  sun.intensity = env.sun[1];
  CAM_OFFSET.set(...env.cam);
}

// ---------- Zandstorm in de woestijn: mist, zandkorrels en wind ----------
const stormColor = new THREE.Color();
let stormWas = false;
desert.focus = player.pos; // de zandkorrels waaien rond de speler
function updateStorm(dt, paused) {
  const st = desert.storm, k = st.k, env = desert.env, sf = desert.stormFog;
  stormColor.set(sf[0]);
  scene.fog.color.set(env.fog[0]).lerp(stormColor, k);
  scene.fog.near = env.fog[1] + (sf[1] - env.fog[1]) * k;
  scene.fog.far = env.fog[2] + (sf[2] - env.fog[2]) * k;
  sky.material.uniforms.top.value.set(env.sky[0]).lerp(stormColor, k * 0.95);
  sky.material.uniforms.bottom.value.set(env.sky[1]).lerp(stormColor, k);
  sun.intensity = env.sun[1] * (1 - 0.45 * k);
  // de wind duwt je een beetje opzij (geen pijn!)
  if (!paused && !transition && !fainting && started && k > 0.3) {
    if (driving && myCar.model) {
      // ook de Wolkenflitser waait opzij (in de lucht nog harder!)
      const f = (myCar.flying ? 3.2 : 1.6) * k * dt;
      myCar.pos.x += st.wind.x * f;
      myCar.pos.z += st.wind.z * f;
      collide(myCar.pos, CAR_R, myCar.flying ? myCar.airZone(desert) : desert);
      myCar.syncMesh();
    } else {
      player.pos.x += st.wind.x * 2.2 * k * dt;
      player.pos.z += st.wind.z * 2.2 * k * dt;
      player.resolveCollisions(desert);
    }
  }
  if (st.active !== stormWas) {
    stormWas = st.active;
    if (started) ui.toast(st.active ? '🌪️ ZANDSTORM! Hou je vast, de wind duwt je opzij!' : '☀️ De zandstorm is voorbij.', 3000);
  }
}

let exitCooldown = 0;
function setZone(id, spawn) {
  const old = game.zone;
  if (driving) { driving = false; myCar.setDriving(false); stopFlying(); player.legsSit = false; player.pos.y = 0; } // (bijvoorbeeld flauwgevallen in de auto)
  if (old && myCar.model && myCar.group === old.group) carSpots[old.id] = { x: myCar.pos.x, z: myCar.pos.z, rot: myCar.rot };
  if (old) {
    old.group.visible = false;
    for (const e of enemies) e.remove();
  }
  pickups.clear();
  cityJobs.resetLap(); // een half rondje telt niet meer als je weggaat
  landing.visible = false;
  const zone = zones[id];
  game.zone = zone;
  if (id === 'doolhof') { maze.applyState(state.maze); maze.hideTrail(); trailTime = 0; }
  if (id === 'vulkaan') { volcano.applyState(state.volcano); volcano.reset(); volcanoLast = null; }
  if (id === 'onderwater') { sea.applyState(state.sea); sea.reset(); air = AIR_MAX; airHurt = 0; inkTime = 0; airWarned = false; player.pos.y = 0.6; }
  if (id === 'ijs') { ice.applyState(state.ice); ice.reset(); warmth = WARM_MAX; coldHurt = 0; frozen = 0; iceLast = null; stormWasIce = 'calm'; }
  if (id === 'spook') { castle.applyState(state.castle); castle.reset(); booSeen = false; }
  if (id === 'jungle') { jungle.applyState(state.jungle); jungle.reset(); swingToastSeen = false; }
  if (id === 'ruimte') { space.applyState(state.ruimte); space.reset(); spaceVy = 0; spaceFall = false; ufoSeen = false; meteorCd = 2.5; space.lastSafe = { x: spawn.x, z: spawn.z }; }
  if (id === 'fabriek') { factory.applyState(state.fabriek); factory.reset(); factory.lastSafe = { x: spawn.x, z: spawn.z }; matsSeen = false; factoryToastCd = 0; }
  jumpBtn.classList.toggle('hidden', id !== 'ruimte');
  if (id !== 'vulkaan' && id !== 'onderwater') player.pos.y = 0;
  player.vx = player.vz = 0; player.slip = 0;
  setSwimming(id === 'onderwater');
  if (id === 'woestijn') { desert.storm.k = 0; desert.stopStorm(20 + Math.random() * 10); stormWas = false; } // eerst even rustig
  state.zone = id;
  zone.group.visible = true;
  applyEnv(zone.env);
  lantern.visible = id === 'grot' || id === 'piramide' || id === 'spook';
  player.setPosition(spawn.x, spawn.z, spawn.rot ?? player.rot);
  player.resolveCollisions(zone);
  squad.regroup(player);
  robot.snap(player);
  if (id === 'stad' || WOLK_ZONES.includes(id)) placeCarIn(zone, state.car);
  spawnEnemies(zone);
  if (id === 'dorp') hearts = state.maxHearts; // thuis word je weer helemaal beter
  playMusic(zone.music);
  exitCooldown = 1;
  snapCamera();
  refresh();
}

// Naar een andere zone, met een zwart scherm ertussen
function goTo(id, spawn, after = null) {
  if (transition) return;
  transition = true;
  ui.fade(true);
  sfx.whoosh();
  setTimeout(() => {
    setZone(id, spawn);
    save();
    ui.fade(false);
    ui.zoneTitle(zones[id].name);
    transition = false;
    if (after) after();
  }, 450);
}

function faint() {
  fainting = true;
  sfx.faint();
  ui.toast('Oei! Je bent flauwgevallen...', 2000);
  setTimeout(() => {
    goTo('dorp', world.spots.flauw, () => {
      fainting = false;
      ui.toast('Professor Bolt heeft je gevonden. Rust even uit!', 3000);
    });
  }, 1200);
}

// ---------- Alles bijwerken als er iets verandert ----------
const shirtColor = () => (state.shirt ? SHIRTS[state.shirt].color : DEFAULT_SHIRT.color);
function applyGear() {
  if (player.swordLevel !== state.sword) player.setSword(state.sword);
  if (player.hatId !== state.hat) { player.setHat(state.hat); player.hatId = state.hat; }
  const shirt = shirtColor();
  if (player.shirtColor !== shirt) { player.setShirt(shirt); player.shirtColor = shirt; }
  if (squad.swordLevel !== state.sword || squad.hat !== state.hat || squad.shirt !== shirt) squad.setGear(state.sword, state.hat, shirt);
  robot.show(state.toys.includes('robot'));
}

function refresh() {
  const q = state.quest;
  for (const g of gears) {
    const show = q.state === 'bezig' && !q.gears.includes(g.id);
    g.mesh.visible = g.ring.visible = show;
  }
  const repaired = reached(q, 'klaar');
  world.machine.setRepaired(repaired);
  world.machine.setOn(reached(q, 'aan'));
  world.machine.setSuper(reached(q, 'held'));
  if (!repaired) world.machine.setGearsInside(0);
  world.gate.setOpen(reached(q, 'zwaard'));
  updateDesertGate();
  updateMazePortal();
  updateVolcanoPortal();
  updateSeaPortal();
  updateIcePortal();
  updateCastlePortal();
  updateJunglePortal();
  updateSpacePortal();
  updateFactoryPortal();
  desert.setPebbleOn(state.maze.levers.includes('kris'));
  world.desertGate.setOpen(reached(q, 'woestijn'));
  desert.setDoorOpen(reached(q, 'piramide'));
  for (const st of desert.stones) {
    const lit = reached(q, 'piramide') || (q.stones || []).includes(st.id);
    if (st.lit !== lit) desert.setStoneLit(st, lit);
  }
  const ghost = document.getElementById('ghost-btn');
  ghost.classList.toggle('hidden', !(reached(q, 'aan') && state.clones > 0));
  ghost.querySelector('.ico').textContent = state.clonesHidden ? '🧬' : '👻';
  ghost.querySelector('.lbl').textContent = state.clonesHidden ? 'Clones terug' : 'Clones weg';
  ghost.setAttribute('aria-label', state.clonesHidden ? 'Clones terug' : 'Clones weg');
  ghost.title = state.clonesHidden ? 'Clones terug (H)' : 'Clones weg (H)';
  ghost.classList.toggle('off', !!state.clonesHidden);
  forest.setDoorOpen(reached(q, 'grot'));
  bolt.showMarker(boltHasNews(state));
  koopman.showMarker(reached(q, 'zwaard') && state.crystals >= 5 && state.hats.length === 0);
  city.mayor.showMarker(bertHasNews(state));
  cityJobs.sync(state, player);
  city.showroom.setOwned(state.cars);
  applyGear();
  const batteryHere = pickups.list.some((p) => p.type === 'batterij');
  const pieceHere = pickups.list.some((p) => p.type === 'kaartstuk');
  ui.setQuest(batteryHere ? '🔋 Pak de <b>Superbatterij</b>!' : pieceHere ? '📜 Pak het stukje <b>schatkaart</b>!' : questText(state, game.zone.id));
}

// ---------- De woestijnpoort verschijnt (als De Stad uitgespeeld is) ----------
let desertGateShown = false, desertAppearPending = false, portalToastAt = 0;
function updateDesertGate() {
  const vis = desertVisible();
  if (vis === desertGateShown) return;
  desertGateShown = vis;
  world.setDesertVisible(vis, false);
  if (vis && started) {
    desertAppearPending = true; // de glitters zie je als je in het dorp bent
    // (net een klusje klaar? dan komt deze melding daarna)
    setTimeout(() => { ui.toast('✨ Er is een nieuwe poort verschenen! Kijk aan de westkant van het dorp.', 4500); sfx.tada(); }, Math.max(0, portalToastAt - performance.now()));
  }
}
function desertAppear() {
  desertAppearPending = false;
  world.setDesertVisible(true, true);
  const at = { x: -22, y: 2, z: 0 };
  fx.sparkle(at, [0xffd23f, 0xffffff, 0xff8c42], 50, 6);
  setTimeout(() => fx.sparkle(at, [0xffd23f, 0x7af7ff, 0xffffff], 40, 5), 500);
  fx.confetti({ x: -21, z: 0 }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen: naar DE GROTE WOESTIJN!', 4000);
}

// ---------- De doolhofpoort verschijnt in de woestijn (als Sjors verslagen is) ----------
let mazePortalShown = false, mazeAppearPending = false;
function updateMazePortal() {
  const vis = mazeVisible();
  if (vis === mazePortalShown) return;
  mazePortalShown = vis;
  desert.setMazePortal(vis);
  if (vis && started) mazeAppearPending = true; // de glitters zie je als je weer buiten bent
}
function mazeAppear() {
  mazeAppearPending = false;
  const at = { x: desert.mazePortal.x, y: 2, z: desert.mazePortal.z };
  fx.sparkle(at, [0x52b788, 0xffffff, 0xffd23f], 50, 6);
  setTimeout(() => fx.sparkle(at, [0x9bf6ff, 0x52b788, 0xffffff], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Naast de Grote Piramide: naar HET DOOLHOF!', 4500);
}

// ---------- De vulkaanpoort verschijnt in de woestijn (als Bram verslagen is) ----------
let volcanoPortalShown = false, volcanoAppearPending = false;
function updateVolcanoPortal() {
  const vis = volcanoVisible();
  if (vis === volcanoPortalShown) return;
  volcanoPortalShown = vis;
  desert.setVolcanoPortal(vis);
  if (vis && started) volcanoAppearPending = true; // de glitters zie je als je weer in de woestijn bent
}
function volcanoAppear() {
  volcanoAppearPending = false;
  const at = { x: desert.volcanoPortal.x, y: 2, z: desert.volcanoPortal.z };
  fx.sparkle(at, [0xe63946, 0xffffff, 0xff8c42], 50, 6);
  setTimeout(() => fx.sparkle(at, [0xffd23f, 0xe63946, 0xffffff], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Links van de Grote Piramide: naar DE VULKAAN!', 4500);
}

// ---------- De onderwaterpoort verschijnt bij de oase (als Vuurdraak Vonk verslagen is) ----------
let seaPortalShown = false, seaAppearPending = false;
function updateSeaPortal() {
  const vis = seaVisible();
  if (vis === seaPortalShown) return;
  seaPortalShown = vis;
  desert.setSeaPortal(vis);
  if (vis && started) seaAppearPending = true;
}
function seaAppear() {
  seaAppearPending = false;
  const at = { x: desert.seaPortal.x, y: 2, z: desert.seaPortal.z };
  fx.sparkle(at, [0x1c7ed6, 0xffffff, 0x99e9f2], 50, 6);
  setTimeout(() => fx.sparkle(at, [0x74c0fc, 0x1c7ed6, 0xffffff], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Bij de oase: naar DE ONDERWATERWERELD!', 4500);
}

// ---------- De ijspoort verschijnt tegenover de oase (als Reuzeninktvis Inka verslagen is) ----------
let icePortalShown = false, iceAppearPending = false;
function updateIcePortal() {
  const vis = iceVisible();
  if (vis === icePortalShown) return;
  icePortalShown = vis;
  desert.setIcePortal(vis);
  if (vis && started) iceAppearPending = true;
}
function iceAppear() {
  iceAppearPending = false;
  const at = { x: desert.icePortal.x, y: 2, z: desert.icePortal.z };
  fx.sparkle(at, [0xffffff, 0x74c0fc, 0xd0ebff], 50, 6);
  setTimeout(() => fx.sparkle(at, [0xa5d8ff, 0xffffff, 0x4dabf7], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Tegenover de oase: naar DE IJSWERELD!', 4500);
}

// ---------- De spookpoort verschijnt bij de ingang van de woestijn (als IJsdraak IJzel verslagen is) ----------
let castlePortalShown = false, castleAppearPending = false;
function updateCastlePortal() {
  const vis = castleVisible();
  if (vis === castlePortalShown) return;
  castlePortalShown = vis;
  desert.setCastlePortal(vis);
  if (vis && started) castleAppearPending = true;
}
function castleAppear() {
  castleAppearPending = false;
  const at = { x: desert.castlePortal.x, y: 2, z: desert.castlePortal.z };
  fx.sparkle(at, [0x9775fa, 0xffffff, 0xda77f2], 50, 6);
  setTimeout(() => fx.sparkle(at, [0x5f3dc4, 0xffffff, 0xd0bfff], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Links bij de ingang van de woestijn: naar HET SPOOKKASTEEL!', 4500);
}

// ---------- De junglepoort verschijnt rechts bij de ingang van de woestijn (als Spookkoning Sjaak verslagen is) ----------
let junglePortalShown = false, jungleAppearPending = false;
function updateJunglePortal() {
  const vis = jungleVisible();
  if (vis === junglePortalShown) return;
  junglePortalShown = vis;
  desert.setJunglePortal(vis);
  if (vis && started) jungleAppearPending = true;
}
function jungleAppear() {
  jungleAppearPending = false;
  const at = { x: desert.junglePortal.x, y: 2, z: desert.junglePortal.z };
  fx.sparkle(at, [0x40c057, 0xffffff, 0x8ce99a], 50, 6);
  setTimeout(() => fx.sparkle(at, [0x2f9e44, 0xffffff, 0xb2f2bb], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Rechts bij de ingang van de woestijn: naar DE JUNGLEWERELD!', 4500);
}

// ---------- De sterrenpoort verschijnt rechts van het grote pad (als Reuzenaap Rokko verslagen is) ----------
let spacePortalShown = false, spaceAppearPending = false;
function updateSpacePortal() {
  const vis = spaceVisible();
  if (vis === spacePortalShown) return;
  spacePortalShown = vis;
  desert.setSpacePortal(vis);
  if (vis && started) spaceAppearPending = true;
}
function spaceAppear() {
  spaceAppearPending = false;
  const at = { x: desert.spacePortal.x, y: 2, z: desert.spacePortal.z };
  fx.sparkle(at, [0x5c7cfa, 0xffffff, 0xda77f2], 50, 6);
  setTimeout(() => fx.sparkle(at, [0x9775fa, 0xffffff, 0x74c0fc], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Rechts van het grote pad: naar DE RUIMTEWERELD!', 4500);
}

// ---------- De fabriekspoort verschijnt links van het grote pad (als Alien Astro verslagen is) ----------
let factoryPortalShown = false, factoryAppearPending = false;
function updateFactoryPortal() {
  const vis = factoryVisible();
  if (vis === factoryPortalShown) return;
  factoryPortalShown = vis;
  desert.setFactoryPortal(vis);
  if (vis && started) factoryAppearPending = true;
}
function factoryAppear() {
  factoryAppearPending = false;
  const at = { x: desert.factoryPortal.x, y: 2, z: desert.factoryPortal.z };
  fx.sparkle(at, [0xf08c00, 0xffffff, 0xffd43b], 50, 6);
  setTimeout(() => fx.sparkle(at, [0xadb5bd, 0xffffff, 0x4dabf7], 40, 5), 500);
  fx.confetti({ x: at.x, z: at.z }, 50);
  sfx.powerUp();
  ui.toast('✨ Er is een nieuwe poort verschenen! Links van het grote pad: naar DE ROBOTFABRIEK!', 4500);
}

let dirty = false;
const num = (v, alt) => (Number.isFinite(v) ? +v.toFixed(2) : alt);

let saveLocked = false; // na "Voortgang plakken": niet meer opslaan, anders schrijven we over de nieuwe save heen
function save() {
  if (saveLocked) return;
  if (game.zone === maze) state.maze.seen = maze.seenHex();
  const old = state.player || {};
  // in de ruimte: zweef je net boven de lege ruimte? Bewaar dan je laatste veilige plek (anders val je na het laden)
  const at = game.zone === space && (player.pos.y !== 0 || spaceFall || !space.onPlatform(player.pos)) ? space.lastSafe : player.pos;
  state.player = { x: num(at.x, num(old.x, 0)), z: num(at.z, num(old.z, 5)), rot: num(player.rot, num(old.rot, 0)) };
  writeSave(state);
  dirty = false;
}

// ---------- Praten ----------
let talkPartner = null; // met wie je praat (voor de camera)
const SIGN_DISTANCE = 1.8; // een bord lees je alleen als je er vlak voor staat

function nearestTalkable() {
  let best = null, bestD = Infinity;
  for (const t of game.zone.talkables) {
    const d = t.distanceTo(player.pos);
    if (d < (t.sign ? SIGN_DISTANCE : TALK_DISTANCE) && d < bestD) { bestD = d; best = t; }
  }
  return best;
}

// Is er een slijmpje in de buurt? Dan gaat het zwaard voor.
const enemyNear = () => enemies.some((e) => !e.dead && Math.hypot(e.pos.x - player.pos.x, e.pos.z - player.pos.z) < 5 + e.r);

function talkTo(t) {
  const q = state.quest;
  const wasAllFound = q.state === 'bezig' && q.gears.length >= GEARS_NEEDED;
  const before = q.state;
  const lines = t.lines || linesFor(t.id, state);
  const newJob = t.id === 'burgemeester' && state.cityGift ? nextJob(state) : null; // Bert geeft je een nieuw klusje
  talkPartner = t;
  ui.showDialog(t.name, lines, () => {
    if (t.id === 'bolt') afterBolt(before, wasAllFound);
    if (t.id === 'koopman') openShop();
    if (t.shop) openCityShop(t);
    if (t.id === 'dealer') openCarShop();
    if (t.id === 'burgemeester' && !state.cityGift) {
      state.cityGift = true;
      state.crystals += 10;
      fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0x7af7ff, 0xffffff], 30, 4);
      sfx.tada();
      ui.toast('🎁 Je kreeg 10 kristallen 💎 van Burgemeester Bert!', 3000);
    }
    if (newJob) startJob(newJob);
    if (t.lever) pullLever(t.lever);
    if (t.castleLever) pullCastleLever(t.castleLever);
    if (t.castleSecret) openCastleSecret();
    if (t.vine) startJungleSwing(t.vine, t.vineEnd);
    if (t.jungleSecret) openJungleSecret();
    refresh();
    save();
  }, t.voice);
}

// ---------- De klusjes van Burgemeester Bert ----------
function startJob(id) {
  state.jobs.active = id;
  state.jobs.step = 0;
  sfx.ding();
  const n = state.jobs.done.length + 1;
  ui.toast(`📋 Nieuw klusje! ${jobInfo(id).icon} ${jobInfo(id).name} (klusje ${n} van ${JOBS.length})`, 3200);
  setTimeout(() => { if (!ui.panelOpen && !ui.dialogOpen && started) openJobs(); }, 700);
}
const JOB_GOT = {
  eend: '🦆 Kwak! Eendje Ed loopt achter je aan. Breng hem naar de vijver!',
  pakje: '📦 Je hebt het pakje! Breng het naar Toby Tol (speelgoedwinkel).',
  bril: '👓 Gevonden: de bril van Opa Duif! Breng hem naar Opa op het plein.',
};
const JOB_DONE = {
  eend: '🦆 Kwak kwak! Eendje Ed zwemt weer in de vijver.',
  pakje: '📦 Toby Tol: "Joepie, nieuwe jojo\'s!"',
  bril: '👓 Opa Duif: "Hoera, ik zie weer alles!"',
  rondje: '🏁 Wat een coureur!',
};
function jobStep(id) {
  if (state.jobs.active !== id || state.jobs.step === 1) return;
  state.jobs.step = 1;
  sfx.ding();
  fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0xffd23f, 0xffffff], 20, 3);
  ui.toast(JOB_GOT[id], 3200);
  refresh();
  save();
}
function finishJob(id, lapTime = 0) {
  const j = state.jobs;
  if (j.active !== id) return;
  j.done.push(id); j.active = null; j.step = 0;
  const info = jobInfo(id), n = j.done.length, all = n >= JOBS.length;
  state.crystals += info.reward;
  fx.confetti(player.pos, 70);
  fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0x7af7ff, 0xffffff], 30, 4);
  sfx.tada();
  const extra = id === 'rondje' ? `🏁 Rondje in ${Math.round(lapTime)} seconden!` : JOB_DONE[id];
  ui.toast(`${extra} Klusje ${n} van ${JOBS.length} klaar! +${info.reward} 💎${all ? '' : ' Ga terug naar Burgemeester Bert.'}`, 3800);
  if (all) {
    portalToastAt = performance.now() + 8000;
    setTimeout(() => { ui.toast('🏆 Alle klusjes van Bert klaar! De Stad is uitgespeeld!', 4000); sfx.fanfare(); fx.confetti(player.pos, 120); }, 4000);
  }
  refresh();
  save();
}
let lastHud = null;
const jobCtx = () => ({
  who: driving ? myCar.pos : player.pos, driving,
  back: driving ? myCar.dir : { x: Math.sin(player.rot), z: Math.cos(player.rot) },
  toby: city.keepers[0].pos, opa: city.npcs.find((n) => n.id === 'opa').pos,
  onStep: jobStep, onDone: finishJob,
  toast: (txt, ms = 2600) => ui.toast(txt, ms),
  gate: (n) => { sfx.ding(); ui.toast(n < 3 ? `✅ Poortje! (${n}/3)` : '✅ Alle 3 de poortjes! Snel terug naar de START!', 2000); },
  start: () => sfx.whoosh(),
  fail: () => sfx.nope(),
});
// Het lijstje met klusjes (uit de rugzak, of meteen als Bert je een klusje geeft)
function openJobs() {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  ui.openPanel('📋 Klusjes van Burgemeester Bert', (body) => {
    const j = state.jobs, n = j.done.length;
    const top = document.createElement('p');
    top.className = 'jobs-progress';
    top.id = 'jobs-progress';
    top.innerHTML = n >= JOBS.length ? '🏆 <b>Alle klusjes klaar!</b> De Stad is uitgespeeld.'
      : j.active ? `Bezig met <b>klusje ${n + 1} van ${JOBS.length}</b>` : `<b>${n} van ${JOBS.length}</b> klaar. Praat met Burgemeester Bert voor het volgende klusje!`;
    body.appendChild(top);
    const list = document.createElement('div');
    list.className = 'jobs-list';
    list.id = 'jobs-list';
    JOBS.forEach((job, i) => {
      const done = j.done.includes(job.id), now = j.active === job.id, open = done || now;
      const row = document.createElement('div');
      row.className = 'job-row' + (done ? ' done' : now ? ' now' : ' locked');
      row.innerHTML = `<div class="job-ico">${done ? '✅' : open ? job.icon : '🔒'}</div>`
        + `<div class="job-txt"><div class="job-name">${i + 1}. ${open ? job.name : 'Nog geheim...'}</div>`
        + `<div class="job-info">${open ? job.info : 'Eerst het klusje hiervoor doen!'}</div></div>`
        + `<div class="job-prize">${done ? 'Klaar!' : `+${job.reward} 💎`}</div>`;
      list.appendChild(row);
    });
    body.appendChild(list);
  });
}

function afterBolt(before, wasAllFound) {
  const q = state.quest;
  if (before === 'nieuw') {
    q.state = 'bezig';
    ui.toast('Nieuwe opdracht: zoek 3 tandwielen!');
  } else if (wasAllFound) {
    q.state = 'klaar';
    ui.toast('🎉 Opdracht klaar! Goed gedaan! 🎉', 3500);
    fx.confetti(bolt.pos);
    sfx.tada();
  } else if (before === 'klaar') {
    q.state = 'aan';
    ui.toast('🧬 De clonemachine doet het!', 3000);
    world.machine.zap();
    fx.sparkle({ x: world.machine.x, y: 3, z: world.machine.z }, [0x7af7ff, 0xffffff, 0xffd23f], 40, 6);
    sfx.powerUp();
  } else if (before === 'aan' && state.clones >= TEAM_SIZE) {
    q.state = 'zwaard';
    state.sword = Math.max(state.sword, 1);
    ui.toast('⚔️ Je hebt een zwaard! De poort is open!', 3500);
    fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0xffffff, 0xffd23f], 30, 4);
    sfx.tada();
  } else if (before === 'batterij') {
    q.state = 'held';
    world.machine.zap();
    fx.confetti(bolt.pos, 120);
    sfx.fanfare();
    ui.toast('🏆 Hoofdstuk 2 uitgespeeld! Nu kun je 10 clones maken!', 4500);
  } else if (before === 'held' && isCityDone(state)) {
    q.state = 'woestijn';
    q.stones = [];
    sfx.powerUp();
    ui.toast('🏜️ De woestijnpoort is open! (westkant van het dorp)', 4000);
  } else if (before === 'kaart') {
    q.state = 'schat';
    fx.confetti(bolt.pos, 120);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 3 uitgespeeld! Schatkaart: 1 van ${MAP_PIECES_TOTAL}. Op naar Het Doolhof!`, 4500);
    if (state.mapPieces.includes('doolhof')) q.state = 'kaart2'; // stukje 2 had je al!
  } else if (before === 'kaart2') {
    q.state = 'schat2';
    fx.confetti(bolt.pos, 140);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 4 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De Vulkaan!`, 4500);
    if (state.mapPieces.includes('vulkaan')) q.state = 'kaart3'; // stukje 3 had je al!
  } else if (before === 'kaart3') {
    q.state = 'schat3';
    fx.confetti(bolt.pos, 160);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 5 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De Onderwaterwereld!`, 4500);
    if (state.mapPieces.includes('onderwater')) q.state = 'kaart4'; // stukje 4 had je al!
  } else if (before === 'kaart4') {
    q.state = 'schat4';
    fx.confetti(bolt.pos, 180);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 6 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De IJswereld!`, 4500);
    if (state.mapPieces.includes('ijs')) q.state = 'kaart5'; // stukje 5 had je al!
  } else if (before === 'kaart5') {
    q.state = 'schat5';
    fx.confetti(bolt.pos, 200);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 7 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. De helft! Op naar Het Spookkasteel!`, 4500);
    if (state.mapPieces.includes('spook')) q.state = 'kaart6'; // stukje 6 had je al!
  } else if (before === 'kaart6') {
    q.state = 'schat6';
    fx.confetti(bolt.pos, 220);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 8 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De Junglewereld!`, 4500);
    if (state.mapPieces.includes('jungle')) q.state = 'kaart7'; // stukje 7 had je al!
  } else if (before === 'kaart7') {
    q.state = 'schat7';
    fx.confetti(bolt.pos, 240);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 9 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De Ruimtewereld!`, 4500);
    if (state.mapPieces.includes('ruimte')) q.state = 'kaart8'; // stukje 8 had je al!
  } else if (before === 'kaart8') {
    q.state = 'schat8';
    fx.confetti(bolt.pos, 260);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 10 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Op naar De Robotfabriek!`, 4500);
    if (state.mapPieces.includes('fabriek')) q.state = 'kaart9'; // stukje 9 had je al!
  } else if (before === 'kaart9') {
    q.state = 'schat9';
    fx.confetti(bolt.pos, 280);
    sfx.fanfare();
    ui.toast(`🏆 Hoofdstuk 11 uitgespeeld! Schatkaart: ${state.mapPieces.length} van ${MAP_PIECES_TOTAL}. Wordt vervolgd!`, 4500);
  }
}

// ---------- Het Spookkasteel: hendels en de geheime boekenkast ----------
function pullCastleLever(id) {
  const c = state.castle;
  if (c.levers.includes(id)) return;
  c.levers.push(id);
  castle.setLever(id, true);
  sfx.click(); sfx.rumble();
  shake = Math.max(shake, 0.4);
  if (c.levers.length >= 2 && !c.doors.includes('goud')) {
    c.doors.push('goud');
    castle.setDoorOpen('goud', true);
    setTimeout(() => { fx.sparkle({ x: 0, y: 2, z: 0 }, [0xffd43b, 0xffffff], 40, 5); sfx.tada(); }, 400);
    ui.toast('🔧 Hendel 2 van 2! KRRR... Je hoort iets... De GOUDEN DEUR in de Grote Hal is open!', 4200);
  } else ui.toast(`🔧 Klonk! Hendel ${c.levers.length} van 2. Zoek de andere hendel!`, 3200);
  refresh();
  save();
}
function openCastleSecret() {
  const c = state.castle;
  if (c.secret) return;
  c.secret = true;
  castle.setDoorOpen('geheim', true);
  castle.secretSeen = true;
  sfx.rumble();
  shake = Math.max(shake, 0.5);
  fx.sparkle({ x: -15, y: 1.5, z: -23 }, [0xffd43b, 0xffffff, 0x9775fa], 40, 4);
  ui.toast('🤫 Een GEHEIME DEUR! Achter de boekenkast is een verborgen kamer!', 4000);
  refresh();
  save();
}

function openJungleSecret() {
  const j = state.jungle;
  if (j.secret) return;
  j.secret = true;
  jungle.setSecretOpen(true);
  sfx.rumble(); shake = Math.max(shake, 0.45);
  fx.sparkle({ x: jungle.secretDoor.x, y: 1.5, z: jungle.secretDoor.z }, [0xffc300, 0xffffff, 0x40c057], 40, 5);
  ui.toast('🗿 De steen schuift weg! Er zit een geheime schatkist achter!', 3400);
  refresh(); save();
}
function startJungleSwing(vineId, fromEnd) {
  if (jungle.swing) return;
  if (!jungle.startSwing(vineId, fromEnd)) return;
  sfx.whoosh();
  if (!swingToastSeen) { swingToastSeen = true; ui.toast('🌿 Woehoe! Je zwaait aan de liaan!', 2600); }
}

// ---------- De geheime steentjes (zie GAME.md, "Geheim!") ----------
function pullLever(id) {
  const m = state.maze;
  if (m.levers.includes(id)) return;
  m.levers.push(id);
  sfx.click();
  if (m.levers.length >= LEVER_IDS.length && !m.secret) {
    m.secret = true;
    maze.setSecretOpen(true, game.zone !== maze);
    if (game.zone === maze) { sfx.rumble(); shake = Math.max(shake, 0.4); }
  }
  if (game.zone === maze) state.maze.seen = maze.seenHex();
  maze.applyState(m);
  save();
}

// Actieknop: praten als er iemand is, anders zwaaien met je zwaard
function action() {
  if (ui.panelOpen || transition || fainting || !started) return;
  if (ui.dialogOpen) { ui.nextLine(); return; }
  if (driving) { exitCar(); return; }
  const t = state.sword && enemyNear() ? null : nearestTalkable();
  if (nearMyCar() && (!t || myCar.distanceTo(player.pos) < t.distanceTo(player.pos))) { enterCar(); return; }
  if (t) { talkTo(t); return; }
  if (state.sword && player.swing()) {
    sfx.swing();
    fx.swoosh(player.pos, player.rot, state.sword > 1);
  }
}

// Raakt het zwaard een zonnesteen? (in de woestijn)
function hitStones(pos, rot) {
  const q = state.quest;
  if (game.zone !== desert || q.state !== 'woestijn') return;
  for (const st of desert.stones) {
    if (st.lit) continue;
    const dx = st.x - pos.x, dz = st.z - pos.z, d = Math.hypot(dx, dz);
    if (d > SWORD_REACH + 1.0) continue;
    let diff = Math.atan2(dx, dz) - rot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.3 && d > 1.8) continue;
    q.stones = [...new Set([...(q.stones || []), st.id])];
    desert.setStoneLit(st, true);
    fx.sparkle({ x: st.x, y: 5, z: st.z }, [0xffd23f, 0xffffff, 0xff8c42], 40, 6);
    sfx.ding();
    const n = q.stones.length;
    if (n >= SUN_STONE_IDS.length) {
      q.state = 'piramide';
      desert.setDoorOpen(true);
      sfx.rumble();
      shake = 1;
      fx.confetti({ x: st.x, z: st.z }, 60);
      ui.toast('☀️ Alle 3 de zonnestenen schijnen! De deur van de Grote Piramide gaat open!', 4500);
    } else {
      ui.toast(`☀️ Zonnesteen ${n} van 3 schijnt! Zie je de gouden lichtstraal?`, 3500);
    }
    refresh();
    save();
  }
}

// Raakt het zwaard een slijmpje?
function swordHits(pos, rot, damage, fromClone) {
  for (const e of enemies) {
    if (e.dead) continue;
    const dx = e.pos.x - pos.x, dz = e.pos.z - pos.z, d = Math.hypot(dx, dz);
    if (d - e.r > SWORD_REACH) continue;
    if (game.zone === sea && Math.abs((e.pos.y || 0) - (pos.y || 0)) > e.r + 1.7) continue; // onder water: ongeveer even hoog zwemmen
    let diff = Math.atan2(dx, dz) - rot;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.3 && d > e.r + 0.6) continue;
    if (e.hurt(damage, pos.x, pos.z, game)) onHit(e, fromClone);
  }
}

function onHit(e, fromClone) {
  const now = performance.now();
  if (now - lastHitSound > 70) { sfx.hit(); lastHitSound = now; }
  fx.sparkle({ x: e.pos.x, y: e.r, z: e.pos.z }, [0xffffff, 0xfff3b0], fromClone ? 5 : 10, 3);
  if (!fromClone) { hitStop = Math.max(hitStop, 0.05); shake = Math.max(shake, 0.15); }
}

// ---------- Clonen ----------
const nearMachine = () => game.zone === world
  && Math.hypot(player.pos.x - world.machine.front.x, player.pos.z - world.machine.front.z) <= CLONE_DISTANCE;

function makeClone() {
  if (ui.dialogOpen || ui.panelOpen || !reached(state.quest, 'aan') || squad.busy) return;
  if (!nearMachine()) { if (game.zone === world) ui.toast('Ga eerst voor de clonemachine staan!'); return; }
  if (state.clonesHidden) { state.clonesHidden = false; squad.setHidden(false, player); } // nieuwe clone? dan komen de anderen ook terug
  const max = maxClones(state);
  if (state.clones >= max) { ui.toast(`Je hebt al ${max} clones. Meer passen er niet!`); sfx.nope(); return; }
  state.clones++;
  world.machine.zap();
  squad.spawn(world.machine.x, world.machine.z);
  fx.sparkle({ x: world.machine.x, y: 1.6, z: world.machine.z }, [0x7af7ff, 0xffffff], 30, 5);
  sfx.clone();
  if (state.clones === TEAM_SIZE && state.quest.state === 'aan') {
    ui.toast(`🧬 ${TEAM_SIZE} clones! Professor Bolt wil je iets vertellen...`, 3500);
  } else if (state.clones >= max) {
    ui.toast(`🎉 Clone-team compleet: ${max} clones! 🎉`, 3500);
    setTimeout(() => { fx.confetti(player.pos); sfx.tada(); }, 900);
  } else {
    ui.toast(`🧬 Clone ${state.clones} gemaakt!`);
  }
  refresh();
  save();
}

// ---------- Winkel, rugzak en kaart ----------
function openShop() {
  const build = (body) => buildShop(body, state, (item) => {
    state.crystals -= item.price;
    if (item.kind === 'hoed') { state.hats.push(item.id); state.hat = item.id; }
    if (item.kind === 'hart') { state.maxHearts++; hearts = state.maxHearts; }
    if (item.kind === 'zwaard') state.sword = 2;
    sfx.buy();
    ui.toast(`${item.icon} ${item.name} gekocht!`);
    refresh();
    save();
    ui.refreshPanel(build);
  });
  ui.openPanel('Kraam van Koopman Kees', build);
}

// De winkels in De Stad: betalen met dezelfde kristallen als bij Koopman Kees
function openCityShop(keeper) {
  const build = (body) => buildCityShop(body, keeper.shop, state, (item) => {
    if (state.crystals < item.price) return; // (kan niet, maar voor de zekerheid)
    const d = itemInfo(item);
    state.crystals -= item.price;
    if (item.kind === 'toy') state.toys.push(item.id);
    if (item.kind === 'shirt') { state.shirts.push(item.id); state.shirt = item.id; }
    if (item.kind === 'book') state.books.push(item.id);
    if (item.kind === 'candy') state.candy[item.id] = (state.candy[item.id] || 0) + 1;
    sfx.buy();
    if (item.kind === 'toy' && item.id === 'robot') setTimeout(() => robot.hop(), 400);
    const where = item.kind === 'shirt' ? 'Je hebt hem meteen aan!' : 'Hij zit in je rugzak 🎒';
    ui.toast(`${d.icon} ${d.name} ${item.price ? 'gekocht' : 'gekregen'}! ${where}`, 2600);
    refresh();
    save();
    ui.refreshPanel(build);
  }, (item) => {
    const d = itemInfo(item);
    const short = item.price - state.crystals;
    sfx.nope();
    ui.toast(`Oei, je hebt nog net niet genoeg kristallen voor ${d.name}. Nog ${short} 💎 nodig!`, 3000);
  });
  ui.openPanel(CITY_TITLES[keeper.shop], build);
}
const CITY_TITLES = { speelgoed: 'Speelgoedwinkel', snoep: 'Snoepwinkel', kleding: 'Kledingwinkel', boek: 'Boekwinkel' };

// ---------- De Autowinkel en zelf rijden ----------
const CAR_ENTER_DISTANCE = 2.6;
// De Wolkenflitser mag ook in het bos en de woestijn (niet in het doolhof en niet in de piramide: dat is te makkelijk)
const WOLK_ZONES = ['bos', 'woestijn'];
const carHere = () => game.zone === city || (WOLK_ZONES.includes(game.zone.id) && myCar.id === 'wolk' && myCar.group === game.zone.group);
const nearMyCar = () => carHere() && !driving && myCar.distanceTo(player.pos) < CAR_ENTER_DISTANCE;
const carSpots = {}; // waar je auto in elke wereld geparkeerd staat (zolang het spel open is)
// Een vrije plek voor de Wolkenflitser vlak bij een punt (niet in een muur, niet voor een poort)
function wolkSpotNear(zone, at, rot = at.rot ?? 0) {
  const d = { x: Math.sin(rot), z: Math.cos(rot) };
  for (const [nx, nz, k] of [[d.z, -d.x, 3.2], [-d.z, d.x, 3.2], [d.x, d.z, 4], [d.z, -d.x, 5], [-d.z, d.x, 5], [-d.x, -d.z, 4], [d.x, d.z, 7]]) {
    const p = { x: at.x + nx * k, z: at.z + nz * k, rot };
    if (carSpotOk(p, zone)) return p;
  }
  return null;
}
function carDefaultSpot(zone) {
  if (zone === city) return city.showroom.pickup;
  const sp = zone === forest ? forest.spawns.fromDorp : desert.spawns.fromDorp;
  return wolkSpotNear(zone, sp) || { x: sp.x + 3, z: sp.z, rot: sp.rot ?? 0 };
}
// Zet je auto in de wereld waar je nu bent (als dat mag)
function placeCarIn(zone, id) {
  if (zone !== city && !(WOLK_ZONES.includes(zone.id) && state.car === 'wolk' && state.cars.includes('wolk'))) return;
  if (!state.car) return;
  myCar.attach(zone.group, zone.colliders);
  myCar.place(state.car, carSpots[zone.id] || carDefaultSpot(zone));
}
const SEAT_Y = { mini: 0.22, jeep: 0.5, sport: 0.12, race: 0.08, wolk: 0.18 };

function openCarShop() {
  const build = (body) => buildCarShop(body, state, {
    onBuy(id) {
      const c = CARS[id];
      if (state.crystals < c.price || state.cars.includes(id)) return;
      state.crystals -= c.price;
      state.cars.push(id);
      state.car = id;
      myCar.place(id, city.showroom.pickup);
      city.showroom.setOwned(state.cars);
      sfx.buy();
      setTimeout(() => sfx.toet(), 300);
      fx.confetti({ x: myCar.pos.x, y: 1, z: myCar.pos.z }, 60);
      ui.toast(`${c.icon} De ${c.name} is van jou! Hij staat klaar bij de garagedeur.`, 3500);
      refresh();
      save();
      ui.refreshPanel(build);
    },
    onPick(id) {
      state.car = id;
      myCar.place(id, city.showroom.pickup);
      sfx.click();
      ui.toast(`${CARS[id].icon} De ${CARS[id].name} staat klaar bij de garagedeur!`, 2500);
      save();
      ui.refreshPanel(build);
    },
    onTooPoor(id) {
      const c = CARS[id];
      sfx.nope();
      ui.toast(`Oei, je hebt nog net niet genoeg kristallen voor ${c.name}. Nog ${fmt(c.price - state.crystals)} 💎 nodig!`, 3000);
    },
  });
  ui.openPanel('Autowinkel', build);
}

function enterCar() {
  driving = true;
  myCar.setDriving(true);
  player.legsSit = true;
  sfx.toet();
  controls.flyMode = myCar.canFly;
  document.getElementById('fly-btns').classList.toggle('hidden', !myCar.canFly);
  if (myCar.canFly) ui.toast(matchMedia('(pointer: coarse)').matches ? '🛸 Wolkenflitser! Houd ⬆️ Omhoog ingedrukt om te vliegen, ⬇️ Omlaag om te zakken.' : '🛸 Wolkenflitser! Spatie = omhoog, Shift = omlaag. Uitstappen met E.', 3500);
  else ui.toast('🚗 Rijden maar! Druk nog eens op de knop om uit te stappen.', 2500);
}

function stopFlying() {
  controls.flyMode = false;
  controls.flyBtn.up = controls.flyBtn.down = false;
  document.getElementById('fly-btns').classList.add('hidden');
}

function exitCar() {
  // Vlieg je nog? Dan eerst rustig landen; als je beneden bent stap je vanzelf uit.
  if (myCar.flying) {
    if (myCar.blockedBelow) { ui.toast('🚫 Hier kun je niet landen. Vlieg eerst naar een vrije plek!', 2600); sfx.nope(); return; }
    if (!myCar.landing) { myCar.landing = true; ui.toast('🛬 Landen...', 1800); }
    return;
  }
  stopFlying();
  // Stap uit aan de zijkant (links of rechts, of achter de auto als het daar niet past)
  const d = myCar.dir;
  const tries = [[-d.z, d.x, 1.6], [d.z, -d.x, 1.6], [-d.x, -d.z, 2.0], [d.x, d.z, 2.0]];
  let spot = null;
  for (const [nx, nz, k] of tries) {
    const p = { x: myCar.pos.x + nx * k, z: myCar.pos.z + nz * k };
    const q = { ...p };
    player.pos.set(q.x, 0, q.z);
    player.resolveCollisions(game.zone);
    if (Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 0.3) { spot = p; break; }
  }
  if (!spot) { player.pos.set(myCar.pos.x, 0, myCar.pos.z); player.resolveCollisions(game.zone); }
  player.pos.y = 0;
  driving = false;
  myCar.setDriving(false);
  player.resolveCollisions(game.zone);
  player.ch.legs.forEach((l) => { l.rotation.x = 0; });
  // Geparkeerd voor de poort? Dan zet Vera hem netjes terug, zodat je er lopend door kunt
  if (game.zone.exits.some((ex) => Math.hypot(ex.x - myCar.pos.x, ex.z - myCar.pos.z) < 5)) {
    if (game.zone === city) {
      myCar.place(myCar.id, city.showroom.pickup);
      ui.toast('🚗 Vera Vroem zet je auto weer netjes bij de Autowinkel.', 2600);
    } else {
      myCar.place(myCar.id, carDefaultSpot(game.zone));
      ui.toast('🛸 De Wolkenflitser parkeert zichzelf even opzij.', 2600);
    }
  }
  sfx.click();
  save();
}

// Kickflip! (alleen hoog genoeg in de lucht, en niet te vaak)
let flipToastCd = 0;
function kickflip() {
  if (!driving || !myCar.canFly || ui.panelOpen || ui.dialogOpen) return;
  if (myCar.kickflip()) {
    sfx.whoosh();
    setTimeout(() => sfx.whoosh(), 350);
    ui.toast('Kickflip! 😎', 1400);
    return;
  }
  if (!myCar.flipT && myCar.alt < KICKFLIP_MIN_ALT && flipToastCd <= 0) { ui.toast('🔄 Vlieg eerst wat hoger voor een kickflip!', 2000); flipToastCd = 2.5; }
}

// Boost! (even dubbel zo snel; daarna laadt hij een paar seconden op)
function boostCar() {
  if (!driving || !myCar.canFly || ui.panelOpen || ui.dialogOpen) return;
  if (myCar.boost()) {
    sfx.whoosh();
    setTimeout(() => sfx.whoosh(), 200);
    shake = Math.max(shake, 0.25);
    ui.toast('🚀 BOOST!', 1200);
  } else if (flipToastCd <= 0 && myCar.boostT <= 0) { ui.toast('🚀 De boost laadt nog op...', 1500); flipToastCd = 2; }
}
const BASE_FOV = 50;

// Effecten van de Wolkenflitser: windwolkjes als je vliegt, en vanzelf uitstappen als je geland bent
let windCd = 0;
function flyFx(dt, wasFlying) {
  flipToastCd -= dt;
  document.getElementById('flip-btn').classList.toggle('off', !myCar.canKickflip);
  const bb = document.getElementById('boost-btn');
  bb.style.setProperty('--p', myCar.boostReady.toFixed(2));
  bb.classList.toggle('off', !myCar.canBoost && myCar.boostT <= 0);
  bb.classList.toggle('on', myCar.boostT > 0);
  if (myCar.boostT > 0) {
    // blauwe vlammen uit de achterkant
    const d = myCar.dir;
    for (const s of [-0.45, 0.45]) {
      fx.sparkle({ x: myCar.pos.x - d.x * 2.0 + d.z * s, y: myCar.alt + 0.45, z: myCar.pos.z - d.z * 2.0 - d.x * s }, [0x3a86ff, 0x7af7ff, 0xffffff, 0xff8c42], 3, 1.4);
    }
  }
  if (myCar.flipT) {
    // een glitterspoor tijdens de kickflip
    const a = myCar.roll, d = myCar.dir;
    fx.sparkle({ x: myCar.pos.x + Math.cos(a) * d.z * 1.1, y: myCar.alt + 0.6 + Math.sin(a) * 1.1, z: myCar.pos.z - Math.cos(a) * d.x * 1.1 }, [0xffd23f, 0xff8c42, 0x7af7ff, 0xffffff], 4, 1.5);
  }
  if (myCar.flying) {
    windCd -= dt;
    if (windCd <= 0) {
      windCd = 0.09;
      const d = myCar.dir, sp = Math.abs(myCar.speed);
      const back = sp > 1 ? 1.8 : 0;
      fx.sparkle({ x: myCar.pos.x - d.x * back + (Math.random() - 0.5) * 1.4, y: myCar.alt + 0.1, z: myCar.pos.z - d.z * back + (Math.random() - 0.5) * 1.4 }, [0xffffff, 0xd8f3ff, 0x7af7ff], 3, 1.2);
    }
  }
  if (!wasFlying && myCar.flying) sfx.toet();
  if (myCar.landing && !myCar.flying) {
    myCar.landing = false;
    fx.sparkle({ x: myCar.pos.x, y: 0.3, z: myCar.pos.z }, [0xffffff, 0x7af7ff], 18, 2.5);
    return true;
  } else if (myCar.landing && myCar.blockedBelow) {
    myCar.landing = false;
    ui.toast('🚫 Hier kun je niet landen. Vlieg eerst naar een vrije plek!', 2600);
  }
  return false;
}

// Snoep eten, met speelgoed spelen en boeken lezen (vanuit de rugzak)
const cityActions = {
  onShirt(id) { state.shirt = id; sfx.click(); refresh(); save(); },
  onCandy(id) {
    if (!(state.candy[id] > 0)) return;
    state.candy[id]--;
    sfx.slurp();
    if (id === 'raket') { boost = 20; ui.toast('🚀 Zoef! 20 seconden supersnel!', 2500); }
    if (id === 'lolly') { hearts = state.maxHearts; sfx.heal(); ui.toast('🍭 Mmm! Al je hartjes zijn weer vol.', 2500); }
    if (id === 'knal') { fx.confetti(player.pos, 70); sfx.tada(); ui.toast('🎉 PATS! Confetti!', 2000); }
    save();
  },
  onToy(id) {
    ui.closePanel();
    if (id === 'robot') robot.hop();
    if (id === 'jojo' || id === 'bal') fx.sparkle({ x: player.pos.x, y: 1.6, z: player.pos.z }, [0xffd23f, 0xffffff], 14, 3);
    if (id === 'beer') fx.sparkle({ x: player.pos.x, y: 1.8, z: player.pos.z }, [0xff8fab, 0xffffff], 18, 2);
    sfx.ding();
    ui.toast(`${TOYS[id].icon} ${TOYS[id].fun}`, 2800);
  },
  onBook(id) {
    ui.closePanel();
    talkPartner = null;
    ui.showDialog(`${BOOKS[id].icon} ${BOOKS[id].name}`, BOOKS[id].lines, null, 1.0);
  },
};

function openBackpack() {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  const build = (body) => buildBackpack(body, state, hearts, (id) => {
    state.hat = id;
    sfx.click();
    refresh();
    save();
    ui.refreshPanel(build);
  }, {
    ...cityActions,
    onShirt(id) { cityActions.onShirt(id); ui.refreshPanel(build); },
    onCandy(id) { cityActions.onCandy(id); ui.refreshPanel(build); },
    onMap() { ui.closePanel(); openTreasure(); },
    onJobs() { ui.closePanel(); openJobs(); },
    onCopy() { ui.closePanel(); openVoortgang('kopieren'); },
    onPaste() { ui.closePanel(); openVoortgang('plakken'); },
  });
  ui.openPanel('Rugzak', build);
}

// ---------- 📲 Voortgang meenemen (Safari -> app op het beginscherm) ----------
// Alleen kopiëren en plakken op hetzelfde apparaat: dit gaat nooit over het netwerk.
const mk = (tag, props = {}, text = '') => { const e = Object.assign(document.createElement(tag), props); if (text) e.textContent = text; return e; };
const vgTap = (b, fn) => b.addEventListener('click', (e) => { e.preventDefault(); fn(); }); // click: dan mag kopiëren op de iPhone
function saveSummary(s) {
  const bits = [`💎 ${fmt(s.crystals)} kristallen`];
  if (s.mapPieces && s.mapPieces.length) bits.push(`📜 ${s.mapPieces.length} van ${MAP_PIECES_TOTAL} stukjes schatkaart`);
  if (s.clones) bits.push(`🧬 ${s.clones} clones`);
  if (s.cars && s.cars.length) bits.push(`🚗 ${s.cars.length} auto${s.cars.length > 1 ? "'s" : ''}`);
  return bits.join(' · ');
}
function openVoortgang(mode = 'kopieren') {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  let code = '';
  const build = (body) => {
    const tabs = mk('div', { className: 'vg-tabs' });
    const t1 = mk('button', { type: 'button', id: 'vg-tab-kopieren', className: 'vg-tab' + (mode === 'kopieren' ? ' on' : '') }, '📤 Voortgang kopiëren');
    const t2 = mk('button', { type: 'button', id: 'vg-tab-plakken', className: 'vg-tab' + (mode === 'plakken' ? ' on' : '') }, '📥 Voortgang plakken');
    vgTap(t1, () => { mode = 'kopieren'; sfx.click(); ui.refreshPanel(build); });
    vgTap(t2, () => { mode = 'plakken'; sfx.click(); ui.refreshPanel(build); });
    tabs.append(t1, t2);
    body.append(tabs);
    const steps = mk('ol', { className: 'vg-steps' });
    for (const t of ['Kopieer je voortgang in Safari (hier op 📤).', 'Open de app op je beginscherm.', 'Ga naar 🎒 → 📥 Voortgang plakken en plak de code.']) steps.append(mk('li', {}, t));
    if (mode === 'kopieren') {
      save();
      code = makeCode(state);
      body.append(mk('p', { className: 'panel-note' }, 'Neem je spel mee naar een ander spel op dit apparaat, bijvoorbeeld van Safari naar de app op je beginscherm:'), steps);
      const box = mk('textarea', { id: 'vg-code', className: 'vg-code', readOnly: true, rows: 3, spellcheck: false });
      box.value = code;
      box.setAttribute('autocomplete', 'off');
      const msg = mk('div', { id: 'vg-msg', className: 'code-msg' });
      const copy = mk('button', { type: 'button', id: 'vg-copy', className: 'vg-btn' }, '📋 Kopieer de code');
      vgTap(copy, async () => {
        let ok = false;
        try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(code); ok = true; } } catch (e) { /* hieronder het oude trucje */ }
        if (!ok) {
          try { box.focus(); box.select(); box.setSelectionRange(0, code.length); ok = document.execCommand('copy'); } catch (e) { ok = false; }
        }
        if (ok) { sfx.tada(); msg.style.color = '#2d6a4f'; msg.textContent = '✅ Gekopieerd! Open nu de app en plak hem daar.'; }
        else { sfx.nope(); msg.style.color = '#c1121f'; msg.textContent = 'Kopiëren lukte niet vanzelf. Houd je vinger op de code, kies "Selecteer alles" en dan "Kopieer".'; box.focus(); box.select(); }
      });
      body.append(box, mk('div', { className: 'code-row' }), msg);
      body.querySelector('.code-row').append(copy);
      body.append(mk('p', { className: 'panel-note small' }, `Dit zit erin: ${saveSummary(state)}. Geef deze code niet aan anderen: het is jouw spel!`));
    } else {
      body.append(mk('p', { className: 'panel-note' }, 'Heb je een code gekopieerd? Plak hem hier (houd je vinger in het vak en kies "Plak"):'));
      const box = mk('textarea', { id: 'vg-input', className: 'vg-code', rows: 3, spellcheck: false, placeholder: 'CLONES1....' });
      box.setAttribute('autocomplete', 'off'); box.setAttribute('autocapitalize', 'off'); box.setAttribute('autocorrect', 'off');
      const msg = mk('div', { id: 'vg-msg', className: 'code-msg' });
      const row = mk('div', { className: 'code-row' });
      const go = mk('button', { type: 'button', id: 'vg-go', className: 'vg-btn' }, '✅ Zet in dit spel');
      const ask = mk('div', { id: 'vg-ask', className: 'vg-ask hidden' });
      row.append(go);
      vgTap(go, () => {
        const r = readCode(box.value);
        ask.classList.add('hidden'); ask.innerHTML = '';
        if (!r.ok) { sfx.nope(); msg.style.color = '#c1121f'; msg.textContent = r.msg; return; }
        msg.textContent = '';
        sfx.click();
        ask.append(mk('p', { className: 'vg-found' }, `In deze code: ${saveSummary(r.save)}`),
          mk('p', { className: 'vg-warn' }, '⚠️ Dit vervangt je huidige voortgang. Zeker weten?'));
        const yes = mk('button', { type: 'button', id: 'vg-yes', className: 'vg-btn' }, '👍 Ja, zet erin');
        const no = mk('button', { type: 'button', id: 'vg-no', className: 'vg-btn grey' }, '✋ Nee, toch niet');
        vgTap(no, () => { sfx.click(); ask.classList.add('hidden'); ask.innerHTML = ''; msg.style.color = '#2d3142'; msg.textContent = 'Oké, er is niets veranderd.'; });
        vgTap(yes, () => {
          saveLocked = true; // vanaf nu niet meer opslaan (ook niet bij het herladen)
          writeSave(r.save);
          sfx.tada();
          msg.style.color = '#2d6a4f'; msg.textContent = '🎉 Gelukt! Het spel start opnieuw met je voortgang...';
          ask.classList.add('hidden');
          setTimeout(() => location.reload(), 900);
        });
        const r2 = mk('div', { className: 'code-row' }); r2.append(yes, no);
        ask.append(r2);
        ask.classList.remove('hidden');
        try { ask.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (e) { /* oude browser */ }
      });
      body.append(box, row, msg, ask);
    }
  };
  ui.openPanel('📲 Voortgang meenemen', build);
}

// Waar moet je heen? (de ster op de kaart)
function questTarget() {
  const q = state.quest, z = game.zone.id;
  if (z === 'stad') {
    if (!state.cityGift) return city.mayor.pos;
    return cityJobs.target(state, jobCtx()) || (nextJob(state) ? city.mayor.pos : null);
  }
  const toDesertGate = { x: -22, z: 0 };
  if (q.state === 'woestijn') {
    if (z === 'dorp') return toDesertGate;
    if (z === 'woestijn') {
      let best = null, bd = Infinity;
      for (const st of desert.stones) {
        const d = Math.hypot(st.x - player.pos.x, st.z - player.pos.z);
        if (!st.lit && d < bd) { bd = d; best = st; }
      }
      return best;
    }
    return null;
  }
  if (q.state === 'piramide') return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.door : z === 'piramide' ? pyramid.boss : null;
  if (q.state === 'schat') {
    // naar Het Doolhof (in het doolhof zelf: geen ster, zoek de weg maar!)
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.mazePortal : z === 'piramide' ? pyramid.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (z === 'vulkaan') {
    // in de vulkaan: naar de draak (of het kaartstuk), en daarna terug naar de uitgang
    if (state.mapPieces.includes('vulkaan')) return (['kaart', 'kaart2', 'kaart3'].includes(q.state) ? volcano.exit : null);
    return volcano.boss;
  }
  if (z === 'onderwater') {
    // onder water: naar de inktvis (of het kaartstuk), en daarna terug naar de uitgang
    if (state.mapPieces.includes('onderwater')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) ? sea.exit : null);
    return sea.boss;
  }
  if (z === 'ijs') {
    // in de ijswereld: naar de draak (of het kaartstuk), en daarna terug naar de uitgang
    if (state.mapPieces.includes('ijs')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) ? ice.exit : null);
    return ice.boss;
  }
  if (z === 'spook') {
    // in het spookkasteel: stap voor stap (sleutel, deur, hendel...), daarna naar de spookkoning en terug naar de uitgang
    if (state.mapPieces.includes('spook')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) ? castle.exit : null);
    if (state.castle.king) return castle.arena;
    return castle.goal(state.castle);
  }
  if (z === 'jungle') {
    // in de jungle: tempels/lianen, daarna naar de reuzenaap en terug naar de uitgang
    if (state.mapPieces.includes('jungle')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) || (q.state === 'schat7' && !state.mapPieces.includes('ruimte')) || (q.state === 'schat8' && !state.mapPieces.includes('fabriek')) ? jungle.exit : null);
    if (state.jungle.ape) return jungle.arena;
    return jungle.goal(state.jungle);
  }
  if (z === 'ruimte') {
    // in de ruimte: van planeet naar planeet, dan naar de baas en terug naar de uitgang
    if (state.mapPieces.includes('ruimte')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) || (q.state === 'schat8' && !state.mapPieces.includes('fabriek')) ? space.exit : null);
    if (state.ruimte.alien) return space.arena;
    return space.goal(player.pos);
  }
  if (z === 'fabriek') {
    // in de fabriek: hal voor hal naar de Controlekamer, en daarna terug naar de uitgang
    if (state.mapPieces.includes('fabriek')) return (['kaart', 'kaart2', 'kaart3', 'kaart4', 'kaart5', 'kaart6', 'kaart7', 'kaart8', 'kaart9'].includes(q.state) ? factory.exit : null);
    if (state.fabriek.mats) return factory.arena;
    return factory.goal(player.pos);
  }
  if (q.state === 'schat8' && !state.mapPieces.includes('fabriek')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.factoryPortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'onderwater' ? sea.exit : z === 'ijs' ? ice.exit : z === 'spook' ? castle.exit : z === 'jungle' ? jungle.exit : z === 'ruimte' ? space.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat7' && !state.mapPieces.includes('ruimte')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.spacePortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'onderwater' ? sea.exit : z === 'ijs' ? ice.exit : z === 'spook' ? castle.exit : z === 'jungle' ? jungle.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat6' && !state.mapPieces.includes('jungle')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.junglePortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'onderwater' ? sea.exit : z === 'ijs' ? ice.exit : z === 'spook' ? castle.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat5' && !state.mapPieces.includes('spook')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.castlePortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'onderwater' ? sea.exit : z === 'ijs' ? ice.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat4' && !state.mapPieces.includes('ijs')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.icePortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'onderwater' ? sea.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat3' && !state.mapPieces.includes('onderwater')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.seaPortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'vulkaan' ? volcano.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'schat2' && !state.mapPieces.includes('vulkaan')) {
    return z === 'dorp' ? toDesertGate : z === 'woestijn' ? desert.volcanoPortal : z === 'piramide' ? pyramid.exit : z === 'doolhof' ? maze.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  if (q.state === 'kaart' || q.state === 'kaart2' || q.state === 'kaart3' || q.state === 'kaart4' || q.state === 'kaart5' || q.state === 'kaart6' || q.state === 'kaart7' || q.state === 'kaart8' || q.state === 'kaart9' || (q.state === 'held' && isCityDone(state))) {
    if (z === 'doolhof') return maze.exit;
    return z === 'dorp' ? bolt.pos : z === 'woestijn' ? desert.exit : z === 'piramide' ? pyramid.exit : z === 'bos' ? { x: 0, z: 22 } : z === 'grot' ? cave.exit : null;
  }
  const toVillageExit = { x: 0, z: 22 }, toForestFromCave = cave.exit;
  if (q.state === 'bezig') {
    if (q.gears.length >= GEARS_NEEDED) return bolt.pos;
    return gears.find((g) => !q.gears.includes(g.id));
  }
  if (['nieuw', 'klaar', 'batterij'].includes(q.state) || (q.state === 'aan' && state.clones >= TEAM_SIZE)) {
    return z === 'dorp' ? bolt.pos : z === 'bos' ? toVillageExit : toForestFromCave;
  }
  if (q.state === 'aan') return world.machine.front;
  if (q.state === 'zwaard') return z === 'dorp' ? { x: 0, z: -22 } : z === 'bos' ? { x: 0, z: -19 } : null;
  if (q.state === 'grot') return z === 'dorp' ? { x: 0, z: -22 } : z === 'bos' ? { x: 0, z: -21 } : cave.king;
  return null;
}

// De schatkaart bekijken (uit de rugzak, of meteen als je een stukje vindt)
function openTreasure() {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  ui.openPanel('📜 De schatkaart', (body) => buildTreasureMap(body, state));
}

// ---------- Geheime code (verstopt: tik 5 keer snel op je kristallen) ----------
async function useCode(raw) {
  const code = String(raw || '').toUpperCase().replace(/\s+/g, '');
  // Dex zijn eigen code: elke keer +1.000 (de code zelf staat nergens, alleen een hash; zie secret.js)
  const secret = SECRET_CODES.includes(code) ? null : await secretCode(code);
  if (secret === 'auto') return giveSecretCar();
  if (secret === 'dex') {
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + PRIVATE_REWARD);
    sfx.tada();
    fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0x7af7ff, 0xffffff, 0xffd23f], 60, 5);
    ui.toast(`💎 +${fmt(PRIVATE_REWARD)} kristallen!`, 3000);
    refresh();
    save();
    return { ok: true, msg: `🎉 Gelukt! +${fmt(PRIVATE_REWARD)} kristallen 💎` };
  }
  if (!SECRET_CODES.includes(code)) { sfx.nope(); return { ok: false, msg: 'Die code klopt niet.' }; }
  if (state.codes.includes(code)) { sfx.nope(); return { ok: false, msg: 'Deze code heb je al gebruikt!' }; }
  state.codes.push(code);
  const reward = CODE_REWARDS[code];
  state.crystals = Math.min(MAX_CRYSTALS, state.crystals + reward);
  sfx.tada();
  fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0x7af7ff, 0xffffff, 0xffd23f], 50, 5);
  ui.toast(`💎 Geheime code! Je krijgt ${fmt(reward)} kristallen!`, 3500);
  refresh();
  save();
  return { ok: true, msg: `🎉 Gelukt! +${fmt(reward)} kristallen 💎` };
}
// De geheime auto-code: de Wolkenflitser, gratis (zo vaak je wilt)
// In De Stad: hij staat meteen naast je. Ergens anders (daar kun je niet rijden): hij wacht bij de ingang van De Stad.
function carSpotOk(p, zone = city) {
  const q = { x: p.x, z: p.z };
  collide(q, CAR_R, zone);
  if (Math.hypot(q.x - p.x, q.z - p.z) > 0.05) return false;
  if (zone.exits.some((ex) => Math.hypot(ex.x - p.x, ex.z - p.z) < 6)) return false;
  return !(zone.npcs || []).some((n) => Math.hypot(n.pos.x - p.x, n.pos.z - p.z) < CAR_R + 0.8);
}
function giveSecretCar() {
  if (driving) { sfx.nope(); return { ok: false, msg: 'Stap eerst uit je auto!' }; }
  if (!state.cars.includes('wolk')) state.cars.push('wolk');
  state.car = 'wolk';
  myCar.place(null); // de oude auto even weg (anders botst de nieuwe ertegen)
  let spot = null;
  // In De Stad, het bos en de woestijn staat hij meteen naast je; ergens anders wacht hij in De Stad
  const here = game.zone === city || WOLK_ZONES.includes(game.zone.id);
  const zone = here ? game.zone : city;
  myCar.attach(zone.group, zone.colliders);
  if (here) {
    const d = { x: Math.sin(player.rot), z: Math.cos(player.rot) };
    for (const [nx, nz, k] of [[d.z, -d.x, 2.8], [-d.z, d.x, 2.8], [d.x, d.z, 3.2], [-d.x, -d.z, 3.2], [d.z, -d.x, 4.2], [-d.z, d.x, 4.2]]) {
      const p = { x: player.pos.x + nx * k, z: player.pos.z + nz * k, rot: player.rot };
      if (carSpotOk(p, zone)) { spot = p; break; }
    }
    if (!spot && zone !== city) spot = carDefaultSpot(zone);
  } else {
    const a = city.spawns.fromDorp;
    for (const [dx, dz] of [[3.6, -5], [-3.6, -5], [0, -7.5]]) { const p = { x: a.x + dx, z: a.z + dz, rot: Math.PI }; if (carSpotOk(p)) { spot = p; break; } }
  }
  if (!spot) spot = city.showroom.pickup; // geen plekje? dan bij de Autowinkel
  myCar.place('wolk', spot);
  carSpots[zone.id] = { ...spot };
  city.showroom.setOwned(state.cars);
  sfx.tada();
  if (here) {
    fx.sparkle({ x: spot.x, y: 1, z: spot.z }, [0x7af7ff, 0xffffff, 0x9b5de5], 50, 4);
    fx.confetti({ x: spot.x, z: spot.z }, 40);
    ui.toast('🛸 Daar is de Wolkenflitser! Stap maar in! 🚗✨', 3500);
  } else {
    fx.sparkle({ x: player.pos.x, y: 1.5, z: player.pos.z }, [0x7af7ff, 0xffffff, 0x9b5de5], 40, 4);
    ui.toast('De Wolkenflitser staat voor je klaar in De Stad! 🚗✨', 3800);
  }
  refresh();
  save();
  return { ok: true, msg: '🎉 Gelukt! 🛸 De Wolkenflitser is van jou!' };
}
function openCode() {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  ui.openPanel('🤫 Geheime code', (body) => {
    const p = document.createElement('p');
    p.className = 'panel-note';
    p.textContent = 'Weet jij een geheime code? Typ hem hier:';
    const row = document.createElement('div');
    row.className = 'code-row';
    const input = document.createElement('input');
    Object.assign(input, { id: 'code-input', type: 'text', maxLength: 20, autocomplete: 'off', spellcheck: false, placeholder: 'CODE' });
    input.setAttribute('autocapitalize', 'characters');
    const ok = document.createElement('button');
    ok.id = 'code-ok'; ok.type = 'button'; ok.textContent = 'OK';
    const msg = document.createElement('div');
    msg.id = 'code-msg'; msg.className = 'code-msg';
    const go = async () => { const r = await useCode(input.value); msg.textContent = r.msg; msg.style.color = r.ok ? '#2d6a4f' : '#c1121f'; if (r.ok) input.value = ''; };
    ok.addEventListener('pointerdown', (e) => { e.preventDefault(); go(); });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
    row.append(input, ok);
    body.append(p, row, msg);
    setTimeout(() => input.focus(), 50);
  });
}
let crystalTaps = [];
document.getElementById('crystals').addEventListener('pointerdown', (e) => {
  e.preventDefault(); e.stopPropagation();
  const now = performance.now();
  crystalTaps = crystalTaps.filter((t0) => now - t0 < 2500);
  crystalTaps.push(now);
  if (crystalTaps.length >= 5) { crystalTaps = []; openCode(); }
});

// ---------- Clones even weg (👻) en weer terug ----------
function toggleClones() {
  if (!started || ui.dialogOpen || ui.panelOpen || transition) return;
  if (!state.clones) return;
  state.clonesHidden = !state.clonesHidden;
  squad.setHidden(state.clonesHidden, player);
  if (state.clonesHidden) {
    fx.poof(player.pos, 0x7af7ff, 1.5);
    ui.toast('👻 Je clones zijn even weg. Druk nog eens om ze terug te halen!', 3000);
  } else {
    fx.sparkle({ x: player.pos.x, y: 1, z: player.pos.z }, [0x7af7ff, 0xffffff], 30, 4);
    ui.toast('🧬 Je clones zijn terug!', 2000);
  }
  sfx.click();
  refresh();
  save();
}

function openMap() {
  if (ui.dialogOpen || ui.panelOpen || !started) return;
  const zone = game.zone;
  ui.openPanel(`Kaart: ${zone.name}`, (body) => buildMap(body, {
    zone, player, clones: squad.list, enemies, npcs: zone.npcs, target: questTarget(), labels: zone.labels || [],
  }));
}

function toggleSound() {
  state.sound = !state.sound;
  setSoundOn(state.sound);
  ui.setToggles(state.sound, state.music);
  save();
}
function toggleMusic() {
  state.music = !state.music;
  setMusicOn(state.music);
  ui.setToggles(state.sound, state.music);
  save();
}

// ---------- Tikken op het scherm ----------
const raycaster = new THREE.Raycaster();
function onTap(x, y) {
  if (!started || ui.panelOpen || transition || fainting) return;
  if (ui.dialogOpen) { ui.nextLine(); return; }
  if (driving) return; // tijdens het rijden: handen aan het stuur!
  const p = new THREE.Vector2((x / window.innerWidth) * 2 - 1, -(y / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(p, camera);
  for (const t of game.zone.talkables) {
    if (raycaster.intersectObject(t.mesh, true).length) {
      if (t.distanceTo(player.pos) <= (t.sign ? SIGN_DISTANCE + 0.6 : TALK_DISTANCE)) talkTo(t);
      else ui.toast('Loop eerst wat dichterbij!');
      return;
    }
  }
  if (game.zone === world && reached(state.quest, 'aan') && raycaster.intersectObject(world.machine.group, true).length) makeClone();
  if (carHere() && myCar.model && !driving && raycaster.intersectObject(myCar.model.g, true).length) {
    if (nearMyCar()) enterCar(); else ui.toast('Loop eerst wat dichterbij!');
  }
}

const controls = new Controls({
  canvas,
  base: document.getElementById('joy-base'),
  knob: document.getElementById('joy-knob'),
  talkBtn: document.getElementById('talk-btn'),
  cloneBtn: document.getElementById('clone-btn'),
  onAction: action,
  onClone: makeClone,
  onTap,
  onKey: (k) => {
    if (k === 'escape') ui.closePanel();
    else if (ui.panelOpen) ui.closePanel();
    else if (k === 'f') kickflip();
    else if (k === 'r') boostCar();
    else if (k === 'm') openMap();
    else if (k === 'h') toggleClones();
    else if (k === 'j') spaceJump();
    else openBackpack();
  },
});

// ---------- Samen spelen (met een code) ----------
// Alleen waar je bent wordt gedeeld (wereld, plek, kant, auto). Je save, kristallen en codes blijven van jou.
const net = createNet({
  scene,
  zones: Object.keys(zones),
  getLocal: () => (driving && myCar.model
    ? { w: game.zone.id, x: myCar.pos.x, z: myCar.pos.z, r: myCar.rot, y: myCar.alt, c: myCar.id }
    : { w: game.zone.id, x: player.pos.x, z: player.pos.z, r: player.rot, y: 0, c: '' }),
  onChange: () => { updateCoopStatus(); if (ui.panelOpen && coopOpen) ui.refreshPanel(buildCoop); },
  onToast: (t) => ui.toast(t, 2600),
});
let coopOpen = false, coopJoinMode = false;
function coopText() {
  const n = net.friends;
  if (net.status === 'verbonden') return n ? `🤝 Verbonden met ${n} ${n === 1 ? 'vriend' : 'vrienden'}` : '🤝 Verbonden';
  if (net.status === 'wachten') return `🤝 Code ${net.code}: wachten op vrienden...`;
  if (net.status === 'laden' || net.status === 'verbinden') return '🤝 Verbinden...';
  return '';
}
function updateCoopStatus() {
  const el = document.getElementById('coop-status');
  const t = coopText();
  el.textContent = t;
  el.classList.toggle('hidden', !t);
  document.getElementById('coop-btn').classList.toggle('on', net.status === 'verbonden');
}
function coopButton(text, cls, fn) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'coop-choice ' + (cls || ''); b.textContent = text;
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
  return b;
}
function buildCoop(body) {
  const note = (t, cls = 'panel-note') => { const p = document.createElement('p'); p.className = cls; p.textContent = t; body.append(p); return p; };
  const active = net.status === 'wachten' || net.status === 'verbonden' || net.status === 'laden' || net.status === 'verbinden';
  if (active) {
    if (net.mode === 'host' && net.code) {
      note('Geef deze code aan je vriend (zeg hem of laat hem zien):');
      const c = document.createElement('div'); c.id = 'coop-code'; c.className = 'coop-code'; c.textContent = net.code; body.append(c);
    } else if (net.code) note(`Code: ${net.code}`);
    note(coopText() || '🤝 Verbinden...', 'panel-note coop-now');
    if (net.status === 'verbonden') {
      const list = document.createElement('div'); list.className = 'coop-list';
      const me = net.slot;
      const slots = [me, ...[...net.remotes.values()].filter((r) => r.target).map((r) => r.slot)].sort();
      for (const s of slots) {
        const chip = document.createElement('span'); chip.className = 'coop-player';
        chip.style.borderColor = '#' + PLAYER_COLORS[s].toString(16).padStart(6, '0');
        chip.textContent = playerName(s) + (s === me ? ' (jij)' : '');
        list.append(chip);
      }
      body.append(list);
      note('Iedereen houdt zijn eigen kristallen, spullen en voortgang. Ga naar dezelfde wereld, dan zie je elkaar!', 'panel-note small');
    }
    body.append(coopButton('🔌 Stoppen met samen spelen', 'stop', () => { net.stop(); coopJoinMode = false; ui.refreshPanel(buildCoop); }));
    return;
  }
  if (net.status === 'fout' && net.error) { const m = note('😕 ' + net.error, 'panel-note coop-err'); m.id = 'coop-error'; }
  if (!coopJoinMode) {
    note(`Speel samen met je vrienden (met z'n vieren kan ook)! Eén maakt een code, de anderen typen hem in.`);
    const row = document.createElement('div'); row.className = 'coop-row';
    row.append(
      coopButton('✨ Code maken', 'make', () => { net.host(); }),
      coopButton('⌨️ Code invoeren', 'enter', () => { coopJoinMode = true; ui.refreshPanel(buildCoop); }),
    );
    body.append(row);
    return;
  }
  note('Typ de code van je vriend:');
  const row = document.createElement('div'); row.className = 'code-row';
  const input = document.createElement('input');
  Object.assign(input, { id: 'coop-input', type: 'text', maxLength: 10, autocomplete: 'off', spellcheck: false, placeholder: 'BOS-4821' });
  input.setAttribute('autocapitalize', 'characters');
  const ok = document.createElement('button'); ok.id = 'coop-join'; ok.type = 'button'; ok.textContent = 'Meedoen';
  const go = () => net.join(input.value);
  ok.addEventListener('pointerdown', (e) => { e.preventDefault(); go(); });
  input.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); go(); } });
  row.append(input, ok);
  body.append(row);
  body.append(coopButton('← Terug', 'back', () => { coopJoinMode = false; ui.refreshPanel(buildCoop); }));
  setTimeout(() => input.focus(), 50);
}
function openCoop() {
  if (ui.dialogOpen || !started) return;
  if (ui.panelOpen) ui.closePanel();
  coopOpen = true;
  if (net.status === 'fout') { net.status = 'uit'; }
  ui.openPanel('🤝 Samen spelen', buildCoop, () => { coopOpen = false; coopJoinMode = false; if (net.status === 'fout') net.status = 'uit'; });
}

const tapBtn = (id, fn) => document.getElementById(id).addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); fn(); });
tapBtn('sound-btn', toggleSound);
tapBtn('music-btn', toggleMusic);
controls.holdButton(document.getElementById('fly-up'), 'up');
controls.holdButton(document.getElementById('fly-down'), 'down');
tapBtn('bag-btn', openBackpack);
tapBtn('map-btn', openMap);
tapBtn('coop-btn', openCoop);
tapBtn('ghost-btn', toggleClones);
tapBtn('flip-btn', kickflip);
tapBtn('boost-btn', boostCar);
ui.onVoice = (pitch) => sfx.voice(pitch);

// ---------- De drukknoppen voor de grotdeur ----------
let plateHint = 0;
function updatePlates(dt) {
  squad.clearHolds();
  const plates = forest.plates;
  plateHint -= dt;
  if (forest.doorOpen) { plates.forEach((p) => { p.pressed = true; }); return; }
  const onPlate = plates.find((p) => Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 0.75);
  // Sta jij op een knop? Dan helpen je clones mee op de andere knoppen
  if (onPlate) for (const p of plates) if (p !== onPlate) squad.holdNearest(p.x, p.z, 2.8);
  const people = [player.pos, ...squad.list.filter((c) => c.spawning <= 0).map((c) => c.pos)];
  for (const p of plates) {
    const was = p.pressed;
    p.pressed = people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.72);
    if (p.pressed && !was) sfx.click();
  }
  if (plates.every((p) => p.pressed)) {
    forest.setDoorOpen(true);
    if (state.quest.state === 'zwaard') state.quest.state = 'grot';
    sfx.rumble();
    shake = 1.2;
    ui.toast('🚪 De grotdeur gaat open!', 3000);
    refresh();
    save();
  } else if (onPlate && squad.list.length < 2 && plateHint <= 0) {
    ui.toast('Je hebt meer mensen nodig... Wie kan je helpen?', 3000);
    plateHint = 6;
  }
}

// ---------- Het Doolhof: deuren, kistjes, bloemen, rotsen en doornen ----------
let trailTime = 0, mazeHint = 0, trapCool = 0;
const MAZE_HOLD = 6; // zo ver mag een clone weg zijn om op een knop te gaan staan
function updateMaze(dt, paused) {
  maze.focus = player.pos;
  maze.uniforms.uCut.value.set(player.pos.x, 0, player.pos.z);
  if (maze.explore(player.pos.x, player.pos.z)) dirty = true;
  if (paused || transition) return;
  const m = state.maze;
  mazeHint -= dt;
  trapCool -= dt;
  // drukknoppen: sta op een knop, dan helpen je clones op de andere knoppen
  squad.clearHolds();
  const people = [player.pos, ...squad.list.filter((c) => c.spawning <= 0).map((c) => c.pos)];
  for (const sw of maze.switches) {
    const door = maze.doors[sw.door];
    if (door.open) { sw.plates.forEach((p) => { p.pressed = true; p.m.position.y = 0.0; }); continue; }
    const onPlate = sw.plates.find((p) => Math.hypot(player.pos.x - p.x, player.pos.z - p.z) < 0.75);
    if (onPlate) for (const p of sw.plates) if (p !== onPlate) squad.holdNearest(p.x, p.z, MAZE_HOLD);
    for (const p of sw.plates) {
      const was = p.pressed;
      p.pressed = people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.72);
      p.m.position.y = p.pressed ? 0.0 : 0.06;
      if (p.pressed && !was) sfx.click();
    }
    if (sw.plates.every((p) => p.pressed)) {
      door.open = true; door.box.off = true;
      if (!m.doors.includes(door.id)) m.doors.push(door.id);
      sfx.rumble();
      shake = Math.max(shake, 0.8);
      fx.sparkle({ x: door.x, y: 2, z: door.z }, [door.color, 0xffffff], 30, 4);
      ui.toast(`🚪 De ${door.name} deur gaat open! (${m.doors.length}/3)`, 3000);
      mazeHint = 0; // bij de volgende deur meteen weer een tip
      maze.hideTrail();
      refresh();
      save();
    } else if (onPlate && mazeHint <= 0) {
      const need = sw.plates.length - 1;
      if (squad.list.length < need) {
        ui.toast(state.clonesHidden ? '👻 Je clones zijn weg! Haal ze terug, dan kunnen ze helpen.'
          : `Er zijn ${sw.plates.length} knoppen... Je hebt ${need} clones nodig!`, 3000);
        mazeHint = 6;
      }
    }
  }
  // kistjes: loop ertegenaan, dan gaan ze open
  for (const c of maze.chests) {
    if (c.opened || Math.hypot(player.pos.x - c.x, player.pos.z - c.z) > 1.3) continue;
    c.opened = true;
    if (!m.chests.includes(c.id)) m.chests.push(c.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + c.n);
    sfx.tada();
    fx.sparkle({ x: c.x, y: 1, z: c.z }, [0x7af7ff, 0xffffff, 0xffd23f], 30, 4);
    ui.toast(`🧰 Een schatkist! +${fmt(c.n)} kristallen 💎`, 2500);
    refresh();
    save();
  }
  // kristalbloemen: een glinsterend spoor wijst de weg (een halve minuut)
  for (const f of maze.flowers) {
    if (f.cool > 0 || Math.hypot(player.pos.x - f.x, player.pos.z - f.z) > 1.1) continue;
    f.cool = 40;
    trailTime = 30;
    sfx.powerUp();
    fx.sparkle({ x: f.x, y: 1, z: f.z }, [0x9bf6ff, 0xffffff], 25, 3);
    ui.toast('✨ Kristalbloem! Volg de glinsters...', 2500);
  }
  if (trailTime > 0) {
    trailTime -= dt;
    // naar de knoppen van de volgende dichte deur, of naar het midden
    const next = maze.switches.find((s) => !maze.doors[s.door].open);
    const goal = next ? { i: next.i, j: next.j } : maze.center;
    maze.showTrail(maze.route(player.pos, goal));
    if (trailTime <= 0) maze.hideTrail();
  }
  // rollende rotsen en doornen
  if (trapCool <= 0 && !fainting) {
    for (const b of maze.boulders) {
      if (!b.rolling) continue;
      if (Math.hypot(player.pos.x - b.pos.x, player.pos.z - b.pos.z) < 1.5) {
        game.hurtPlayer(1, b.pos.x, b.pos.z, 18); trapCool = 1.2; shake = Math.max(shake, 0.5); break;
      }
    }
  }
  if (trapCool <= 0 && !fainting) {
    for (const th of maze.thorns) {
      if (th.up && Math.abs(player.pos.x - th.x) < 1.25 && Math.abs(player.pos.z - th.z) < 1.25) {
        game.hurtPlayer(1, th.x, th.z, 10); trapCool = 1.2; break;
      }
    }
  }
}

// ---------- De Onderwaterwereld: zwemmen, lucht, stroming en kistjes ----------
function setSwimming(on) {
  controls.swimMode = on;
  if (!on) { controls.flyBtn.up = controls.flyBtn.down = false; player.mesh.rotation.x = 0; }
  const fb = document.getElementById('fly-btns');
  fb.classList.toggle('swim', on);
  if (on) fb.classList.remove('hidden');
  else if (!driving || !myCar.canFly) fb.classList.add('hidden');
  ui.setInk(false);
}
function updateSea(dt, paused) {
  const p = player.pos;
  seaToastCd -= dt; urchinToastCd -= dt;
  // ink van de inktvis
  inkTime = Math.max(0, inkTime - dt);
  ui.setInk(inkTime > 0);
  if (paused || transition || fainting) return;
  // omhoog en omlaag zwemmen (en heel langzaam een beetje zakken als je niks doet)
  const lift = controls.lift;
  p.y = Math.max(0, Math.min(SURFACE, p.y + (lift ? lift * 4.2 : -0.35) * dt));
  sea.setDepth(p.y);
  // je zwemt: een beetje schuin naar voren, met trappelende benen
  player.mesh.rotation.x = player.walkAmount > 0.3 ? 0.35 : lift > 0 ? -0.15 : 0;
  // clones zwemmen op dezelfde hoogte mee
  for (const c of squad.list) c.pos.y += (p.y - c.pos.y) * Math.min(1, dt * 4);
  // de stroming sleurt je mee
  const cur = sea.currentAt(p);
  if (cur) {
    p.x += cur.x * dt; p.z += cur.z * dt;
    player.resolveCollisions(sea);
    if (!cur.weak && seaToastCd <= 0 && !sea.__currentSeen) { sea.__currentSeen = true; ui.toast('🌊 De stroming sleurt je mee! Vlak bij de bodem (bij het zeewier) is hij zwak.', 3600); seaToastCd = 4; }
  }
  // zee-egels op de bodem (aan de randen van de stroming)
  if (sea.onUrchins(p) && player.invuln <= 0) {
    game.hurtPlayer(1, p.x > 0 ? p.x + 1 : p.x - 1, p.z, 10);
    if (urchinToastCd <= 0) { ui.toast('🦔 Au, zee-egels! Zwem hoger of blijf van de rand weg.', 2800); urchinToastCd = 5; }
  }
  // lucht: in de lagune adem je, verder loopt je luchtmeter leeg
  if (sea.inLagoon(p)) air = Math.min(AIR_MAX, air + dt * 12);
  else air = Math.max(0, air - dt);
  const v = sea.inVent(p);
  if (v) {
    air = Math.min(AIR_MAX, air + dt * 14);
    if (Math.random() < dt * 8) fx.sparkle({ x: p.x, y: p.y + 1.2, z: p.z }, [0xd0f4ff, 0xffffff], 2, 1.5);
  }
  const b = sea.takeBubble(p);
  if (b) {
    air = Math.min(AIR_MAX, air + BUBBLE_AIR);
    sfx.bubble();
    fx.sparkle({ x: b.x, y: b.y, z: b.z }, [0xd0f4ff, 0xffffff, 0x99e9f2], 16, 3);
  }
  if (air > AIR_MAX * 0.4) airWarned = false;
  if (air < AIR_MAX * 0.28 && !airWarned) { airWarned = true; ui.toast('🫧 Bijna geen lucht meer! Pak een luchtbel of zwem door een bellenbron!', 3200); sfx.nope(); }
  if (air <= 0) {
    airHurt -= dt;
    if (airHurt <= 0) {
      airHurt = 2.2;
      player.invuln = 0;
      game.hurtPlayer(1, p.x, p.z + 0.01, 2);
      ui.toast('😮‍💨 Geen lucht! Snel naar een luchtbel!', 2000);
    }
  } else airHurt = 1.0;
  // kistjes (sommige liggen op de bodem: duik naar beneden!)
  const st = state.sea;
  for (const c of sea.chests) {
    if (c.opened || Math.hypot(p.x - c.x, p.z - c.z) > (c.ship ? 1.7 : 1.3)) continue;
    if (p.y > 1.3) {
      if (seaToastCd <= 0) { ui.toast('🧰 Een schatkist! Duik naar de bodem om hem open te maken (⬇️).', 2600); seaToastCd = 3.5; }
      continue;
    }
    c.opened = true;
    if (!st.chests.includes(c.id)) st.chests.push(c.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + c.n);
    sfx.tada();
    fx.sparkle({ x: c.x, y: 1, z: c.z }, [0x7af7ff, 0xffffff, 0xffd23f], c.ship ? 60 : 30, 4);
    ui.toast(c.ship ? `🏴‍☠️ De schatkist van het schip! +${fmt(c.n)} kristallen 💎` : `🧰 Een schatkist! +${fmt(c.n)} kristallen 💎`, 3000);
    refresh();
    save();
  }
}

// ---------- De Vulkaan: springende stenen, stijgende lava, vuurballen en kistjes ----------
let volcanoLast = null, rainCd = 2, lavaToastCd = 0, floodWas = 'calm';
volcano.onImpact = (x, z, r) => {
  fx.ring({ x, z }, r, 0xff9f1c, 0.45);
  fx.sparkle({ x, y: 0.6, z }, [0xff9f1c, 0xffd23f, 0xe63946], 14, 2.2);
  if (game.zone === volcano) {
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < 12) sfx.slam();
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < r + 0.3) { game.hurtPlayer(1, x, z, 12); shake = Math.max(shake, 0.4); }
  }
};
function updateVolcano(dt, paused) {
  const p = player.pos;
  // hoe hoog sta je (op een steen of een eiland)?
  const gy = volcano.groundY(p);
  p.y += (gy - p.y) * Math.min(1, dt * 14);
  if (paused || transition || fainting) return;
  lavaToastCd -= dt;
  const vs = state.volcano;
  // de lavarivier: alleen over de springende stenen!
  if (volcano.inRiver(p)) {
    if (!volcano.onStone(p)) {
      const back = volcanoLast || { x: 0, z: 20 };
      const cz = (back.z > 14 ? 1 : -1);
      game.hurtPlayer(1, p.x, back.z - cz * 3, 4);
      player.pos.set(back.x, 0, back.z + cz * 0.4);
      player.kx = player.kz = 0;
      player.resolveCollisions(volcano);
      squad.regroup(player);
      fx.poof(player.pos, 0xff7b00, 1.2);
      if (lavaToastCd <= 0) { ui.toast('🔥 Au, heet! Loop alleen over de stenen. Wiebelt een steen? Wacht even!', 3200); lavaToastCd = 5; }
    }
  } else volcanoLast = { x: p.x, z: p.z };
  // het lavaveld: als de lava stijgt moet je op een eiland staan
  const fl = volcano.flooding;
  if (fl.phase !== floodWas) {
    if (fl.phase === 'warn' && volcano.inField(p)) { ui.toast('🌋 De lava stijgt! Snel naar een stenen eiland!', 2800); sfx.rumble(); shake = Math.max(shake, 0.4); }
    floodWas = fl.phase;
  }
  if (volcano.lavaHigh && volcano.inField(p) && !volcano.onIsland(p) && player.invuln <= 0) {
    game.hurtPlayer(1, p.x, p.z + 0.01, 3);
    fx.poof(p, 0xff7b00, 1);
    if (lavaToastCd <= 0) { ui.toast('🔥 Au, heet! Ga op een stenen eiland staan!', 2600); lavaToastCd = 4; }
  }
  // vuurballen uit de vulkaan (op het lavaveld en het vuurpad; in de krater gooit de draak ze zelf)
  rainCd -= dt;
  if (rainCd <= 0) {
    const pass = volcano.inPass(p), field = volcano.inField(p);
    if (pass || field) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 2.6;
      volcano.fireball(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
      rainCd = pass ? 1.5 : 3.0;
    } else rainCd = 0.5;
  }
  // kistjes: loop ertegenaan, dan gaan ze open
  for (const c of volcano.chests) {
    if (c.opened || Math.hypot(p.x - c.x, p.z - c.z) > 1.3) continue;
    c.opened = true;
    if (!vs.chests.includes(c.id)) vs.chests.push(c.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + c.n);
    sfx.tada();
    fx.sparkle({ x: c.x, y: 1, z: c.z }, [0x7af7ff, 0xffffff, 0xffd23f], 30, 4);
    ui.toast(`🧰 Een schatkist! +${fmt(c.n)} kristallen 💎`, 2500);
    refresh();
    save();
  }
}

// ---------- De IJswereld: glad ijs, wakken, sneeuwstorm, kou, ijspegels en kistjes ----------
ice.focus = player.pos; // de sneeuwvlokjes vallen rond de speler
ice.onImpact = (x, z, r) => {
  fx.ring({ x, z }, r, 0x74c0fc, 0.45);
  fx.sparkle({ x, y: 0.6, z }, [0xffffff, 0xd0ebff, 0x74c0fc], 14, 2.2);
  if (game.zone === ice) {
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < 12) sfx.slam();
    if (Math.hypot(player.pos.x - x, player.pos.z - z) < r + 0.3) { game.hurtPlayer(1, x, z, 12); shake = Math.max(shake, 0.4); }
  }
};
function updateIce(dt, paused) {
  const p = player.pos, st = ice.storm, k = st.k, env = ice.env, sf = ice.stormFog;
  // de sneeuwstorm: mist (je ziet bijna niks) en een grijze lucht
  stormColor.set(sf[0]);
  scene.fog.color.set(env.fog[0]).lerp(stormColor, k);
  scene.fog.near = env.fog[1] + (sf[1] - env.fog[1]) * k;
  scene.fog.far = env.fog[2] + (sf[2] - env.fog[2]) * k;
  sky.material.uniforms.top.value.set(env.sky[0]).lerp(stormColor, k * 0.9);
  sky.material.uniforms.bottom.value.set(env.sky[1]).lerp(stormColor, k);
  sun.intensity = env.sun[1] * (1 - 0.5 * k);
  ui.setFrost(frozen > 0);
  if (paused || transition || fainting) return;
  iceToastCd -= dt; slipToastCd -= dt;
  frozen = Math.max(0, frozen - dt);
  const sheltered = ice.inShelter(p), arena = ice.inArena(p);
  if (st.phase !== stormWasIce) {
    if (st.phase === 'warn') { ui.toast('❄️ Er komt een SNEEUWSTORM aan! Snel naar een iglo of de ijsgrot!', 3600); sfx.rumble(); }
    else if (st.phase === 'storm') ui.toast(sheltered || arena ? '🌨️ SNEEUWSTORM! Gelukkig zit je hier lekker beschut.' : '🌨️ SNEEUWSTORM! Je wordt koud... Schuil in een iglo!', 3200);
    else if (stormWasIce === 'storm') ui.toast('☀️ De sneeuwstorm is voorbij.', 2600);
    stormWasIce = st.phase;
  }
  // de wind duwt je terug (op het ijs glij je nog verder weg!)
  if (k > 0.3 && !sheltered && !arena && p.z < ice.exit.z - 8) { // (vlak bij de poort waait het niet: je waait niet per ongeluk de wereld uit)
    if (player.slip) { player.vx += st.wind.x * 4.2 * k * dt; player.vz += st.wind.z * 4.2 * k * dt; }
    else { p.x += st.wind.x * 2.6 * k * dt; p.z += st.wind.z * 2.6 * k * dt; player.resolveCollisions(ice); }
  }
  // warm blijven: in de storm word je koud (behalve in een iglo of de ijsgrot)
  const cold = st.phase === 'storm' && k > 0.5 && !sheltered && !arena;
  if (cold) warmth = Math.max(0, warmth - dt);
  else warmth = Math.min(WARM_MAX, warmth + dt * (sheltered ? 4 : 1.5));
  if (warmth <= 0) {
    coldHurt -= dt;
    if (coldHurt <= 0) {
      coldHurt = 2.5;
      player.invuln = 0;
      game.hurtPlayer(1, p.x, p.z + 0.01, 2);
      ui.toast('🥶 Brrr! Veel te koud! Snel naar een iglo!', 2200);
    }
  } else coldHurt = 0.8;
  // een wak in het ijs: plons!
  const h = ice.inHole(p);
  if (h) {
    const back = iceLast || ice.spawns.fromWoestijn;
    game.hurtPlayer(1, h.x, h.z, 2);
    player.setPosition(back.x, back.z, player.rot);
    player.kx = player.kz = 0;
    player.resolveCollisions(ice);
    squad.regroup(player);
    fx.poof(player.pos, 0x74c0fc, 1.2);
    fx.sparkle({ x: h.x, y: 0.5, z: h.z }, [0xffffff, 0x4dabf7], 18, 3);
    sfx.bubble();
    if (iceToastCd <= 0) { ui.toast('💦 Plons! Brrr, ijskoud water! Pas op voor de wakken: op het ijs glij je door.', 3200); iceToastCd = 5; }
  } else if (!ice.nearHole(p, 1.4)) iceLast = { x: p.x, z: p.z };
  if (player.slip && !ice.__slipSeen) { ice.__slipSeen = true; ui.toast('⛸️ Glad ijs! Je glijdt door. Laat op tijd los om te stoppen!', 3600); }
  // ijspegels vallen in de Gletsjer
  pegCd -= dt;
  if (pegCd <= 0) {
    if (ice.inGlacier(p)) {
      const a = Math.random() * Math.PI * 2, r = Math.random() * 2.4;
      ice.icicle(p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
      pegCd = 1.2;
    } else pegCd = 0.5;
  }
  // kistjes: loop ertegenaan, dan gaan ze open
  const st2 = state.ice;
  for (const c of ice.chests) {
    if (c.opened || Math.hypot(p.x - c.x, p.z - c.z) > 1.4) continue;
    c.opened = true;
    if (!st2.chests.includes(c.id)) st2.chests.push(c.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + c.n);
    sfx.tada();
    fx.sparkle({ x: c.x, y: 1, z: c.z }, [0x7af7ff, 0xffffff, 0xffd23f], c.cave ? 60 : 30, 4);
    ui.toast(c.cave ? `🧊 De schatkist van de ijsgrot! +${fmt(c.n)} kristallen 💎` : `🧰 Een schatkist! +${fmt(c.n)} kristallen 💎`, 3000);
    refresh();
    save();
  }
}

// ---------- Het Spookkasteel: sleutels, deuren, valluiken, ridders en kistjes ----------
castle.focus = player.pos; // muren tussen jou en de camera worden doorzichtig
function updateCastle(dt, paused) {
  if (paused || transition || fainting) return;
  const p = player.pos, c = state.castle;
  castleToastCd -= dt; knightToastCd -= dt; klonkToastCd -= dt; trapToastCd -= dt; doorToastCd -= dt;
  // sleutels oppakken
  for (const k of castle.keys) {
    if (k.taken || Math.hypot(p.x - k.x, p.z - k.z) > 1.3) continue;
    castle.setKeyTaken(k.id, true);
    if (!c.keys.includes(k.id)) c.keys.push(k.id);
    sfx.ding(); sfx.tada();
    fx.sparkle({ x: k.x, y: 1.2, z: k.z }, [k.color, 0xffffff], 30, 4);
    ui.toast(k.id === 'groen' ? '🗝️ De GROENE SLEUTEL! Die past vast op de groene poort.' : '🔑 De RODE SLEUTEL! Ergens is een rode deur...', 3400);
    refresh(); save();
  }
  // deuren met een sleutel: loop ertegenaan
  for (const d of castle.doors) {
    if (d.open || !d.key && !d.levers) continue;
    const near = Math.abs(p.x - d.x) < d.hw + 0.6 && Math.abs(p.z - d.z) < 1.7;
    if (!near) continue;
    if (d.key && c.keys.includes(d.key)) {
      if (!c.doors.includes(d.id)) c.doors.push(d.id);
      castle.setDoorOpen(d.id, true);
      sfx.rumble(); shake = Math.max(shake, 0.4);
      fx.sparkle({ x: d.x, y: 2, z: d.z }, [d.color, 0xffffff], 30, 4);
      ui.toast(`🔓 Klik! De ${d.name} gaat open!`, 3000);
      refresh(); save();
    } else if (doorToastCd <= 0 || lastDoorToast !== d.id) {
      doorToastCd = 4; lastDoorToast = d.id; sfx.nope();
      ui.toast(d.levers ? `🔒 De gouden deur zit op slot. Er staan 2 hendels op getekend... (${c.levers.length} van 2)` : `🔒 De ${d.name} zit op slot. Zoek de ${d.key === 'groen' ? 'groene' : 'rode'} sleutel!`, 3000);
    }
  }
  // valluiken: pinnen omhoog? au!
  const tr = castle.trapAt(p);
  if (tr) {
    const was = player.invuln;
    game.hurtPlayer(1, tr.x, tr.z + (p.z > tr.z ? -0.01 : 0.01), 9);
    if (was <= 0 && player.invuln > 0) { fx.sparkle({ x: p.x, y: 0.6, z: p.z }, [0xffffff, 0xff6b6b], 10, 2); if (trapToastCd <= 0) { ui.toast('📌 Au, pinnen! Wacht tot de tegel niet meer rood is.', 2800); trapToastCd = 10; } }
  }
  // ridders: botsen doet pijn
  const kn = castle.knightAt(p);
  if (kn) {
    const was = player.invuln;
    game.hurtPlayer(1, kn.pos.x, kn.pos.z, 15);
    if (was <= 0 && player.invuln > 0 && knightToastCd <= 0) { ui.toast('🛡️ Bonk! Een ridder! Geef hem een tik met je zwaard, dan staat hij even stil.', 3200); knightToastCd = 10; }
  }
  // de spookkoning: eerst een waarschuwing als je binnenkomt
  if (ghostKing && !ghostKing.dead && castle.inThroneRoom(p) && !castle.__kingSeen) { castle.__kingSeen = true; ui.toast('👻 Spookkoning Sjaak: "Boe! Wie durft er in MIJN troonzaal te komen?!"', 3600); sfx.rumble(); }
  // kistjes
  for (const ch of castle.chests) {
    if (ch.opened || Math.hypot(p.x - ch.x, p.z - ch.z) > (ch.big ? 1.8 : 1.4)) continue;
    ch.opened = true;
    if (!c.chests.includes(ch.id)) c.chests.push(ch.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + ch.n);
    sfx.tada();
    fx.sparkle({ x: ch.x, y: 1, z: ch.z }, [0x7af7ff, 0xffffff, 0xffd23f], ch.big ? 60 : 30, 4);
    ui.toast(ch.big ? `🤫 De geheime schatkist! +${fmt(ch.n)} kristallen 💎` : `🧰 Een schatkist! +${fmt(ch.n)} kristallen 💎`, 3000);
    refresh(); save();
  }
}


// ---------- De Junglewereld: lianen, rivier, geheime tempel en kistjes ----------
jungle.focus = player.pos;
function updateJungle(dt, paused) {
  if (paused || transition || fainting) return;
  const p = player.pos, j = state.jungle;
  jungleToastCd -= dt;

  // zwaaien aan een liaan
  if (jungle.swing) {
    jungle.swing.t += dt;
    const sp = jungle.swingPos();
    if (sp) {
      player.pos.x = sp.x; player.pos.z = sp.z; player.pos.y = sp.y;
      player.vx = player.vz = 0; player.kx = player.kz = 0;
      const dx = jungle.swing.ex - jungle.swing.sx, dz = jungle.swing.ez - jungle.swing.sz;
      if (Math.hypot(dx, dz) > 0.1) player.rot = Math.atan2(dx, dz);
      player.mesh.rotation.y = player.rot;
      if (sp.done) {
        jungle.swing = null;
        player.pos.y = 0;
        player.pos.x = sp.x; player.pos.z = sp.z;
        jungle.lastSafe = { x: sp.x, z: sp.z };
        sfx.bump();
        ui.toast('🌿 Gelukt! Je bent aan de overkant.', 2200);
      }
    }
    return; // tijdens het zwaaien geen rivier-check
  } else if (player.pos.y && player.pos.y !== 0) {
    player.pos.y = 0;
  }

  // veilige plek onthouden (niet in water/kloof)
  if (!jungle.inRiver(p) && !jungle.inGap(p)) jungle.lastSafe = { x: p.x, z: p.z };

  // in de rivier of kloof zonder liaan? terugzetten
  if (jungle.inRiver(p) || jungle.inGap(p)) {
    const back = jungle.lastSafe || jungle.spawns.fromWoestijn;
    player.setPosition(back.x, back.z, player.rot);
    sfx.whoosh();
    fx.sparkle({ x: p.x, y: 0.5, z: p.z }, [0x1c7ed6, 0xffffff], 16, 2);
    if (jungleToastCd <= 0) { ui.toast(jungle.inRiver(p) ? '💦 Nat! Gebruik de lianen (groene ringetjes) om over te steken!' : '🕳️ Een kloof! Zwaai aan de liaan naar de overkant!', 3200); jungleToastCd = 4; }
  }

  // reuzenaap: waarschuwing bij binnenkomst
  if (ape && !ape.dead && jungle.inArena(p) && !jungle.__apeSeen) {
    jungle.__apeSeen = true;
    ui.toast('🦍 Reuzenaap Rokko: "OOK OOK! Wie komt er in MIJN jungle?!"', 3600);
    sfx.rumble();
  }

  // kistjes
  for (const ch of jungle.chests) {
    if (ch.secret && !j.secret) continue;
    if (ch.opened || Math.hypot(p.x - ch.x, p.z - ch.z) > (ch.secret ? 1.8 : 1.4)) continue;
    ch.opened = true;
    if (!j.chests.includes(ch.id)) j.chests.push(ch.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + ch.n);
    sfx.tada();
    fx.sparkle({ x: ch.x, y: 1, z: ch.z }, [0x7af7ff, 0xffffff, 0xffd23f], ch.secret ? 60 : 30, 4);
    ui.toast(ch.secret ? `🗿 De geheime tempelschatkist! +${fmt(ch.n)} kristallen 💎` : `🧰 Een schatkist! +${fmt(ch.n)} kristallen 💎`, 3000);
    refresh(); save();
  }
}

// ---------- De Ruimtewereld: springen (weinig zwaartekracht!), vallen, meteorieten en kistjes ----------
space.focus = player.pos; // de sterren bewegen mee
const jumpBtn = document.getElementById('jump-btn');
jumpBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); spaceJump(); jumpBtn.classList.add('down'); });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) jumpBtn.addEventListener(ev, () => jumpBtn.classList.remove('down'));
jumpBtn.addEventListener('contextmenu', (e) => e.preventDefault());
// springen: alleen als je op een planeet staat
function spaceJump() {
  if (game.zone !== space || !started || ui.dialogOpen || ui.panelOpen || transition || fainting || spaceFall) return false;
  if (player.pos.y > 0.02 || !space.onPlatform(player.pos)) return false;
  spaceVy = JUMP_V;
  player.pos.y = 0.03;
  sfx.jump();
  fx.dust(player.pos);
  return true;
}
// een meteoriet slaat in
space.onImpact = (x, z, r) => {
  fx.poof({ x, z }, 0xff922b, 1.3);
  sfx.bump();
  shake = Math.max(shake, 0.25);
  if (game.zone === space && Math.hypot(player.pos.x - x, player.pos.z - z) < r && player.pos.y < 2.2) game.hurtPlayer(1, x, z, 9);
};
function updateSpace(dt, paused) {
  if (paused || transition || fainting) return;
  const p = player.pos, r = state.ruimte;
  spaceToastCd -= dt;
  const ground = space.onPlatform(p);
  // in de lucht (gesprongen, of van de rand gelopen)
  if (p.y > 0 || spaceVy !== 0 || !ground) {
    if (!ground && p.y <= 0 && spaceVy === 0) spaceFall = true; // van de rand gelopen: oei!
    spaceVy -= GRAVITY * dt;
    p.y += spaceVy * dt;
    if (p.y <= 0 && spaceVy < 0) {
      if (ground && !spaceFall) { p.y = 0; spaceVy = 0; sfx.bump(); fx.dust(p); }
      else spaceFall = true;
    }
    if (spaceFall && p.y < FALL_Y) {
      // in de ruimte gevallen: terug naar je laatste veilige plek, en dat kost een hartje
      const back = space.lastSafe || space.spawns.fromWoestijn;
      spaceFall = false; spaceVy = 0;
      player.setPosition(back.x, back.z, player.rot);
      player.pos.y = 0;
      squad.regroup(player);
      if (!player.invuln) {
        hearts = Math.max(0, hearts - 1);
        ui.hurtFlash(); sfx.hurt();
        player.invuln = 1.1;
        if (hearts <= 0) { faint(); return; }
      }
      fx.sparkle({ x: back.x, y: 1, z: back.z }, [0x74c0fc, 0xffffff, 0xda77f2], 24, 3);
      if (spaceToastCd <= 0) { ui.toast('🌌 Oei, je zweefde de ruimte in! Druk op 🚀 SPRING (of J) om naar de volgende planeet te springen.', 3600); spaceToastCd = 5; }
      return;
    }
  }
  // veilige plek onthouden: op de grond, en een stukje van de rand af
  if (ground && p.y <= 0.001 && !spaceFall) {
    const dx = p.x - ground.x, dz = p.z - ground.z, d = Math.hypot(dx, dz), safe = Math.max(0, ground.r - 1.3);
    space.lastSafe = d > safe ? { x: ground.x + dx / d * safe, z: ground.z + dz / d * safe } : { x: p.x, z: p.z };
  }
  // ruimteslijmpjes blijven op hun eigen planeet
  for (const e of enemies) {
    if (e.dead || e.kind !== 'ruimte' || !e.home) continue;
    const q = space.onPlatform(e.home);
    if (!q) continue;
    const dx = e.pos.x - q.x, dz = e.pos.z - q.z, d = Math.hypot(dx, dz), max = q.r - 0.8;
    if (d > max) { e.pos.x = q.x + dx / d * max; e.pos.z = q.z + dz / d * max; }
  }
  // meteorieten: op het Meteorietenveld heel vaak, op andere planeten soms (niet in de basis en niet bij de baas)
  meteorCd -= dt;
  if (meteorCd <= 0) {
    const field = space.inMeteorField(p), safe = ground && ground.id === 'basis', boss = space.inArena(p);
    if (field || (!safe && !boss)) {
      const a = Math.random() * Math.PI * 2, rr = Math.random() * (field ? 2.8 : 2);
      space.meteor(p.x + Math.cos(a) * rr, p.z + Math.sin(a) * rr);
      if (field && Math.random() < 0.5) space.meteor(p.x + (Math.random() - 0.5) * 9, p.z + (Math.random() - 0.5) * 9);
      meteorCd = field ? 0.85 : 3.2;
    } else meteorCd = 0.6;
  }
  // de ufo: waarschuwing bij binnenkomst
  if (ufo && !ufo.dead && space.inArena(p) && !ufoSeen) {
    ufoSeen = true;
    ui.toast('🛸 Ufo Udo: "Bliep bloep! Aardbewoners mogen hier NIET komen!"', 3600);
    sfx.rumble();
  }
  if (!ufo && alienBoss && !alienBoss.dead && alienBoss.state === 'wait' && space.inArena(p) && !ufoSeen) {
    ufoSeen = true;
    ui.toast('👽 Alien Astro: "Jij weer?! Deze keer win ik!"', 3200);
  }
  // kistjes
  for (const ch of space.chests) {
    if (ch.opened || Math.hypot(p.x - ch.x, p.z - ch.z) > 1.4 || p.y > 1) continue;
    ch.opened = true;
    if (!r.chests.includes(ch.id)) r.chests.push(ch.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + ch.n);
    sfx.tada();
    fx.sparkle({ x: ch.x, y: 1, z: ch.z }, [0x7af7ff, 0xffffff, 0xda77f2], 34, 4);
    ui.toast(`🧰 Een ruimteschatkist! +${fmt(ch.n)} kristallen 💎`, 3000);
    refresh(); save();
  }
}

// ---------- De Robotfabriek: lopende banden, persen, elektrische vloeren, robots en kistjes ----------
const factoryTip = (id, msg, ms = 3600) => { if (factoryTips[id]) return; factoryTips[id] = true; ui.toast(msg, ms); };
const inStroomhal = (p) => p.z < -38.2 && p.z > -64;
// een pers komt naar beneden: BONK!
factory.onStamp = (q) => {
  if (game.zone !== factory) return;
  const d = Math.hypot(player.pos.x - q.x, player.pos.z - q.z);
  if (d < 14) { sfx.stamp(); shake = Math.max(shake, d < 5 ? 0.3 : 0.12); fx.dust({ x: q.x, z: q.z }); }
  // robots en slijmpjes onder de pers: plat!
  for (const e of enemies) if (!e.dead && !e.boss && factory.pressAt(e.pos) === q) e.hurt(10, e.pos.x, q.z, game);
};
// de stroomvloer gaat zo aan: zoem (alleen als je in de Stroomhal bent)
factory.onFloorWarn = () => { if (game.zone === factory && inStroomhal(player.pos)) sfx.buzz(); };
factory.onFloorOn = () => { if (game.zone === factory && inStroomhal(player.pos)) sfx.spark(); };
factory.onPadOn = () => { if (game.zone === factory) sfx.spark(); };
function updateFactory(dt, paused) {
  if (paused || transition || fainting) return;
  const p = player.pos, f = state.fabriek;
  factoryToastCd -= dt;
  // lopende band: je wordt meegesleept
  const belt = factory.beltAt(p);
  if (belt && !driving) {
    p.x += belt.dx * belt.v * dt; p.z += belt.dz * belt.v * dt;
    player.resolveCollisions(factory);
    factoryTip('band', belt.dz ? '⚠️ Deze band trekt je terug onder de persen! Loop er hard tegenin.' : '➡️ Een lopende band! Hij sleept je mee. Pas op voor de schrootbakken aan de kant!');
  }
  // in een schrootbak gevallen: terug naar je laatste veilige plek (kost een hartje)
  if (factory.inPit(p)) {
    const back = factory.lastSafe || factory.spawns.fromWoestijn;
    player.setPosition(back.x, back.z, player.rot);
    squad.regroup(player);
    if (!player.invuln) {
      hearts = Math.max(0, hearts - 1);
      ui.hurtFlash(); sfx.hurt();
      player.invuln = 1.1;
      shake = Math.max(shake, 0.35);
      if (hearts <= 0) { faint(); return; }
    }
    if (factoryToastCd <= 0) { ui.toast('🗑️ Oei, in de schrootbak! Kijk naar de pijltjes op de band en loop er tegenin.', 3400); factoryToastCd = 5; }
    return;
  }
  // persen: sta je eronder als hij beneden is? BONK!
  const press = factory.pressAt(p);
  if (press) {
    factoryTip('pers', '🔨 Stampende persen! Rode schaduw = hij komt naar beneden. Wacht, en ren er dan snel onderdoor!');
    if (press.state === 'beneden' || (press.state === 'omlaag' && press.head.position.y < 1.6)) {
      const from = { x: p.x, z: press.z + (p.z >= press.z ? -1.5 : 1.5) };
      game.hurtPlayer(1, from.x, from.z, 15);
    }
  }
  // elektrische vloer
  const fl = factory.floorAt(p);
  if (fl || inStroomhal(p)) factoryTip('stroom', '⚡ De Stroomhal! Knippert de vloer GEEL? Dan komt er zo stroom op: snel naar een andere strook of een zwarte rubbermat!', 4200);
  if (fl && factory.floorOn(fl)) {
    if (!player.invuln) { sfx.spark(); fx.sparkle({ x: p.x, y: 0.5, z: p.z }, [0x99e9f2, 0xffffff, 0x4dabf7], 14, 3); }
    game.hurtPlayer(1, p.x + Math.sin(player.rot), p.z + Math.cos(player.rot), 9);
  }
  // stroomtegels van Big Boy Mats
  if (factory.padAt(p)) {
    if (!player.invuln) { sfx.spark(); fx.sparkle({ x: p.x, y: 0.5, z: p.z }, [0x99e9f2, 0xffffff, 0xffd43b], 14, 3); }
    game.hurtPlayer(1, p.x + Math.sin(player.rot), p.z + Math.cos(player.rot), 9);
  }
  // je laatste veilige plek (niet op een band, pers of stroomvloer)
  if (!belt && !press && !fl && !factory.inPit(p)) factory.lastSafe = { x: p.x, z: p.z };
  // robots: een tip de eerste keer dat er een achter je aan komt
  if (enemies.some((e) => e.chaseRobot && !e.dead && e.state === 'alert')) factoryTip('robot', '🤖 Een robot heeft je gezien (rood oog)! Hij komt je achterna. Vechten of wegrennen!', 3200);
  // Big Boy Mats: hallo!
  if (mats && !mats.dead && factory.inArena(p) && !matsSeen) {
    matsSeen = true;
    ui.toast('🧠 Big Boy Mats: "BLIEP BLOEP! Wie belt daar? Oh, JIJ! Hier, een telefoontje voor jou!"', 4000);
    sfx.ring();
  }
  // kistjes
  for (const ch of factory.chests) {
    if (ch.opened || Math.hypot(p.x - ch.x, p.z - ch.z) > 1.4) continue;
    ch.opened = true;
    if (!f.chests.includes(ch.id)) f.chests.push(ch.id);
    state.crystals = Math.min(MAX_CRYSTALS, state.crystals + ch.n);
    sfx.tada();
    fx.sparkle({ x: ch.x, y: 1, z: ch.z }, [0xffd43b, 0xffffff, 0xf08c00], 34, 4);
    ui.toast(`🧰 Een fabrieksschatkist! +${fmt(ch.n)} kristallen 💎`, 3000);
    refresh(); save();
  }
}

// ---------- Spel-lus ----------
const clock = new THREE.Clock();
let t = 0, saveTimer = 0, lastStep = 0, started = false;
const camTarget = new THREE.Vector3();
const lookGoal = new THREE.Vector3();
const lookAt = new THREE.Vector3();
let debugCam = null; // alleen voor testen: camera ergens anders neerzetten
const TALK_CAM_OFFSET = new THREE.Vector3(5, 4.5, 7);

const isFiniteVec = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);

function snapCamera() {
  camera.position.copy(player.pos).add(CAM_OFFSET);
  lookAt.copy(player.pos);
}

function frame() {
  const realDt = Math.min(clock.getDelta(), 0.05);
  t += realDt;
  let dt = realDt;
  if (hitStop > 0) { hitStop -= realDt; dt = 0; } // heel even stilzetten bij een klap: voelt sterker!
  const zone = game.zone;
  const paused = !started || ui.dialogOpen || ui.panelOpen;

  const move = paused || transition || fainting ? { x: 0, y: 0 } : controls.move;
  // Raketsnoep: even supersnel
  if (boost > 0 && !paused) {
    boost = Math.max(0, boost - realDt);
    if (boost === 0) ui.toast('Het Raketsnoep is op. Weer gewoon lopen!');
  }
  player.speed = boost > 0 ? 9.5 : 6;
  if (zone === sea) player.speed *= 0.8; // zwemmen gaat iets langzamer dan lopen
  if (zone === ice && frozen > 0) player.speed *= 0.5; // bevroren door de ijsadem: langzaam
  player.slip = zone === ice && !driving && ice.slipAt(player.pos) ? ICE_GRIP : 0; // glad ijs: je glijdt door
  if (zone === space && !driving) player.slip = player.pos.y > 0.05 ? AIR_GRIP : SPACE_GRIP; // weinig zwaartekracht: je zweeft een beetje
  const before = player.pos.clone();
  if (driving && carHere()) {
    const people = zone.npcs.map((n) => n.pos);
    const wasFlying = myCar.flying;
    myCar.fly(dt, paused || transition ? 0 : controls.lift, zone);
    if (myCar.update(dt, move, zone, people)) { sfx.bump(); shake = Math.max(shake, 0.2); }
    const landed = myCar.canFly && flyFx(dt, wasFlying);
    // De poort is een muurtje voor auto's: je stuitert zachtjes terug (en dan zegt het spel: stap eerst uit)
    for (const ex of zone.exits) {
      const dx = myCar.pos.x - ex.x, dz = myCar.pos.z - ex.z, d = Math.hypot(dx, dz) || 1e-3, min = ex.r + 1.3;
      if (d < min) {
        myCar.pos.x = ex.x + (dx / d) * min; myCar.pos.z = ex.z + (dz / d) * min;
        if (Math.abs(myCar.speed) > 1) { myCar.speed *= -0.25; sfx.bump(); }
        myCar.syncMesh();
      }
    }
    player.pos.set(myCar.pos.x - myCar.dir.x * 0.25, (SEAT_Y[myCar.id] ?? 0.2) + myCar.model.g.position.y, myCar.pos.z - myCar.dir.z * 0.25);
    player.rot = myCar.rot;
    player.mesh.rotation.y = myCar.rot;
    player.mesh.rotation.z = myCar.roll; // je draait mee met de kickflip (en blijft netjes zitten)
    player.walkAmount = Math.abs(myCar.speed) > 0.4 ? 1 : 0; // clones: niet dansen tijdens het rijden
    player.speed = Math.max(6, Math.abs(myCar.speed) + 1);   // clones rennen je achterna
    player.ch.legs.forEach((l) => { l.rotation.x = -1.45; }); // zitten
    player.ch.arms.forEach((a) => { a.rotation.x = -0.9; });  // handen aan het stuur
    if (landed) exitCar(); // netjes geland: nu stap je uit
  } else {
    if (driving) { driving = false; myCar.setDriving(false); stopFlying(); player.pos.y = 0; }
    if (player.mesh.rotation.z) player.mesh.rotation.z = 0;
    if (zone === jungle && jungle.swing) {
      // tijdens het zwaaien aan een liaan: niet zelf lopen (updateJungle zet je neer)
      player.update(dt, { x: 0, y: 0 }, zone);
    } else {
      player.update(dt, move, zone);
    }
  }
  // Veiligheid: raakt de speler ooit een kapotte plek kwijt (NaN), zet hem terug
  if (!Number.isFinite(player.pos.x) || !Number.isFinite(player.pos.z)) {
    if (!window.__nanSeen) { window.__nanSeen = true; console.warn('speler-plek was kapot, teruggezet'); }
    player.pos.x = Number.isFinite(before.x) ? before.x : 0; player.pos.z = Number.isFinite(before.z) ? before.z : 0;
    player.kx = player.kz = 0;
  }
  if (!Number.isFinite(player.pos.y)) player.pos.y = 0;
  if (!Number.isFinite(player.rot)) player.rot = 0;
  if (before.distanceToSquared(player.pos) > 1e-6) dirty = true;
  if (player.swingHit) {
    swordHits(player.pos, player.rot, state.sword, false); hitStones(player.pos, player.rot);
    if (zone === castle && castle.hitKnights(player.pos, player.rot, SWORD_REACH)) {
      sfx.hit(); sfx.bump(); shake = Math.max(shake, 0.2);
      if (klonkToastCd <= 0) { ui.toast('🛡️ KLONK! De ridder is duizelig. Snel erlangs!', 2400); klonkToastCd = 12; }
    }
  }

  zone.update(t, realDt);
  for (const n of zone.npcs) n.update(t, realDt, player.pos, zone);
  squad.update(t, dt, player, {
    zone, enemies,
    onHit: (e, c) => { if (e.hurt(state.sword, c.pos.x, c.pos.z, game)) onHit(e, true); },
  });
  if (!paused) {
    for (const e of enemies) e.update(t, dt, game);
    enemies = enemies.filter((e) => !e.removed);
  }
  pickups.update(t, dt, [player.pos, ...squad.list.map((c) => c.pos)], (type) => {
    if (type === 'kristal') { state.crystals++; sfx.coin(); }
    if (type === 'hart') { hearts = Math.min(state.maxHearts, hearts + 1); sfx.heal(); }
    if (type === 'batterij') {
      state.quest.state = 'batterij';
      delete state.quest.kingBeaten;
      sfx.fanfare();
      fx.confetti(player.pos);
      ui.toast('🔋 Je hebt de Superbatterij! Breng hem naar Professor Bolt!', 4000);
      save();
    }
    if (type === 'kaartstuk') {
      const id = zone === maze ? 'doolhof' : zone === volcano ? 'vulkaan' : zone === sea ? 'onderwater' : zone === ice ? 'ijs' : zone === castle ? 'spook' : zone === jungle ? 'jungle' : zone === space ? 'ruimte' : zone === factory ? 'fabriek' : 'woestijn';
      const had = state.mapPieces.length;
      if (!state.mapPieces.includes(id)) state.mapPieces.push(id);
      if (id === 'woestijn') { state.quest.state = 'kaart'; delete state.quest.bossBeaten; }
      else if (id === 'doolhof' && reached(state.quest, 'schat')) state.quest.state = 'kaart2';
      else if (id === 'vulkaan' && reached(state.quest, 'schat2')) state.quest.state = 'kaart3';
      else if (id === 'onderwater' && reached(state.quest, 'schat3')) state.quest.state = 'kaart4';
      else if (id === 'ijs' && reached(state.quest, 'schat4')) state.quest.state = 'kaart5';
      else if (id === 'spook' && reached(state.quest, 'schat5')) state.quest.state = 'kaart6';
      else if (id === 'jungle' && reached(state.quest, 'schat6')) state.quest.state = 'kaart7';
      else if (id === 'ruimte' && reached(state.quest, 'schat7')) state.quest.state = 'kaart8';
      else if (id === 'fabriek' && reached(state.quest, 'schat8')) state.quest.state = 'kaart9';
      sfx.fanfare();
      fx.confetti(player.pos, 100);
      ui.toast(`📜 Stukje ${{ woestijn: 1, doolhof: 2, vulkaan: 3, onderwater: 4, ijs: 5, spook: 6, jungle: 7, ruimte: 8, fabriek: 9 }[id]} van ${MAP_PIECES_TOTAL} van de schatkaart!`, 4000);
      // elk stukje maakt de clonemachine sterker
      if (state.mapPieces.length > had && reached(state.quest, 'held')) {
        setTimeout(() => { ui.toast('🧬 Je kunt nu 1 clone meer maken!', 3500); sfx.powerUp(); }, 2600);
      }
      save();
      setTimeout(() => { if (!ui.panelOpen && !ui.dialogOpen) openTreasure(); }, 1400);
    }
    refresh();
    dirty = true;
  });

  // Stofwolkje bij elke voetstap
  const step = Math.floor(player.phase / Math.PI);
  if (step !== lastStep && player.walkAmount > 0.6 && zone !== cave && !driving) fx.dust(player.pos);
  lastStep = step;

  // Tandwielen draaien en oppakken
  if (zone === world) {
    for (const g of gears) {
      if (!g.mesh.visible) continue;
      g.mesh.rotation.y = t * 2;
      g.mesh.position.y = 1 + Math.sin(t * 3 + g.x) * 0.2;
      g.ring.scale.setScalar(1 + Math.sin(t * 4) * 0.15);
      if (Math.hypot(player.pos.x - g.x, player.pos.z - g.z) < 1.2) {
        state.quest.gears.push(g.id);
        fx.sparkle(g.mesh.position, [0xffd23f, 0xffc300, 0xffffff]);
        sfx.ding();
        const n = state.quest.gears.length;
        ui.toast(n >= GEARS_NEEDED ? '⚙️ Alle 3 gevonden! Terug naar de uitvinder!' : `⚙️ Tandwiel gevonden! (${n}/3)`);
        refresh();
        save();
      }
    }
  }
  if (zone === forest && started) updatePlates(realDt);
  if (zone === maze && started) updateMaze(realDt, paused);
  if (zone === volcano && started) updateVolcano(realDt, paused);
  if (zone === sea && started) updateSea(realDt, paused);
  if (zone === ice && started) updateIce(realDt, paused);
  if (zone === castle && started) updateCastle(realDt, paused);
  if (zone === jungle && started) updateJungle(realDt, paused);
  if (zone === space && started) updateSpace(realDt, paused);
  if (zone === factory && started) updateFactory(realDt, paused);

  // Uitgangen naar andere zones
  exitCooldown -= realDt;
  driveToastCd -= realDt;
  if (started && !transition && !fainting && exitCooldown <= 0) {
    for (const ex of zone.exits) {
      if (ex.active && !ex.active()) continue; // deze poort is er (nog) niet
      const who = driving ? myCar.pos : player.pos;
      if (Math.hypot(who.x - ex.x, who.z - ex.z) > ex.r + (driving ? 1.5 : 0)) continue;
      if (driving) { if (driveToastCd <= 0) { ui.toast('🚗 Met de auto kun je niet door de poort. Stap eerst uit!', 2500); driveToastCd = 3; } break; }
      if (ex.open()) goTo(ex.to, ex.spawn());
      else { ui.toast(ex.closedMsg, 2500); exitCooldown = 3; }
      break;
    }
  }

  fx.update(realDt);
  if (zone === city) city.showroom.update(t, realDt, player.pos, driving);
  if (zone === city && started && !paused && !transition) {
    cityJobs.update(t, realDt, jobCtx());
    const hud = cityJobs.hud();
    if (hud) ui.setQuest(hud);
    else if (lastHud) refresh();
    lastHud = hud;
  }
  robot.update(t, realDt, player);
  if (boost > 0 && player.walkAmount > 0.5 && Math.random() < 0.3) fx.sparkle({ x: player.pos.x, y: 0.5, z: player.pos.z }, [0xff8c42, 0xffd23f], 2, 1.5);

  // Baas: levensbalk en spannende muziek in de koningszaal
  if (zone === cave) {
    const fight = king && !king.dead && cave.inThroneRoom(player.pos);
    ui.setBoss('👑 Koning Slijm', fight ? king.hp / king.maxHp : null);
    playMusic(fight ? 'baas' : 'grot');
  } else if (zone === pyramid) {
    const fight = sjors && !sjors.dead && pyramid.inThroneRoom(player.pos);
    ui.setBoss('🦂 Schorpioen Sjors', fight ? sjors.hp / sjors.maxHp : null);
    playMusic(fight ? 'baas' : 'piramide');
  } else if (zone === maze) {
    const fight = bram && !bram.dead && maze.inBossRoom(player.pos);
    ui.setBoss('🍃 Bladkoning Bram', fight ? bram.hp / bram.maxHp : null);
    playMusic(fight ? 'baas' : 'bos');
  } else if (zone === volcano) {
    const fight = dragon && !dragon.dead && volcano.inCrater(player.pos);
    ui.setBoss('🐉 Vuurdraak Vonk', fight ? dragon.hp / dragon.maxHp : null);
    playMusic(fight ? 'baas' : 'vulkaan');
  } else if (zone === sea) {
    const fight = squid && !squid.dead && sea.inTrench(player.pos);
    ui.setBoss('🦑 Reuzeninktvis Inka', fight ? squid.hp / squid.maxHp : null);
    playMusic(fight ? 'baas' : 'onderwater');
  } else if (zone === ice) {
    const fight = iceDragon && !iceDragon.dead && ice.inArena(player.pos);
    ui.setBoss('🐲 IJsdraak IJzel', fight ? iceDragon.hp / iceDragon.maxHp : null);
    playMusic(fight ? 'baas' : 'ijs');
  } else if (zone === castle) {
    const fight = ghostKing && !ghostKing.dead && castle.inArena(player.pos);
    ui.setBoss('👻 Spookkoning Sjaak', fight ? ghostKing.hp / ghostKing.maxHp : null);
    playMusic(fight ? 'baas' : 'spook');
  } else if (zone === jungle) {
    const fight = ape && !ape.dead && jungle.inArena(player.pos);
    ui.setBoss('🦍 Reuzenaap Rokko', fight ? ape.hp / ape.maxHp : null);
    playMusic(fight ? 'baas' : 'jungle');
  } else if (zone === space) {
    const inA = space.inArena(player.pos);
    const u = ufo && !ufo.dead && ufo.state !== 'wait' ? ufo : null;
    const al = alienBoss && !alienBoss.dead && alienBoss.state !== 'wait' ? alienBoss : null;
    if (u) ui.setBoss('🛸 Ufo Udo', u.hp / u.maxHp);
    else if (al) ui.setBoss('👽 Alien Astro', al.hp / al.maxHp);
    else ui.setBoss('', null);
    playMusic(inA && ((ufo && !ufo.dead) || (alienBoss && !alienBoss.dead)) ? 'baas' : 'ruimte');
  } else if (zone === factory) {
    const fight = mats && !mats.dead && mats.state !== 'wait' && factory.inArena(player.pos);
    ui.setBoss('🧠 Big Boy Mats', fight ? mats.hp / mats.maxHp : null);
    playMusic(fight ? 'robotbaas' : 'fabriek');
  } else ui.setBoss('', null);
  ui.setAir(zone === sea ? air / AIR_MAX : null);
  ui.setWarm(zone === ice ? warmth / WARM_MAX : null);
  if (zone !== ice && frozen) { frozen = 0; ui.setFrost(false); }
  if (zone === desert && castleAppearPending && !transition) castleAppear();
  if (zone === desert && factoryAppearPending && !transition) factoryAppear();
  if (zone === desert && spaceAppearPending && !transition) spaceAppear();
  if (zone === desert && jungleAppearPending && !transition) jungleAppear();
  if (zone === desert && iceAppearPending && !transition) iceAppear();
  if (zone === desert && seaAppearPending && !transition) seaAppear();
  if (zone === desert && volcanoAppearPending && !transition) volcanoAppear();
  if (zone === desert && mazeAppearPending && !transition) mazeAppear();
  if (zone === world && desertAppearPending && !transition) desertAppear();
  if (zone === desert) updateStorm(realDt, paused);

  // Knoppen en hartjes
  const near = !paused && !driving && !(state.sword && enemyNear()) && nearestTalkable();
  const carNear = !paused && nearMyCar() && (!near || myCar.distanceTo(player.pos) < near.distanceTo(player.pos));
  if (ui.dialogOpen) ui.setActionBtn('Verder', true, false);
  else if (driving) ui.setActionBtn(myCar.flying ? 'Landen' : 'Uitstappen', true, false);
  else if (carNear) ui.setActionBtn('Instappen', true, true);
  else if (near) ui.setActionBtn(near.sign ? 'Lees' : 'Praat', true, true);
  else if (state.sword) ui.setActionBtn('⚔️', true, false);
  else ui.setActionBtn('Praat', false, false);
  const max = maxClones(state);
  ui.setCloneBtn(started && !paused && reached(state.quest, 'aan') && nearMachine(), state.clones >= max ? 'Vol!' : 'Clone!');
  ui.setStats(reached(state.quest, 'zwaard') || state.crystals > 0, hearts, state.maxHearts, state.crystals,
    reached(state.quest, 'aan') ? { n: state.clones, max } : null);

  // Camera volgt de speler soepel
  // (tijdens een gesprek schuift de camera opzij, zodat je de ander goed ziet)
  if (!started) {
    // Startscherm: de camera draait langzaam rond
    const a = t * 0.12;
    camTarget.set(player.pos.x + Math.sin(a) * 16, 8, player.pos.z + Math.cos(a) * 16);
    lookGoal.copy(player.pos);
  } else if (ui.dialogOpen && talkPartner) {
    // (talkPartner.pos kan een gewoon { x, z } zijn zonder y: dan nemen we y = 0, anders wordt alles NaN en zwart)
    const tp = talkPartner.pos || player.pos;
    lookGoal.set((player.pos.x + (tp.x || 0)) / 2, (player.pos.y + (tp.y || 0)) / 2, (player.pos.z + (tp.z || 0)) / 2);
    camTarget.copy(lookGoal).add(TALK_CAM_OFFSET);
  } else {
    lookGoal.copy(player.pos);
    camTarget.copy(player.pos).add(CAM_OFFSET);
    if (driving) camTarget.addScaledVector(CAM_OFFSET, 0.2 + myCar.alt * 0.035); // vliegen: iets verder weg, zodat je de stad ziet
  }
  // Boost: de camera "zoomt" heel even uit (snelheidsgevoel)
  const fov = BASE_FOV + (driving && myCar.boostT > 0 ? 9 : 0);
  if (Math.abs(camera.fov - fov) > 0.05) { camera.fov += (fov - camera.fov) * Math.min(1, realDt * 6); camera.updateProjectionMatrix(); }
  // Vangnet: een kapotte (NaN) camerawaarde maakt het scherm voor altijd zwart. Dan zetten we de camera gewoon terug bij de speler.
  if (!isFiniteVec(camTarget) || !isFiniteVec(lookGoal)) {
    lookGoal.copy(player.pos); camTarget.copy(player.pos).add(CAM_OFFSET);
    if (!isFiniteVec(lookGoal)) { lookGoal.set(0, 0, 0); camTarget.copy(CAM_OFFSET); }
  }
  if (!isFiniteVec(camera.position) || !isFiniteVec(lookAt)) {
    if (!window.__camFixed) { window.__camFixed = true; console.warn('camera was kapot, teruggezet'); }
    lookAt.copy(lookGoal); camera.position.copy(camTarget); camera.up.set(0, 1, 0);
  }
  camera.position.lerp(camTarget, Math.min(1, realDt * (started ? 4 : 1.5)));
  lookAt.lerp(lookGoal, Math.min(1, realDt * 6));
  camera.lookAt(lookAt.x, lookAt.y + 1, lookAt.z);
  if (shake > 0) {
    camera.position.x += (Math.random() - 0.5) * shake * 0.6;
    camera.position.y += (Math.random() - 0.5) * shake * 0.6;
    shake = Math.max(0, shake - realDt * 2.5);
  }
  if (debugCam) { camera.position.set(...debugCam.pos); camera.lookAt(...debugCam.look); }
  sky.position.copy(camera.position);

  // Zon (en schaduw) en lantaarn volgen de speler
  sun.position.set(player.pos.x + 12, 25, player.pos.z + 8);
  sun.target.position.copy(player.pos);
  lantern.position.set(player.pos.x, 5, player.pos.z + 3);

  // Bomen tussen de camera en de speler worden doorzichtig
  for (const f of zone.fadeables || []) {
    const block = f.z > player.pos.z + 0.5 && f.z < camera.position.z && Math.abs(f.x - player.pos.x) < 2.4 + f.r;
    f.k += ((block ? 0.25 : 1) - f.k) * Math.min(1, realDt * 8);
    for (const m of f.mats) m.opacity = f.k;
  }

  // Elke paar seconden automatisch opslaan
  saveTimer += realDt;
  if (dirty && saveTimer > 1.5 && !transition) { saveTimer = 0; save(); }

  net.update(realDt, game.zone.id); // samen spelen: de anderen bewegen (en jij stuurt waar je bent)
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- Starten ----------
setSoundOn(state.sound);
setMusicOn(state.music);
ui.setToggles(state.sound, state.music);
world.gate.setOpen(reached(state.quest, 'zwaard'), true);
forest.setDoorOpen(reached(state.quest, 'grot'), true);
squad.restore(state.clones, player);
squad.setHidden(state.clonesHidden, player);
setZone(state.zone, state.player);
camera.position.set(player.pos.x + 16, 8, player.pos.z);
requestAnimationFrame(frame);
ui.showStart(hadSave, () => {
  started = true;
  ui.zoneTitle(game.zone.name);
});

// Opslaan als de app wordt weggezet
window.addEventListener('pagehide', save);
document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

// Handig om te testen (in de console): window.clones
window.clones = {
  net, openCoop,
  state, player, npc: bolt, bolt, koopman, oma, hond, talk: action, save, scene, camera, gears, renderer, squad, makeClone, world,
  forest, cave, city, desert, pyramid, maze, volcano, get dragon() { return dragon; }, sea, get squid() { return squid; }, ice, get iceDragon() { return iceDragon; }, castle, get ghostKing() { return ghostKing; }, jungle, get ape() { return ape; }, space, get ufo() { return ufo; }, get alienBoss() { return alienBoss; }, factory, get mats() { return mats; }, ChaseRobot, spaceJump, get spaceFall() { return spaceFall; }, makeLasers, pullCastleLever, openCastleSecret, openJungleSecret, startJungleSwing, get warmth() { return warmth; }, set warmth(v) { warmth = v; }, get frozen() { return frozen; }, get air() { return air; }, set air(v) { air = v; }, zones, get bram() { return bram; }, pullLever, game, get sjors() { return sjors; }, openTreasure, openCode, useCode, toggleClones, openVoortgang,
  // alleen voor testen: laat de woestijnpoort meteen verschijnen (alsof De Stad uitgespeeld is)
  unlockDesert: () => { state._desertForced = true; refresh(); }, cityJobs, openJobs, finishJob, refresh, goTo, setZone, openShop, openMap, openBackpack, openCityShop, cityActions, robot, pickups,
  get boost() { return boost; }, collideTest: collide, kickflip, boostCar, myCar, get driving() { return driving; }, enterCar, exitCar, openCarShop, controls,
  get enemies() { return enemies; }, get hearts() { return hearts; }, set hearts(v) { hearts = v; },
  get started() { return started; }, start: () => { if (!started) document.getElementById('start').dispatchEvent(new PointerEvent('pointerup')); },
  setDebugCam: (pos, look) => { debugCam = pos ? { pos, look } : null; },
};
