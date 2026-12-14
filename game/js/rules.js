'use strict';
/* STRINGBOUND rules: movement, tethers, puppet resolution, abilities,
   enemy phase. Single job: what the game allows and what it costs. */
window.SB = window.SB || {};

function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
SB.sleep = sleep;

/* BFS reachable tiles. Curtains and props block; bodies block; trapdoors
   are enterable (and hurt). Includes the start tile at cost 0. */
SB.moveTiles = function (unit, pts) {
  var seen = {}, out = [], queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  seen[unit.x + ',' + unit.y] = 0;
  while (queue.length) {
    var cur = queue.shift();
    out.push(cur);
    if (cur.cost >= pts) continue;
    var dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    for (var i = 0; i < 4; i++) {
      var nx = cur.x + dirs[i][0], ny = cur.y + dirs[i][1], k = nx + ',' + ny;
      if (nx < 0 || ny < 0 || nx >= SB.COLS || ny >= SB.ROWS) continue;
      if (seen[k] != null && seen[k] <= cur.cost + 1) continue;
      var t = SB.tileAt(nx, ny);
      if (t === 'C' || t === '#') continue;
      var occ = SB.unitAt(nx, ny);
      if (occ && occ.id !== unit.id) continue;
      seen[k] = cur.cost + 1;
      queue.push({ x: nx, y: ny, cost: cur.cost + 1 });
    }
  }
  return out;
};
SB.tileIn = function (tiles, x, y) {
  for (var i = 0; i < tiles.length; i++) if (tiles[i].x === x && tiles[i].y === y) return tiles[i];
  return null;
};

/* A curtain anywhere on the thread between warden and enemy cuts it. */
SB.tetherBlocked = function (a, b) {
  var steps = Math.max(4, SB.dist(a, b) * 4);
  for (var i = 1; i < steps; i++) {
    var t = i / steps;
    var x = Math.round(a.x + (b.x - a.x) * t);
    var y = Math.round(a.y + (b.y - a.y) * t);
    if ((x !== a.x || y !== a.y) && (x !== b.x || y !== b.y) && SB.tileAt(x, y) === 'C') return true;
  }
  return false;
};
SB.tetherRange = function (w) { return w.tether + (SB.tileAt(w.x, w.y) === 'H' ? 1 : 0); };
SB.tetherSources = function (enemy) {
  return SB.wardens().filter(function (w) {
    return SB.alive(w) && SB.dist(w, enemy) <= SB.tetherRange(w) && !SB.tetherBlocked(w, enemy);
  });
};
SB.tethersNeeded = function (enemy) { return enemy.resistant ? 2 : 1; };
SB.canPuppet = function (enemy) {
  return SB.alive(enemy) && !SB.G.puppetDone &&
    SB.tetherSources(enemy).length >= SB.tethersNeeded(enemy);
};
SB.adjacentCurtain = function (u) {
  return [[1,0],[-1,0],[0,1],[0,-1]].some(function (d) {
    return SB.tileAt(u.x + d[0], u.y + d[1]) === 'C';
  });
};

/* The live forecast: exactly what pulling the strings will do. */
SB.forecast = function (puppet, dest, target) {
  var spot = SB.tileAt(dest.x, dest.y) === 'S' ? 4 : 0;
  var armor = puppet.pierce ? 0 : (target.armor || 0);
  var dmg = Math.max(1, puppet.dmg + spot - armor);
  var hit = 90;
  var notes = [];
  if (spot) notes.push('spotlight +4');
  if (armor) notes.push('armor -' + armor);
  if (puppet.pierce && target.armor) notes.push('pierce ignores armor');
  if (SB.adjacentCurtain(target)) { hit -= 25; notes.push('curtain cover: -25% hit'); }
  if (target.kind === 'skitter') { hit -= 10; notes.push('skitter is slippery: -10% hit'); }
  return {
    dmg: dmg, hit: hit, kill: dmg >= target.hp, notes: notes,
    trapDmg: SB.tileAt(dest.x, dest.y) === 'T' ? 5 : 0,
    inRange: Math.abs(dest.x - target.x) + Math.abs(dest.y - target.y) <= puppet.range
  };
};

SB.damageUnit = function (u, amt, why) {
  u.hp -= amt;
  SB.floater(u.x, u.y, '-' + amt + (why ? ' ' + why : ''), u.side === 'warden' ? '#ff8a80' : '#ffe082');
  SB.log(u.name + ' takes ' + amt + (why ? ' (' + why + ')' : '') + ' — ' + Math.max(0, u.hp) + ' hp left.');
  if (u.hp <= 0) {
    SB.floater(u.x, u.y, u.name + ' DOWN', '#ffd54f');
    SB.log(u.name + ' falls. The strings go slack.');
    SB.sound('down');
  }
};

SB.checkEnd = function () {
  var G = SB.G;
  if (G.screen !== 'battle') return true;
  if (SB.enemies().every(function (e) { return !SB.alive(e); })) {
    G.screen = 'win'; G.phase = 'done';
    if (G.completed.indexOf(G.mapIdx) < 0) G.completed.push(G.mapIdx);
    G.unlocked = Math.max(G.unlocked, Math.min(G.mapIdx + 1, SB.MAPS.length - 1));
    SB.saveProgress(); SB.sound('win');
    return true;
  }
  if (SB.wardens().every(function (w) { return !SB.alive(w); })) {
    G.screen = 'lose'; G.phase = 'done'; SB.sound('lose');
    return true;
  }
  return false;
};

/* ---- player actions ---------------------------------------------------- */
SB.moveWarden = function (w, x, y) {
  var G = SB.G;
  G.lastMove = { id: w.id, fx: w.x, fy: w.y, hp: w.hp };
  G.anim = { id: w.id, fx: w.x, fy: w.y, tx: x, ty: y, start: performance.now(), dur: 300 };
  w.x = x; w.y = y; w.moved = true;
  SB.sound('move');
  SB.log(w.name + ' moves' + (SB.tileAt(x, y) === 'H' ? ' onto the balcony (+1 tether).' : '.'));
  if (SB.tileAt(x, y) === 'T') SB.damageUnit(w, 5, 'trapdoor');
  SB.checkEnd();
};
SB.undoMove = function () {
  var G = SB.G;
  if (!G.lastMove || G.puppetDone || G.phase !== 'player') return;
  var w = SB.unit(G.lastMove.id);
  w.x = G.lastMove.fx; w.y = G.lastMove.fy; w.hp = G.lastMove.hp; w.moved = false;
  G.lastMove = null; SB.sound('select');
  SB.log(w.name + '\u2019s move undone.');
};

SB.selectPuppet = function (enemy) {
  var G = SB.G;
  G.puppet = { id: enemy.id, dest: { x: enemy.x, y: enemy.y }, targetId: null };
  G.phase = 'puppetMove'; G.restringArmed = false;
  SB.sound('strings');
  SB.log('Strings on ' + enemy.name + '. Move him, then choose his victim.');
};
SB.cancelPuppet = function () {
  SB.G.puppet = null; SB.G.phase = 'player'; SB.sound('select');
};
SB.puppetMovePts = function (puppet) {
  return puppet.move + (SB.G.doubleTether ? 2 : 0);
};

/* PULL THE STRINGS: puppet moves, then attacks his own ally. */
SB.confirmPuppet = async function () {
  var G = SB.G;
  if (!G.puppet || !G.puppet.targetId || G.busy) return;
  var puppet = SB.unit(G.puppet.id), target = SB.unit(G.puppet.targetId);
  var dest = G.puppet.dest, f = SB.forecast(puppet, dest, target);
  G.busy = true; G.phase = 'player';
  SB.sound('pull');
  if (dest.x !== puppet.x || dest.y !== puppet.y) {
    G.anim = { id: puppet.id, fx: puppet.x, fy: puppet.y, tx: dest.x, ty: dest.y, start: performance.now(), dur: 380 };
    puppet.x = dest.x; puppet.y = dest.y;
    await sleep(400);
  }
  if (f.trapDmg) { SB.damageUnit(puppet, f.trapDmg, 'trapdoor'); await sleep(350); }
  if (SB.alive(puppet) && SB.alive(target)) {
    var roll = SB.rng() * 100;
    if (roll > f.hit) {
      var reason = SB.adjacentCurtain(target) ? 'MISS — curtain cover' : 'MISS — he twists free';
      SB.floater(target.x, target.y, reason, '#b0bec5');
      SB.log(puppet.name + ' swings at ' + target.name + ': ' + reason + '.');
      SB.sound('miss');
    } else {
      SB.sound('hit');
      if ((target.armor || 0) >= 3 && !puppet.pierce) SB.floater(target.x, target.y, 'CLANG — armor', '#90caf9');
      SB.log(puppet.name + ' (your puppet) strikes ' + target.name + ' for ' + f.dmg + '.');
      SB.damageUnit(target, f.dmg, f.kill ? 'KILL' : '');
    }
  }
  G.puppetDone = true; G.puppetedId = puppet.id; G.puppet = null; G.lastMove = null;
  G.busy = false;
  SB.checkEnd();
};

/* Bram's shove: one tile, and terrain does the talking. */
SB.shove = function (bram, enemy) {
  var dx = Math.sign(enemy.x - bram.x), dy = Math.sign(enemy.y - bram.y);
  if (dx && dy) { if (Math.abs(enemy.x - bram.x) >= Math.abs(enemy.y - bram.y)) dy = 0; else dx = 0; }
  var nx = enemy.x + dx, ny = enemy.y + dy;
  bram.abilityUsed = true; SB.G.shoveArmed = false;
  SB.sound('shove');
  if (nx < 0 || ny < 0 || nx >= SB.COLS || ny >= SB.ROWS ||
      SB.tileAt(nx, ny) === 'C' || SB.tileAt(nx, ny) === '#' || SB.unitAt(nx, ny)) {
    SB.floater(enemy.x, enemy.y, 'SLAM', '#ffb74d');
    SB.damageUnit(enemy, 4, 'slammed');
  } else {
    SB.G.anim = { id: enemy.id, fx: enemy.x, fy: enemy.y, tx: nx, ty: ny, start: performance.now(), dur: 260 };
    enemy.x = nx; enemy.y = ny;
    SB.log('Bram shoves ' + enemy.name + (SB.tileAt(nx, ny) === 'T' ? ' into the trapdoor!' :
      SB.tileAt(nx, ny) === 'S' ? ' into the spotlight.' : '.'));
    if (SB.tileAt(nx, ny) === 'T') SB.damageUnit(enemy, 8, 'trapdoor');
  }
  SB.checkEnd();
};

/* ---- enemy phase: telegraphed intents resolve, in the open ------------- */
SB.endTurn = async function () {
  var G = SB.G;
  if (G.busy || G.screen !== 'battle') return;
  G.busy = true; G.phase = 'enemy'; G.puppet = null;
  SB.log('— Enemy phase: intents resolve —');
  SB.sound('enemy');
  await sleep(450);
  var foes = SB.enemies().filter(SB.alive);
  for (var i = 0; i < foes.length; i++) {
    var e = foes[i];
    if (!SB.alive(e) || e.id === G.puppetedId) continue;
    var intent = G.intents[e.id];
    var target = intent ? SB.unit(intent.targetId) : null;
    if (!SB.alive(target)) {
      var ws = SB.wardens().filter(SB.alive);
      if (!ws.length) break;
      target = ws.sort(function (a, b) { return SB.dist(e, a) - SB.dist(e, b); })[0];
    }
    if (SB.dist(e, target) > e.range) {
      var tiles = SB.moveTiles(e, e.move);
      tiles.sort(function (a, b) {
        var da = Math.abs(a.x - target.x) + Math.abs(a.y - target.y);
        var db = Math.abs(b.x - target.x) + Math.abs(b.y - target.y);
        return da - db;
      });
      var dest = tiles[0];
      if (dest && (dest.x !== e.x || dest.y !== e.y)) {
        G.anim = { id: e.id, fx: e.x, fy: e.y, tx: dest.x, ty: dest.y, start: performance.now(), dur: 340 };
        e.x = dest.x; e.y = dest.y;
        await sleep(360);
        if (SB.tileAt(e.x, e.y) === 'T') { SB.damageUnit(e, 5, 'trapdoor'); await sleep(300); }
      }
    }
    if (SB.alive(e) && SB.alive(target) && SB.dist(e, target) <= e.range) {
      if (SB.adjacentCurtain(target) && SB.rng() < 0.35) {
        SB.floater(target.x, target.y, 'MISS — curtain cover', '#b0bec5');
        SB.log(e.name + ' strikes at ' + target.name + ': MISS — curtain cover.');
        SB.sound('miss');
      } else {
        var dmg = SB.intentDamage(e, target);
        SB.sound('hit');
        SB.log(e.name + ' hits ' + target.name + ' for ' + dmg +
          (dmg < e.dmg ? ' (brace/aura)' : '') + '.');
        SB.damageUnit(target, dmg, '');
      }
      await sleep(420);
    }
    if (SB.checkEnd()) { G.busy = false; return; }
  }
  /* New turn: wardens refresh, one fresh puppet, fresh intents. */
  G.turn++; G.phase = 'player'; G.puppetDone = false; G.puppetedId = null;
  G.doubleTether = false; G.braced = false; G.lastMove = null;
  SB.wardens().forEach(function (w) { w.moved = false; w.abilityUsed = false; });
  var first = SB.wardens().filter(SB.alive)[0];
  if (first) G.selectedId = first.id;
  SB.computeIntents();
  SB.log('— Turn ' + G.turn + ': move, then pull one puppet\u2019s strings —');
  G.busy = false;
  SB.checkEnd();
};
