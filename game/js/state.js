'use strict';
/* STRINGBOUND state: the one mutable game object, map loading, seeded RNG,
   campaign persistence, and the staged screenshot states (#shot1..#shot4).
   Single job: state. Rules live in rules.js, drawing in render.js/hud.js. */
window.SB = window.SB || {};

SB.G = {
  screen: 'menu',          // menu | battle | win | lose
  mapIdx: 0, turn: 1,
  units: [],               // wardens + enemies, each with live hp/x/y
  phase: 'player',         // player | puppetMove | puppetTarget | enemy | done
  selectedId: null,        // selected warden id
  puppet: null,            // { id, dest:{x,y}, targetId }
  puppetDone: false,       // one puppet per turn
  puppetedId: null,        // enemy who already acted for us this turn
  doubleTether: false,     // Sella's ability armed
  braced: false,           // Odric's brace active this enemy phase
  shoveArmed: false, restringArmed: false,
  lastMove: null,          // for undo
  intents: {},             // enemyId -> { targetId, dmg } telegraphed
  log: [], floaters: [],   // rail log lines, floating combat text
  cursor: { x: 4, y: 3 }, hover: null,
  rngState: 1, anim: null, busy: false,
  unlocked: 0, completed: []
};

/* Deterministic seeded RNG (mulberry32) — same map, same dice. */
SB.rng = function () {
  var t = SB.G.rngState = (SB.G.rngState + 0x6D2B79F5) >>> 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

SB.log = function (msg) {
  SB.G.log.push(msg);
  if (SB.G.log.length > 30) SB.G.log.shift();
};
SB.floater = function (x, y, text, color) {
  SB.G.floaters.push({ x: x, y: y, text: text, color: color || '#fff', t: 0 });
};

SB.unit = function (id) {
  for (var i = 0; i < SB.G.units.length; i++) if (SB.G.units[i].id === id) return SB.G.units[i];
  return null;
};
SB.wardens = function () { return SB.G.units.filter(function (u) { return u.side === 'warden'; }); };
SB.enemies = function () { return SB.G.units.filter(function (u) { return u.side === 'enemy'; }); };
SB.alive = function (u) { return u && u.hp > 0; };
SB.map = function () { return SB.MAPS[SB.G.mapIdx]; };
SB.tileAt = function (x, y) {
  if (x < 0 || y < 0 || x >= SB.COLS || y >= SB.ROWS) return '#';
  return SB.map().terrain[y].charAt(x);
};
SB.unitAt = function (x, y) {
  for (var i = 0; i < SB.G.units.length; i++) {
    var u = SB.G.units[i];
    if (u.hp > 0 && u.x === x && u.y === y) return u;
  }
  return null;
};
SB.dist = function (a, b) { return Math.abs(a.x - b.x) + Math.abs(a.y - b.y); };

/* Campaign progress in localStorage (guarded: file:// may refuse). */
SB.saveProgress = function () {
  try {
    localStorage.setItem('stringbound', JSON.stringify(
      { unlocked: SB.G.unlocked, completed: SB.G.completed }));
  } catch (e) { /* private mode: play on without saving */ }
};
SB.loadProgress = function () {
  try {
    var raw = localStorage.getItem('stringbound');
    if (!raw) return;
    var p = JSON.parse(raw);
    SB.G.unlocked = Math.min(p.unlocked || 0, SB.MAPS.length - 1);
    SB.G.completed = p.completed || [];
  } catch (e) { /* fresh campaign */ }
};

/* Build a fresh battle from map data. */
SB.loadMap = function (idx) {
  var m = SB.MAPS[idx], G = SB.G, i, d;
  G.mapIdx = idx; G.turn = 1; G.screen = 'battle'; G.phase = 'player';
  G.units = []; G.puppet = null; G.puppetDone = false; G.puppetedId = null;
  G.doubleTether = false; G.braced = false; G.shoveArmed = false; G.restringArmed = false;
  G.lastMove = null; G.log = []; G.floaters = []; G.busy = false; G.anim = null;
  G.rngState = m.seed * 2654435761 >>> 0;
  for (i = 0; i < SB.WARDENS.length; i++) {
    d = SB.WARDENS[i];
    G.units.push({ id: 'w' + i, side: 'warden', kind: d.kind, name: d.name,
      hp: d.hp, maxHp: d.hp, move: d.move, tether: d.tether, dmg: 0, range: 0, armor: 0,
      color: d.color, dark: d.dark, ability: d.ability, abilityDesc: d.abilityDesc,
      x: m.wardens[i][0], y: m.wardens[i][1], moved: false, abilityUsed: false });
  }
  for (i = 0; i < m.enemies.length; i++) {
    var e = m.enemies[i]; d = SB.ENEMIES[e[0]];
    G.units.push({ id: 'e' + i, side: 'enemy', kind: e[0],
      name: e[3] || d.label, label: d.label, captain: !!e[4],
      hp: d.hp + (e[4] ? 6 : 0), maxHp: d.hp + (e[4] ? 6 : 0),
      move: d.move, dmg: d.dmg, range: d.range, armor: d.armor || 0,
      pierce: !!d.pierce, resistant: !!d.resistant,
      color: d.color, dark: d.dark, x: e[1], y: e[2] });
  }
  G.selectedId = 'w0';
  G.cursor = { x: G.units[0].x, y: G.units[0].y };
  SB.log(m.name + ' — ' + m.objective);
  SB.computeIntents();
};

/* ---- Staged screenshot states: #shot1..#shot4 ---------------------------
   Each builds a real mid-battle position through the normal rules, so the
   cover frame shows genuine forecast/intent numbers, not mock text. */
function place(id, x, y, hp) {
  var u = SB.unit(id); u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  return u;
}

SB.setupShot = function (n) {
  var G = SB.G;
  if (n === 1) {
    /* COVER: Act II. Brute puppeted onto the spotlight, forecast = KILL on
       the Shieldbearer; Sella named as the warden who falls next phase. */
    SB.loadMap(1); G.turn = 3;
    place('w0', 3, 5);            // Mira   (tether 3 -> Brute)
    place('w1', 2, 6);            // Bram
    place('w2', 1, 3, 9);         // Sella, fragile, marked by two intents
    place('w3', 5, 5);            // Odric
    place('e0', 1, 2);            // Skitter  -> intent on Sella
    place('e1', 3, 3);            // Brute = THE PUPPET
    place('e2', 4, 2, 9);         // Shieldbearer, 9 hp: forecast kill
    place('e3', 2, 1);            // Hexer    -> intent on Sella
    place('e4', 6, 4);            // Captain Vane (Lancer)
    G.selectedId = 'w0';
    G.puppet = { id: 'e1', dest: { x: 3, y: 2 }, targetId: 'e2' }; // dest = spotlight
    G.phase = 'puppetTarget'; G.cursor = { x: 3, y: 2 };
    SB.computeIntents();
    SB.log('Turn 3 — the Brute\u2019s strings are yours. Pull them.');
  } else if (n === 2) {
    /* Act I: Mira on the balcony, move overlay + tether ring, tutorial. */
    SB.loadMap(0); G.turn = 1;
    place('w0', 4, 4); place('w1', 2, 6); place('w2', 1, 4); place('w3', 3, 6);
    place('e0', 6, 2); place('e1', 7, 1); place('e2', 7, 4);
    G.selectedId = 'w0'; G.phase = 'player'; G.cursor = { x: 4, y: 4 };
    SB.computeIntents();
  } else if (n === 3) {
    /* Act IV: Lancer puppeted beside trapdoors, target chosen, forecast up. */
    SB.loadMap(3); G.turn = 4;
    place('w0', 2, 4); place('w1', 3, 6); place('w2', 1, 3); place('w3', 6, 6);
    place('e0', 4, 2, 15);        // Brute = target
    place('e1', 3, 3);            // Lancer = THE PUPPET (pierce)
    place('e2', 6, 3); place('e3', 7, 1); place('e4', 5, 4); place('e5', 6, 5);
    G.selectedId = 'w2'; G.doubleTether = true; SB.unit('w2').abilityUsed = true;
    G.puppet = { id: 'e1', dest: { x: 4, y: 3 }, targetId: 'e0' }; // dest = spotlight
    G.phase = 'puppetTarget'; G.cursor = { x: 4, y: 3 };
    SB.computeIntents();
    SB.log('Sella double-tethers the Lancer — pierce ignores armor.');
  } else {
    /* Finale: The Hollow King held by exactly TWO tethers, court around. */
    SB.loadMap(5); G.turn = 5;
    place('w0', 3, 4);            // Mira   tether 3 -> King
    place('w1', 3, 6);            // Bram
    place('w2', 1, 2, 13);        // Sella on balcony, 2nd string on the King
    place('w3', 5, 5);            // Odric, braced
    place('e0', 3, 2); place('e1', 5, 2); place('e2', 1, 1); place('e3', 7, 1);
    place('e4', 1, 4); place('e5', 6, 3);
    place('e6', 4, 2, 31);        // The Hollow King, wounded, on the spotlight
    G.selectedId = 'w0'; G.braced = true; SB.unit('w3').abilityUsed = true;
    G.puppet = { id: 'e6', dest: { x: 4, y: 2 }, targetId: 'e1' };
    G.phase = 'puppetTarget'; G.cursor = { x: 4, y: 2 };
    SB.computeIntents();
    SB.log('Two strings on the King. Make him cut his own court.');
  }
};
