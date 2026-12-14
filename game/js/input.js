'use strict';
/* STRINGBOUND input: mouse + keyboard, tile-click rules, button actions.
   Single job: turn player intent into rule calls. */
window.SB = window.SB || {};

SB.onButton = function (id) {
  var G = SB.G;
  if (id.indexOf('mission') === 0 && id !== 'missions') {
    var idx = parseInt(id.slice(7), 10);
    if (idx <= G.unlocked) { SB.loadMap(idx); SB.sound('strings'); }
    return;
  }
  switch (id) {
    case 'undo': SB.undoMove(); break;
    case 'ability': SB.useAbility(); break;
    case 'pull': SB.confirmPuppet(); break;
    case 'end': SB.endTurn(); break;
    case 'missions': G.screen = 'menu'; SB.sound('select'); break;
    case 'restart': SB.loadMap(G.mapIdx); SB.sound('select'); break;
    case 'next': SB.loadMap(Math.min(G.mapIdx + 1, SB.MAPS.length - 1)); break;
    case 'retry': SB.loadMap(G.mapIdx); break;
  }
};

SB.useAbility = function () {
  var G = SB.G, sel = SB.unit(G.selectedId);
  if (!sel || !SB.alive(sel) || sel.abilityUsed || G.busy) return;
  if (sel.kind === 'mira') {
    if (!G.puppet) { SB.log('Mira: choose a puppet first, then Re-string swaps him.'); return; }
    G.restringArmed = true; SB.sound('strings');
    SB.log('Mira readies a re-string: click another enemy in her tether.');
  } else if (sel.kind === 'bram') {
    var adj = SB.enemies().some(function (e) { return SB.alive(e) && SB.dist(sel, e) === 1; });
    if (!adj) { SB.log('Bram: no adjacent enemy to shove.'); return; }
    G.shoveArmed = !G.shoveArmed; SB.sound('select');
  } else if (sel.kind === 'sella') {
    G.doubleTether = true; sel.abilityUsed = true; SB.sound('strings');
    SB.log('Sella double-tethers: this puppet moves +2.');
  } else if (sel.kind === 'odric') {
    G.braced = true; sel.abilityUsed = true; SB.sound('select');
    SB.log('Odric braces: intent damage halved for him and neighbours.');
  }
};

function whyNoPuppet(e) {
  var G = SB.G, sources = SB.tetherSources(e);
  if (G.puppetDone) return 'puppet spent this turn';
  if (e.resistant) return 'needs 2 tethers (' + sources.length + '/2)';
  var inRange = SB.wardens().some(function (w) {
    return SB.alive(w) && SB.dist(w, e) <= SB.tetherRange(w);
  });
  return inRange ? 'curtain cuts the tether' : 'out of tether range';
}

SB.handleTile = function (tile) {
  var G = SB.G;
  if (!tile || G.busy || G.screen !== 'battle' || G.phase === 'enemy') return;
  G.cursor = { x: tile.x, y: tile.y };
  var u = SB.unitAt(tile.x, tile.y);
  var sel = SB.unit(G.selectedId);

  if (u && u.side === 'enemy') {
    if (G.shoveArmed && sel && sel.kind === 'bram' && SB.dist(sel, u) === 1) {
      SB.shove(sel, u); return;
    }
    if (G.restringArmed) {
      var mira = SB.wardens().filter(function (w) { return w.kind === 'mira'; })[0];
      if (mira && SB.dist(mira, u) <= SB.tetherRange(mira) && !SB.tetherBlocked(mira, u) &&
          SB.tetherSources(u).length >= SB.tethersNeeded(u)) {
        mira.abilityUsed = true;
        SB.selectPuppet(u);
        SB.log('Re-strung! The puppet is now ' + u.name + '.');
      } else {
        SB.floater(u.x, u.y, 'NO TETHER', '#ff8a80'); SB.sound('miss');
      }
      return;
    }
    if (G.puppet && u.id === G.puppet.id && G.phase === 'puppetMove') {
      G.puppet.dest = { x: u.x, y: u.y }; G.phase = 'puppetTarget'; SB.sound('select');
      return;
    }
    if (G.phase === 'puppetTarget' && G.puppet && u.id !== G.puppet.id) {
      var p = SB.unit(G.puppet.id), dest = G.puppet.dest;
      if (Math.abs(u.x - dest.x) + Math.abs(u.y - dest.y) <= p.range) {
        G.puppet.targetId = u.id; SB.sound('strings');
        var f = SB.forecast(p, dest, u);
        SB.log('Forecast: ' + p.name + ' → ' + u.name + ', ' + f.dmg + ' dmg, ' +
          f.hit + '% hit' + (f.kill ? ', KILL.' : '.'));
      } else {
        SB.floater(u.x, u.y, 'OUT OF HIS RANGE', '#ff8a80'); SB.sound('miss');
      }
      return;
    }
    if (G.phase === 'player') {
      if (SB.canPuppet(u)) { SB.selectPuppet(u); return; }
      SB.floater(u.x, u.y, whyNoPuppet(u).toUpperCase(), '#ff8a80');
      SB.log('Cannot puppet ' + u.name + ': ' + whyNoPuppet(u) + '.');
      SB.sound('miss');
      return;
    }
    return;
  }

  if (u && u.side === 'warden') {
    G.selectedId = u.id; G.shoveArmed = false; SB.sound('select');
    return;
  }

  /* empty tile */
  if (G.phase === 'puppetMove' && G.puppet) {
    var pu = SB.unit(G.puppet.id);
    if (SB.tileIn(SB.moveTiles(pu, SB.puppetMovePts(pu)), tile.x, tile.y)) {
      G.puppet.dest = { x: tile.x, y: tile.y };
      G.phase = 'puppetTarget'; SB.sound('move');
    }
    return;
  }
  if (G.phase === 'puppetTarget' && G.puppet) {
    var pp = SB.unit(G.puppet.id);
    if (SB.tileIn(SB.moveTiles(pp, SB.puppetMovePts(pp)), tile.x, tile.y)) {
      G.puppet.dest = { x: tile.x, y: tile.y };
      if (G.puppet.targetId) {
        var t = SB.unit(G.puppet.targetId);
        if (Math.abs(t.x - tile.x) + Math.abs(t.y - tile.y) > pp.range) G.puppet.targetId = null;
      }
      SB.sound('move');
    }
    return;
  }
  if (G.phase === 'player' && sel && SB.alive(sel) && !sel.moved) {
    if (SB.tileIn(SB.moveTiles(sel, sel.move), tile.x, tile.y) &&
        !(tile.x === sel.x && tile.y === sel.y)) {
      SB.moveWarden(sel, tile.x, tile.y);
    }
  }
};

SB.initInput = function (canvas) {
  function toGame(ev) {
    var r = canvas.getBoundingClientRect();
    return {
      x: (ev.clientX - r.left) * SB.W / r.width,
      y: (ev.clientY - r.top) * SB.H / r.height
    };
  }
  canvas.addEventListener('click', function (ev) {
    var p = toGame(ev), G = SB.G;
    for (var i = SB.buttons.length - 1; i >= 0; i--) {
      var b = SB.buttons[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (!b.enabled) { SB.sound('miss'); return; }
        if (G.screen === 'menu' && b.id.indexOf('mission') !== 0) return;
        if ((G.screen === 'win' || G.screen === 'lose') &&
            ['next', 'retry', 'missions'].indexOf(b.id) < 0) return;
        SB.onButton(b.id);
        return;
      }
    }
    if (G.screen === 'battle') SB.handleTile(SB.pickTile(p.x, p.y));
  });
  canvas.addEventListener('mousemove', function (ev) {
    var p = toGame(ev);
    SB.G.hover = SB.pickTile(p.x, p.y);
  });

  document.addEventListener('keydown', function (ev) {
    var G = SB.G, key = ev.key;
    if ([' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].indexOf(key) >= 0) ev.preventDefault();
    if (G.screen === 'menu') {
      var n = parseInt(key, 10);
      if (n >= 1 && n <= 6 && n - 1 <= G.unlocked) SB.loadMap(n - 1);
      return;
    }
    if (G.screen === 'win' || G.screen === 'lose') {
      if (key === 'Enter') SB.onButton(G.screen === 'win' && G.mapIdx < SB.MAPS.length - 1 ? 'next' : 'retry');
      if (key === 'Escape') SB.onButton('missions');
      return;
    }
    if (key >= '1' && key <= '4') {
      var w = SB.wardens()[parseInt(key, 10) - 1];
      if (w && SB.alive(w)) { G.selectedId = w.id; G.cursor = { x: w.x, y: w.y }; SB.sound('select'); }
    } else if (key === 'Tab') {
      var alive = SB.wardens().filter(SB.alive);
      var idx = alive.findIndex(function (w) { return w.id === G.selectedId; });
      var next = alive[(idx + 1) % alive.length];
      if (next) { G.selectedId = next.id; G.cursor = { x: next.x, y: next.y }; SB.sound('select'); }
    } else if (key.indexOf('Arrow') === 0 || 'wasd'.indexOf(key.toLowerCase()) >= 0 && key.length === 1) {
      var d = { ArrowUp: [0,-1], ArrowDown: [0,1], ArrowLeft: [-1,0], ArrowRight: [1,0],
                w: [0,-1], s: [0,1], a: [-1,0], d: [1,0] }[key] ||
              { W: [0,-1], S: [0,1], A: [-1,0], D: [1,0] }[key];
      if (d) {
        G.cursor.x = Math.max(0, Math.min(SB.COLS - 1, G.cursor.x + d[0]));
        G.cursor.y = Math.max(0, Math.min(SB.ROWS - 1, G.cursor.y + d[1]));
        G.hover = null;
      }
    } else if (key === 'Enter' || key === ' ') {
      if (G.puppet && G.puppet.targetId) SB.confirmPuppet();
      else SB.handleTile({ x: G.cursor.x, y: G.cursor.y });
    } else if (key === 'e' || key === 'E') {
      if (G.phase === 'player') SB.endTurn();
    } else if (key === 'q' || key === 'Q') {
      SB.useAbility();
    } else if (key === 'u' || key === 'U') {
      SB.undoMove();
    } else if (key === 'Escape') {
      if (G.puppet) SB.cancelPuppet();
      G.shoveArmed = false; G.restringArmed = false;
    }
  });
};
