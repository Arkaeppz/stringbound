'use strict';
/* STRINGBOUND hud: turn-order strip, forecast rail, legend, action bar,
   menu and end screens. Single job: everything that is not the board.
   Buttons register themselves in SB.buttons for input.js to hit-test. */
window.SB = window.SB || {};
SB.buttons = [];

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(9,28,34,.92)'; SB.rr(ctx, x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.45)'; ctx.lineWidth = 2; ctx.stroke();
}
function wrap(ctx, text, x, y, maxW, size, color, lineH) {
  ctx.font = 'bold ' + size + 'px Georgia, serif';
  var words = String(text).split(' '), line = '', yy = y;
  words.forEach(function (word) {
    var test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      SB.text(ctx, line, x, yy, size, color); yy += lineH; line = word;
    } else line = test;
  });
  if (line) { SB.text(ctx, line, x, yy, size, color); yy += lineH; }
  return yy;
}
SB.button = function (ctx, x, y, w, h, id, label, enabled, gold) {
  SB.buttons.push({ x: x, y: y, w: w, h: h, id: id, enabled: !!enabled });
  ctx.fillStyle = !enabled ? 'rgba(38,50,56,.85)' : gold ? '#8a6a1c' : '#173e49';
  SB.rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = !enabled ? 'rgba(120,144,156,.5)' : gold ? '#ffd54f' : 'rgba(150,220,235,.7)';
  ctx.lineWidth = gold && enabled ? 3 : 2; ctx.stroke();
  SB.text(ctx, label, x + w / 2, y + h / 2, label.length > 22 ? 14 : 16,
    enabled ? '#fff8e1' : '#78909c', 'center');
};

var SHORT = { mira: 'Mira', bram: 'Bram', sella: 'Sella', odric: 'Odric',
  brute: 'Brute', hexer: 'Hexer', lancer: 'Lancer', shield: 'Shield',
  skitter: 'Skitter', king: 'KING' };

function topStrip(ctx) {
  var G = SB.G;
  ctx.fillStyle = 'rgba(6,20,25,.94)'; ctx.fillRect(0, 0, SB.W, 64);
  ctx.fillStyle = 'rgba(255,205,120,.6)'; ctx.fillRect(0, 64, SB.W, 2);
  SB.text(ctx, 'STRINGBOUND', 16, 20, 26, '#ffe082');
  SB.text(ctx, SB.LAW, 16, 47, 13.5, '#ffd54f');
  /* turn order: wardens act, then the telegraphed enemy phase */
  var order = SB.wardens().concat(SB.enemies());
  var x = 548;
  ctx.fillStyle = '#8a6a1c'; SB.rr(ctx, x, 6, 54, 52, 8); ctx.fill();
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 2; ctx.stroke();
  SB.text(ctx, 'TURN', x + 27, 20, 12, '#fff8e1', 'center');
  SB.text(ctx, String(G.turn), x + 27, 42, 22, '#fff8e1', 'center');
  x += 58;
  order.forEach(function (u) {
    var dead = !SB.alive(u);
    var active = (u.side === 'warden' && G.selectedId === u.id && G.phase === 'player') ||
                 (G.puppet && G.puppet.id === u.id);
    ctx.fillStyle = dead ? 'rgba(38,50,56,.8)' : u.side === 'warden' ? 'rgba(23,62,73,.95)' : 'rgba(84,16,22,.9)';
    SB.rr(ctx, x, 6, 52, 52, 8); ctx.fill();
    ctx.strokeStyle = active ? '#ffd54f' : u.color;
    ctx.lineWidth = active ? 3.5 : 1.8; ctx.stroke();
    ctx.beginPath(); ctx.arc(x + 26, 19, 9, 0, 7);
    ctx.fillStyle = dead ? '#546e7a' : u.color; ctx.fill();
    SB.text(ctx, (u.captain ? '★' : '') + SHORT[u.kind], x + 26, 37, 11.5,
      dead ? '#78909c' : '#ffffff', 'center');
    SB.text(ctx, dead ? 'DOWN' : u.hp + ' hp', x + 26, 50, 11.5,
      dead ? '#78909c' : '#ffe082', 'center');
    x += 55;
  });
}

function forecastBox(ctx, x, y, w) {
  var G = SB.G;
  SB.text(ctx, '🎭 PUPPET FORECAST', x, y, 17, '#ffe082'); y += 24;
  if (G.puppet && G.puppet.targetId) {
    var p = SB.unit(G.puppet.id), t = SB.unit(G.puppet.targetId);
    var f = SB.forecast(p, G.puppet.dest, t);
    y = wrap(ctx, p.name + ' strikes ' + t.name + ' with his own ' +
      (p.kind === 'hexer' ? 'hex' : p.kind === 'lancer' ? 'lance' : 'sword') + '.',
      x, y, w, 15, '#ffffff', 19);
    SB.text(ctx, 'DMG ' + f.dmg, x, y + 12, 30, '#ffd54f');
    SB.text(ctx, f.hit + '% hit', x + 118, y + 12, 17, '#b3e5fc');
    y += 38;
    if (f.kill) {
      ctx.fillStyle = 'rgba(183,28,28,.85)'; SB.rr(ctx, x, y - 13, w, 30, 7); ctx.fill();
      SB.text(ctx, '☠ KILL — ' + t.name + ' falls (' + t.hp + ' hp)', x + w / 2, y + 2, 16, '#ffffff', 'center');
    } else {
      SB.text(ctx, t.name + ' survives at ' + (t.hp - f.dmg) + ' hp', x, y + 2, 15, '#ffccbc');
    }
    y += 26;
    if (f.notes.length) y = wrap(ctx, f.notes.join(' · '), x, y, w, 13, '#a7e8f5', 17);
    if (f.trapDmg) y = wrap(ctx, '⚠ Puppet lands on a trapdoor: he takes 5.', x, y, w, 13, '#ffb74d', 17);
    y = wrap(ctx, 'Press PULL THE STRINGS (Enter) to resolve.', x, y, w, 13, '#c8e6c9', 17);
  } else if (G.puppet) {
    var pu = SB.unit(G.puppet.id);
    y = wrap(ctx, 'Strings on ' + pu.name + ' (dmg ' + pu.dmg + ', range ' + pu.range +
      (pu.pierce ? ', pierce' : '') + ').', x, y, w, 15, '#ffffff', 19);
    y = wrap(ctx, G.phase === 'puppetMove'
      ? 'Click a violet tile to move him' + (G.doubleTether ? ' (+2 double-tether)' : '') +
        ' — spotlight gives +4 dmg. Click him to stay.'
      : 'Click a red-ringed enemy: that is who he attacks.',
      x, y, w, 14, '#e1bee7', 18);
  } else if (G.puppetDone) {
    y = wrap(ctx, 'Puppet spent this turn. Move wardens, brace, then End Turn.',
      x, y, w, 14, '#b0bec5', 18);
  } else {
    var ready = SB.enemies().filter(function (e) { return SB.canPuppet(e); });
    if (ready.length) {
      y = wrap(ctx, 'In tether range now — click to puppet:', x, y, w, 14, '#ffffff', 18);
      ready.forEach(function (e) {
        SB.text(ctx, '🧵 ' + e.name + '  dmg ' + e.dmg + '  ' + e.hp + ' hp', x + 6, y, 14.5, '#ffe082');
        y += 20;
      });
    } else {
      y = wrap(ctx, 'No enemy in tether range. Move wardens closer — ' +
        'balconies stretch tethers, curtains cut them.', x, y, w, 14, '#ffccbc', 18);
    }
    var king = SB.enemies().filter(function (e) { return e.resistant && SB.alive(e); })[0];
    if (king) {
      var n = SB.tetherSources(king).length;
      y = wrap(ctx, '👑 The Hollow King needs 2 tethers — currently ' + n + '/2.',
        x, y, w, 13.5, '#ffd54f', 17);
    }
  }
  return y;
}

function rail(ctx) {
  var G = SB.G, x = 964, y = 74, w = 300;
  panel(ctx, x, y, w, 630);
  var ix = x + 16, iw = w - 32, cy = y + 22;
  SB.text(ctx, SB.map().name, ix, cy, 18, '#ffe082'); cy += 24;
  cy = wrap(ctx, '🎯 ' + SB.map().objective, ix, cy, iw, 13.5, '#e0f2f1', 17);
  var left = SB.enemies().filter(SB.alive).length;
  SB.text(ctx, 'Enemies standing: ' + left + '   ·   Turn ' + G.turn, ix, cy, 14, '#b3e5fc');
  cy += 16;
  ctx.strokeStyle = 'rgba(255,205,120,.4)'; ctx.beginPath();
  ctx.moveTo(ix, cy); ctx.lineTo(ix + iw, cy); ctx.stroke(); cy += 20;
  cy = forecastBox(ctx, ix, cy, iw);
  ctx.strokeStyle = 'rgba(255,205,120,.4)'; ctx.beginPath();
  ctx.moveTo(ix, cy + 2); ctx.lineTo(ix + iw, cy + 2); ctx.stroke(); cy += 22;
  /* next enemy phase: the named loser */
  SB.text(ctx, 'NEXT ENEMY PHASE — intents', ix, cy, 16, '#ff8a80'); cy += 23;
  var threat = SB.threatForecast();
  if (threat.loser) {
    ctx.fillStyle = 'rgba(183,28,28,.9)'; SB.rr(ctx, ix, cy - 13, iw, 30, 7); ctx.fill();
    SB.text(ctx, '☠ ' + threat.loser.warden.name.toUpperCase() + ' FALLS (−' +
      threat.loser.total + ' vs ' + threat.loser.warden.hp + ' hp)',
      ix + iw / 2, cy + 2, 15, '#ffffff', 'center');
    cy += 26;
  }
  var rows = Object.keys(threat.per).map(function (k) { return threat.per[k]; })
    .filter(function (r) { return r.total > 0; })
    .sort(function (a, b) { return b.total - a.total; });
  if (!rows.length) {
    cy = wrap(ctx, 'No warden in reach. A clean turn — if you end it here.',
      ix, cy, iw, 13.5, '#c8e6c9', 17);
  }
  rows.slice(0, 3).forEach(function (r) {
    var lethal = r.total >= r.warden.hp;
    SB.text(ctx, r.warden.name + ' −' + r.total + ' hp', ix, cy, 15,
      lethal ? '#ff5252' : '#ffccbc');
    cy += 18;
    cy = wrap(ctx, '   ' + r.sources.join(' + '), ix, cy, iw, 12.5, '#b0bec5', 15);
  });
  if (G.braced) { SB.text(ctx, '🛡 Odric is braced: intent dmg halved.', ix, cy, 13, '#a5d6a7'); cy += 19; }
  ctx.strokeStyle = 'rgba(255,205,120,.4)'; ctx.beginPath();
  ctx.moveTo(ix, cy + 2); ctx.lineTo(ix + iw, cy + 2); ctx.stroke(); cy += 22;
  /* selected warden card */
  var sel = SB.unit(G.selectedId);
  if (sel && SB.alive(sel)) {
    ctx.beginPath(); ctx.arc(ix + 10, cy - 2, 10, 0, 7); ctx.fillStyle = sel.color; ctx.fill();
    SB.text(ctx, sel.name + '  ' + sel.hp + '/' + sel.maxHp + ' hp', ix + 28, cy, 17, '#ffffff');
    cy += 22;
    SB.text(ctx, 'Move ' + sel.move + ' · Tether ' + SB.tetherRange(sel) +
      (SB.tileAt(sel.x, sel.y) === 'H' ? ' (balcony +1)' : '') + ' · NO SWORD',
      ix, cy, 14, '#b3e5fc'); cy += 20;
    cy = wrap(ctx, '✦ ' + sel.ability + ': ' + sel.abilityDesc, ix, cy, iw, 13, '#e1bee7', 16);
    SB.text(ctx, (sel.moved ? '✓ moved' : '○ can move') + '   ' +
      (sel.abilityUsed ? '✓ ability used' : '○ ability ready'), ix, cy, 13, '#b0bec5');
    cy += 20;
  }
  /* log, last lines that fit */
  ctx.strokeStyle = 'rgba(255,205,120,.4)'; ctx.beginPath();
  ctx.moveTo(ix, cy + 2); ctx.lineTo(ix + iw, cy + 2); ctx.stroke(); cy += 20;
  var lines = G.log.slice(-4);
  lines.forEach(function (line) {
    if (cy > y + 612) return;
    cy = wrap(ctx, '· ' + line, ix, cy, iw, 12, '#90a4ae', 14);
  });
}

function legendAndHint(ctx) {
  var G = SB.G, x = 16, y = 566, w = 932;
  panel(ctx, x, y, w, 138);
  var items = [
    ['#2e5f6b', 'HIGH +1 tether'], ['#8a6a2a', '★ SPOTLIGHT +4'],
    ['#87263d', 'CURTAIN cuts tether'], ['#101d22', 'TRAPDOOR 5/8'],
    ['#ffd54f', 'gold ring = puppet'], ['#b71c1c', 'red chip = intent']
  ];
  var ix = x + 18;
  items.forEach(function (it) {
    ctx.fillStyle = it[0]; SB.rr(ctx, ix, y + 14, 22, 22, 5); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    SB.text(ctx, it[1], ix + 27, y + 25, 13.5, '#e0f2f1');
    ix += 27 + ctx.measureText(it[1]).width + 15;
  });
  var hint;
  if (G.phase === 'puppetMove') hint = 'Move the puppet (violet tiles). Spotlight = +4 dmg, trapdoor = he falls for 5. Esc cancels.';
  else if (G.phase === 'puppetTarget') hint = G.puppet && G.puppet.targetId
    ? 'Forecast is live on the right. PULL THE STRINGS when the trade favours you — check who falls next phase.'
    : 'Choose the puppet\u2019s victim (red tiles). Mira can Re-string to swap puppets.';
  else if (G.shoveArmed) hint = 'Bram: click an adjacent enemy to shove him. Trapdoors and walls do the damage.';
  else if (G.restringArmed) hint = 'Mira: click another enemy in her tether to swap the puppet.';
  else if (G.mapIdx === 0 && G.turn <= 2) hint = SB.map().hints[Math.min(G.turn - 1, 2)];
  else hint = SB.map().hints[0] || 'Move wardens, puppet one enemy, read the intents, end turn.';
  wrap(ctx, '💡 ' + hint, x + 18, y + 62, w - 36, 16, '#ffe082', 20);
  SB.text(ctx, 'Mouse or keys: 1–4 / Tab select warden · arrows + Enter tile · Q ability · U undo · E end turn · Esc cancel',
    x + 18, y + 112, 13.5, '#90a4ae');
}

function actionBar(ctx) {
  var G = SB.G, y = 716;
  ctx.fillStyle = 'rgba(6,20,25,.95)'; ctx.fillRect(0, y, SB.W, 84);
  ctx.fillStyle = 'rgba(255,205,120,.6)'; ctx.fillRect(0, y, SB.W, 2);
  var sel = SB.unit(G.selectedId);
  var phaseLabel = G.phase === 'enemy' ? 'ENEMY PHASE'
    : G.puppet ? 'PUPPET: ' + SB.unit(G.puppet.id).name.toUpperCase()
    : G.puppetDone ? 'PUPPET SPENT — POSITION & END TURN'
    : 'YOUR TURN — PUPPET ONE ENEMY';
  SB.text(ctx, phaseLabel, 16, y + 42, 16, '#ffe082');
  var bx = 336;
  SB.button(ctx, bx, y + 14, 104, 56, 'undo', '↩ Undo (U)',
    !!G.lastMove && !G.puppetDone && G.phase === 'player' && !G.busy); bx += 112;
  SB.button(ctx, bx, y + 14, 176, 56, 'ability',
    sel ? '✦ ' + sel.ability + ' (Q)' : '✦ Ability',
    !!sel && SB.alive(sel) && !sel.abilityUsed && !G.busy &&
    (G.phase === 'player' || (sel.kind === 'mira' && G.puppet))); bx += 184;
  SB.button(ctx, bx, y + 10, 224, 64, 'pull', '🎭 PULL THE STRINGS',
    !!(G.puppet && G.puppet.targetId) && !G.busy, true); bx += 232;
  SB.button(ctx, bx, y + 14, 132, 56, 'end', 'End Turn (E)',
    G.phase === 'player' && !G.busy); bx += 140;
  SB.button(ctx, bx, y + 14, 104, 56, 'missions', 'Missions', !G.busy); bx += 112;
  SB.button(ctx, bx, y + 14, 104, 56, 'restart', 'Restart', !G.busy);
}

SB.drawHud = function (ctx) {
  SB.buttons = [];
  topStrip(ctx);
  rail(ctx);
  legendAndHint(ctx);
  actionBar(ctx);
};

/* ---- menu & end screens ------------------------------------------------- */
SB.drawMenu = function (ctx, now) {
  SB.buttons = [];
  var g = ctx.createRadialGradient(640, 300, 60, 640, 420, 760);
  g.addColorStop(0, '#17414d'); g.addColorStop(0.6, '#0d2830'); g.addColorStop(1, '#07161a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, SB.W, SB.H);
  [0, 1216].forEach(function (x0) {
    for (var i = 0; i < 8; i++) {
      ctx.fillStyle = i % 2 ? '#4a1420' : '#5d1a29';
      ctx.fillRect(x0 + i * 8, 0, 8, SB.H);
    }
  });
  /* hanging strings from the rafters */
  ctx.strokeStyle = 'rgba(255,240,200,.25)'; ctx.lineWidth = 1.5;
  for (var i = 0; i < 9; i++) {
    var sx = 220 + i * 105;
    ctx.beginPath(); ctx.moveTo(sx, 0);
    ctx.quadraticCurveTo(sx + 14 * Math.sin(now / 1400 + i), 90, sx, 150 + (i % 3) * 26);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(sx, 150 + (i % 3) * 26, 4, 0, 7);
    ctx.fillStyle = '#ffd54f'; ctx.fill();
  }
  SB.outlineText(ctx, 'STRINGBOUND', 640, 128, 76, '#ffe082');
  SB.outlineText(ctx, SB.LAW, 640, 182, 23, '#ffd54f');
  SB.text(ctx, 'A turn-based tactics tragedy in six acts. Move your wardens, puppet one enemy a turn,',
    640, 222, 17, '#e0f2f1', 'center');
  SB.text(ctx, 'and let his sword do your killing — while his friends announce exactly what they will do to you.',
    640, 248, 17, '#e0f2f1', 'center');
  /* warden cards */
  SB.WARDENS.forEach(function (w, i) {
    var x = 190 + i * 232, y = 282;
    panel(ctx, x, y, 216, 114);
    ctx.beginPath(); ctx.arc(x + 30, y + 34, 17, 0, 7); ctx.fillStyle = w.color; ctx.fill();
    SB.text(ctx, w.name, x + 56, y + 28, 21, '#ffffff');
    SB.text(ctx, w.hp + ' hp · move ' + w.move + ' · tether ' + w.tether, x + 56, y + 52, 13.5, '#b3e5fc');
    wrap(ctx, '✦ ' + w.ability + ' — ' + w.abilityDesc, x + 14, y + 74, 190, 12, '#e1bee7', 14);
  });
  /* mission select */
  SB.text(ctx, 'CHOOSE YOUR ACT', 640, 428, 20, '#ffe082', 'center');
  SB.MAPS.forEach(function (m, i) {
    var x = 190 + (i % 3) * 312, y = 452 + Math.floor(i / 3) * 78;
    var unlocked = i <= SB.G.unlocked;
    var done = SB.G.completed.indexOf(i) >= 0;
    SB.button(ctx, x, y, 296, 64, 'mission' + i,
      (done ? '✓ ' : unlocked ? '' : '🔒 ') + m.name, unlocked, i === SB.G.unlocked && !done);
  });
  SB.text(ctx, 'How to play: click a warden → move into tether range → click a gold-ringed enemy → move him → pick his victim → PULL.',
    640, 640, 15.5, '#c8e6c9', 'center');
  SB.text(ctx, 'Terrain is a weapon: spotlight +4 puppet dmg · balcony +1 tether · curtain cuts strings · trapdoor swallows the shoved.',
    640, 668, 15.5, '#a7e8f5', 'center');
  SB.text(ctx, 'Keys: 1–4 select · arrows + Enter · Q ability · U undo · E end turn · Esc cancel.  Progress saves locally.',
    640, 706, 14, '#90a4ae', 'center');
  SB.text(ctx, 'Defeat every enemy force, captain and King included. The campaign ends at the Finale.',
    640, 740, 14, '#90a4ae', 'center');
};

SB.drawEnd = function (ctx) {
  var G = SB.G, win = G.screen === 'win';
  ctx.fillStyle = 'rgba(4,14,18,.72)'; ctx.fillRect(0, 0, SB.W, SB.H);
  panel(ctx, 340, 210, 600, 380);
  SB.outlineText(ctx, win ? '🎭 THE STRINGS HOLD' : 'THE STRINGS ARE CUT', 640, 282, 44,
    win ? '#ffe082' : '#ff8a80');
  var last = G.mapIdx === SB.MAPS.length - 1;
  var lines = win
    ? [SB.map().name + ' — cleared in ' + G.turn + ' turns.',
       SB.wardens().filter(SB.alive).length + ' of 4 wardens still standing.',
       last ? 'The Hollow King falls. Curtain. The campaign ends.' : 'The troupe applauds, unwillingly. Next act awaits.']
    : ['Your wardens lie in a heap of cut thread.',
       'Read the intent chips, brace with Odric, puppet the biggest sword first.',
       'The act can be replayed — the strings remember.'];
  lines.forEach(function (line, i) {
    SB.text(ctx, line, 640, 340 + i * 32, 18, '#e0f2f1', 'center');
  });
  if (win && !last) SB.button(ctx, 470, 460, 340, 62, 'next', '▶ Next Act', true, true);
  else SB.button(ctx, 470, 460, 340, 62, 'retry', win ? '↻ Replay Finale' : '↻ Retry Act', true, true);
  SB.button(ctx, 470, 536, 340, 52, 'missions', 'Mission Select', true);
};
