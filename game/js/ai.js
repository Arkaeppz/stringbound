'use strict';
/* STRINGBOUND ai: telegraphed enemy intents and next-phase threat forecast.
   Single job: decide what enemies intend to do, before they do it. */
window.SB = window.SB || {};

/* Every living enemy announces a target at the start of the player turn.
   Nearest warden wins, with a pull toward finishing the wounded. */
SB.computeIntents = function () {
  var G = SB.G, wardens = SB.wardens().filter(SB.alive);
  G.intents = {};
  var targeted = {};
  SB.enemies().forEach(function (e) {
    if (!SB.alive(e) || !wardens.length) return;
    var best = null, bestScore = 1e9;
    wardens.forEach(function (w) {
      /* spread the pain: a warden already marked is less attractive */
      var score = SB.dist(e, w) * 2 + w.hp / 6 + (targeted[w.id] || 0) * 6;
      if (score < bestScore) { bestScore = score; best = w; }
    });
    G.intents[e.id] = { targetId: best.id, dmg: e.dmg };
    targeted[best.id] = (targeted[best.id] || 0) + 1;
  });
};

/* Damage an intent would actually deal after Odric's brace/aura.
   Lancer pierce ignores both — that is his whole job. */
SB.intentDamage = function (enemy, target) {
  var dmg = enemy.dmg;
  if (enemy.pierce) return dmg;
  var odric = SB.wardens().filter(function (w) { return w.kind === 'odric' && SB.alive(w); })[0];
  if (odric && target.id !== odric.id && SB.dist(odric, target) === 1) dmg -= 2; // aura
  if (SB.G.braced && odric && (target.id === odric.id || SB.dist(odric, target) === 1)) {
    dmg = Math.ceil(dmg / 2);
  }
  return Math.max(0, dmg);
};

/* Can this enemy get within weapon range of its target this phase? */
SB.canReachTarget = function (enemy, target) {
  if (SB.dist(enemy, target) <= enemy.range) return true;
  var tiles = SB.moveTiles(enemy, enemy.move);
  for (var i = 0; i < tiles.length; i++) {
    if (Math.abs(tiles[i].x - target.x) + Math.abs(tiles[i].y - target.y) <= enemy.range) return true;
  }
  return false;
};

/* The named-loser forecast: total telegraphed damage per warden next phase,
   excluding the puppet (he works for you now) and anyone already dead. */
SB.threatForecast = function () {
  var G = SB.G, per = {}, worst = null, loser = null;
  SB.wardens().forEach(function (w) { if (SB.alive(w)) per[w.id] = { warden: w, total: 0, sources: [] }; });
  SB.enemies().forEach(function (e) {
    if (!SB.alive(e)) return;
    if (G.puppet && G.puppet.id === e.id) return;   // strings are yours
    if (G.puppetedId === e.id) return;              // already acted for you
    var intent = G.intents[e.id];
    if (!intent) return;
    var target = SB.unit(intent.targetId);
    if (!SB.alive(target) || !per[target.id]) return;
    if (!SB.canReachTarget(e, target)) return;
    var dmg = SB.intentDamage(e, target);
    per[target.id].total += dmg;
    per[target.id].sources.push(e.name + ' ' + dmg);
  });
  Object.keys(per).forEach(function (id) {
    var row = per[id];
    if (row.total > 0 && (!worst || row.total > worst.total)) worst = row;
    if (row.total >= row.warden.hp && (!loser || row.total - row.warden.hp > loser.total - loser.warden.hp)) loser = row;
  });
  return { per: per, worst: worst, loser: loser };
};
