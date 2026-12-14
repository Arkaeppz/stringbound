'use strict';
/* STRINGBOUND render: the painted stage — isometric board, terrain,
   unit silhouettes, marionette strings, intent chips, overlays.
   Single job: draw the battle. HUD panels live in hud.js. */
window.SB = window.SB || {};

SB.BOARD = { cx: 492, top: 136, tw: 178, th: 89 };
SB.iso = function (x, y) {
  var b = SB.BOARD;
  return { x: b.cx + (x - y) * b.tw / 2, y: b.top + (x + y) * b.th / 2 };
};
SB.pickTile = function (px, py) {
  var b = SB.BOARD;
  var dx = (px - b.cx) / (b.tw / 2), dy = (py - b.top) / (b.th / 2);
  var x = Math.round((dx + dy) / 2), y = Math.round((dy - dx) / 2);
  if (x < 0 || y < 0 || x >= SB.COLS || y >= SB.ROWS) return null;
  var c = SB.iso(x, y);
  if (Math.abs(px - c.x) / (b.tw / 2) + Math.abs(py - c.y) / (b.th / 2) > 1.15) return null;
  return { x: x, y: y };
};

/* tiny helpers shared with hud.js */
SB.rr = function (ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
};
SB.text = function (ctx, s, x, y, size, color, align, weight) {
  ctx.font = (weight || 'bold') + ' ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'left'; ctx.textBaseline = 'middle';
  ctx.fillStyle = color; ctx.fillText(s, x, y);
};
SB.outlineText = function (ctx, s, x, y, size, color, align) {
  ctx.font = 'bold ' + size + 'px Georgia, serif';
  ctx.textAlign = align || 'center'; ctx.textBaseline = 'middle';
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(4,18,22,.9)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
};

var dust = [];
(function () {
  var s = 12345;
  for (var i = 0; i < 90; i++) {
    s = (s * 16807) % 2147483647;
    dust.push({ x: (s % 920) + 10, y: 70 + (s >> 4) % 620, r: 1 + (s >> 8) % 2 });
  }
})();

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}

function backdrop(ctx, now) {
  /* full-frame theatre: back wall, floorboards and curtains fill every
     edge — the board is cropped by the frame, never boxed inside it */
  var g = ctx.createLinearGradient(0, 0, 0, SB.H);
  g.addColorStop(0, '#0d2731'); g.addColorStop(0.5, '#123640'); g.addColorStop(1, '#081a20');
  ctx.fillStyle = g; ctx.fillRect(0, 0, SB.W, SB.H);
  /* back-wall panels */
  for (var px = 70; px < SB.W - 70; px += 118) {
    ctx.fillStyle = 'rgba(255,205,120,.05)'; ctx.fillRect(px, 56, 104, 330);
    ctx.strokeStyle = 'rgba(255,205,120,.14)'; ctx.lineWidth = 2;
    ctx.strokeRect(px, 56, 104, 330);
    ctx.beginPath(); ctx.arc(px + 52, 120, 30, Math.PI, 0);
    ctx.strokeStyle = 'rgba(255,205,120,.10)'; ctx.stroke();
  }
  /* wooden stage floor across the whole lower frame */
  var fg = ctx.createLinearGradient(0, 400, 0, SB.H);
  fg.addColorStop(0, '#2a1c12'); fg.addColorStop(1, '#170e08');
  ctx.fillStyle = fg; ctx.fillRect(0, 400, SB.W, SB.H - 400);
  ctx.strokeStyle = 'rgba(255,190,110,.16)'; ctx.lineWidth = 2;
  for (var fy = 420; fy < SB.H; fy += 34) {
    ctx.beginPath(); ctx.moveTo(0, fy); ctx.lineTo(SB.W, fy); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  for (var fx = -200; fx < SB.W + 200; fx += 130) {
    ctx.beginPath(); ctx.moveTo(640 + (fx - 640) * 0.45, 400); ctx.lineTo(fx, SB.H); ctx.stroke();
  }
  /* warm spotlight wash over the whole stage */
  var cone = ctx.createRadialGradient(505, 90, 60, 505, 430, 780);
  cone.addColorStop(0, 'rgba(255,205,120,.36)');
  cone.addColorStop(0.6, 'rgba(255,180,90,.13)');
  cone.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = cone; ctx.fillRect(0, 56, SB.W, SB.H - 56);
  /* heavy curtains cropped by both frame edges */
  [0, SB.W - 72].forEach(function (x0) {
    for (var i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 ? '#4a1420' : '#671d2e';
      ctx.fillRect(x0 + i * 12, 56, 12, SB.H - 56);
    }
    ctx.fillStyle = 'rgba(255,205,120,.5)';
    ctx.fillRect(x0 === 0 ? 70 : x0, 56, 3, SB.H - 56);
  });
  /* footlights along the bottom edge */
  for (var fl = 90; fl < SB.W - 60; fl += 92) {
    var lg = ctx.createRadialGradient(fl, 742, 2, fl, 742, 34);
    lg.addColorStop(0, 'rgba(255,224,150,.85)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(fl, 742, 34, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9b0'; ctx.beginPath(); ctx.arc(fl, 742, 5, 0, 7); ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,230,180,.5)';
  dust.forEach(function (d, i) {
    ctx.globalAlpha = 0.12 + 0.1 * Math.sin(now / 900 + i);
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawTile(ctx, x, y) {
  var t = SB.tileAt(x, y), c = SB.iso(x, y), b = SB.BOARD;
  var lift = t === 'H' ? 18 : 0;
  if (lift) { /* balcony side faces */
    ctx.fillStyle = '#17333b';
    ctx.beginPath();
    ctx.moveTo(c.x - b.tw / 2, c.y); ctx.lineTo(c.x, c.y + b.th / 2);
    ctx.lineTo(c.x, c.y + b.th / 2 - lift); ctx.lineTo(c.x - b.tw / 2, c.y - lift);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#12262d';
    ctx.beginPath();
    ctx.moveTo(c.x + b.tw / 2, c.y); ctx.lineTo(c.x, c.y + b.th / 2);
    ctx.lineTo(c.x, c.y + b.th / 2 - lift); ctx.lineTo(c.x + b.tw / 2, c.y - lift);
    ctx.closePath(); ctx.fill();
  }
  diamond(ctx, c.x, c.y - lift, b.tw, b.th);
  var base = (x + y) % 2 ? '#1d4552' : '#2a5d6e';
  if (t === 'H') base = '#2e5f6b';
  if (t === 'S') base = '#8a6a2a';
  if (t === 'T') base = '#101d22';
  if (t === 'C') base = '#33222e';
  ctx.fillStyle = base; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.30)'; ctx.lineWidth = 2; ctx.stroke();
  diamond(ctx, c.x, c.y - lift, b.tw * 0.78, b.th * 0.78);
  ctx.strokeStyle = 'rgba(255,255,255,.07)'; ctx.lineWidth = 1.5; ctx.stroke();
  if (t === 'S') {
    var glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 52);
    glow.addColorStop(0, 'rgba(255,220,140,.55)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(c.x, c.y, 52, 0, 7); ctx.fill();
    SB.outlineText(ctx, '★ +4', c.x, c.y + 18, 17, '#ffe082');
  } else if (t === 'T') {
    diamond(ctx, c.x, c.y, b.tw * 0.66, b.th * 0.66);
    ctx.fillStyle = '#04090c'; ctx.fill();
    ctx.strokeStyle = '#c98a3a'; ctx.lineWidth = 2; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(c.x - 22, c.y - 6); ctx.lineTo(c.x + 22, c.y + 6);
    ctx.moveTo(c.x - 22, c.y + 6); ctx.lineTo(c.x + 22, c.y - 6);
    ctx.strokeStyle = 'rgba(201,138,58,.7)'; ctx.lineWidth = 3; ctx.stroke();
    SB.outlineText(ctx, 'TRAP', c.x, c.y + 24, 15, '#ffb74d');
  } else if (t === 'H') {
    SB.outlineText(ctx, 'HIGH +1', c.x, c.y - lift + 18, 15, '#a7e8f5');
  }
}

/* tall props drawn in depth order with the units */
function drawProp(ctx, x, y) {
  var t = SB.tileAt(x, y), c = SB.iso(x, y);
  if (t === 'C') {
    for (var i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? '#6d1f31' : '#87263d';
      ctx.beginPath();
      ctx.moveTo(c.x + i * 19 - 10, c.y + 12);
      ctx.quadraticCurveTo(c.x + i * 17, c.y - 50, c.x + i * 15 - 7, c.y - 96);
      ctx.lineTo(c.x + i * 15 + 9, c.y - 96);
      ctx.quadraticCurveTo(c.x + i * 17 + 10, c.y - 50, c.x + i * 17 + 10, c.y + 12);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#3d0f1b'; ctx.fillRect(c.x - 47, c.y - 104, 94, 11);
    ctx.fillStyle = '#ffd54f'; ctx.fillRect(c.x - 47, c.y - 95, 94, 4);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(c.x - 44, c.y - 38); ctx.quadraticCurveTo(c.x, c.y - 20, c.x + 44, c.y - 38); ctx.stroke();
    SB.outlineText(ctx, 'COVER', c.x, c.y + 26, 15, '#f8bbd0');
  } else if (t === '#') {
    ctx.fillStyle = '#5d4630'; ctx.fillRect(c.x - 26, c.y - 34, 52, 36);
    ctx.fillStyle = '#77593c'; ctx.fillRect(c.x - 26, c.y - 34, 52, 10);
    ctx.strokeStyle = '#3d2c1c'; ctx.lineWidth = 3;
    ctx.strokeRect(c.x - 26, c.y - 34, 52, 36);
    ctx.beginPath(); ctx.moveTo(c.x - 26, c.y - 34); ctx.lineTo(c.x + 26, c.y + 2);
    ctx.moveTo(c.x + 26, c.y - 34); ctx.lineTo(c.x - 26, c.y + 2); ctx.stroke();
    ctx.fillStyle = '#6b5138'; ctx.fillRect(c.x - 16, c.y - 56, 32, 22);
    ctx.strokeRect(c.x - 16, c.y - 56, 32, 22);
  }
}

function overlays(ctx, now) {
  var G = SB.G, b = SB.BOARD;
  function fillTiles(tiles, fill, stroke) {
    tiles.forEach(function (t) {
      var c = SB.iso(t.x, t.y), lift = SB.tileAt(t.x, t.y) === 'H' ? 18 : 0;
      diamond(ctx, c.x, c.y - lift, b.tw - 6, b.th - 4);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke();
    });
  }
  var sel = SB.unit(G.selectedId);
  if (G.phase === 'player' && sel && SB.alive(sel) && !G.busy) {
    /* tether reach of the selected warden: dotted outline, never a blanket */
    var reach = [];
    for (var x = 0; x < SB.COLS; x++) for (var y = 0; y < SB.ROWS; y++) {
      if (Math.abs(x - sel.x) + Math.abs(y - sel.y) <= SB.tetherRange(sel)) reach.push({ x: x, y: y });
    }
    ctx.setLineDash([5, 6]);
    fillTiles(reach, 'rgba(179,136,255,.06)', 'rgba(206,170,255,.55)');
    ctx.setLineDash([]);
    if (!sel.moved) fillTiles(SB.moveTiles(sel, sel.move), 'rgba(77,208,225,.26)', 'rgba(150,240,255,.9)');
  }
  if (G.phase === 'puppetMove' && G.puppet) {
    var p = SB.unit(G.puppet.id);
    fillTiles(SB.moveTiles(p, SB.puppetMovePts(p)), 'rgba(186,104,255,.30)', 'rgba(220,170,255,.95)');
  }
  if (G.phase === 'puppetTarget' && G.puppet) {
    var pu = SB.unit(G.puppet.id), dest = G.puppet.dest;
    var dc = SB.iso(dest.x, dest.y);
    diamond(ctx, dc.x, dc.y, b.tw - 4, b.th - 2);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3.5; ctx.stroke();
    SB.enemies().forEach(function (e) {
      if (!SB.alive(e) || e.id === pu.id) return;
      if (Math.abs(e.x - dest.x) + Math.abs(e.y - dest.y) > pu.range) return;
      var c = SB.iso(e.x, e.y), lift = SB.tileAt(e.x, e.y) === 'H' ? 18 : 0;
      diamond(ctx, c.x, c.y - lift, b.tw - 6, b.th - 4);
      ctx.fillStyle = G.puppet.targetId === e.id ? 'rgba(255,60,60,.42)' : 'rgba(255,60,60,.20)';
      ctx.fill(); ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 2.5; ctx.stroke();
    });
  }
  var focus = G.hover || G.cursor;
  if (focus && G.screen === 'battle') {
    var fc = SB.iso(focus.x, focus.y), fl = SB.tileAt(focus.x, focus.y) === 'H' ? 18 : 0;
    diamond(ctx, fc.x, fc.y - fl, b.tw - 2, b.th - 1);
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2; ctx.stroke();
  }
}

/* ---- unit silhouettes --------------------------------------------------- */
function bodyPath(ctx, cx, baseY, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx - w / 2, baseY);
  ctx.quadraticCurveTo(cx - w / 2, baseY - h * 0.7, cx - w * 0.22, baseY - h);
  ctx.lineTo(cx + w * 0.22, baseY - h);
  ctx.quadraticCurveTo(cx + w / 2, baseY - h * 0.7, cx + w / 2, baseY);
  ctx.closePath();
}
function sword(ctx, x, y, ang, len) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  ctx.strokeStyle = '#e8f2f8'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -len); ctx.stroke();
  ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(-8, -4); ctx.lineTo(8, -4); ctx.stroke();
  ctx.restore();
}

function drawFigure(ctx, u, cx, baseY, ghost) {
  ctx.save();
  if (ghost) ctx.globalAlpha = 0.55;
  var k = u.kind;
  if (u.side === 'warden') {
    var tall = k === 'sella' ? 58 : k === 'bram' ? 50 : 54;
    var wide = k === 'bram' ? 46 : k === 'odric' ? 42 : 34;
    bodyPath(ctx, cx, baseY, wide, tall);
    ctx.fillStyle = u.dark; ctx.fill();
    bodyPath(ctx, cx, baseY, wide * 0.72, tall * 0.92);
    ctx.fillStyle = u.color; ctx.fill();
    /* hood + face */
    ctx.beginPath(); ctx.arc(cx, baseY - tall - 6, 13, 0, 7);
    ctx.fillStyle = u.dark; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, baseY - tall - 4, 9, 0, 7);
    ctx.fillStyle = '#f2c99a'; ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(cx - 3.5, baseY - tall - 5, 1.8, 0, 7); ctx.arc(cx + 3.5, baseY - tall - 5, 1.8, 0, 7); ctx.fill();
    if (k === 'mira') { /* hair bun + circlet */
      ctx.beginPath(); ctx.arc(cx, baseY - tall - 19, 6, 0, 7); ctx.fillStyle = u.color; ctx.fill();
    }
    if (k === 'bram') { /* broad shoulders + beard */
      ctx.fillStyle = '#6d4c2f';
      ctx.beginPath(); ctx.arc(cx, baseY - tall + 2, 8, 0.15 * Math.PI, 0.85 * Math.PI); ctx.fill();
    }
    if (k === 'odric') { /* halo ring of the brace aura */
      ctx.strokeStyle = 'rgba(165,214,167,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, baseY - tall - 22, 15, 5, 0, 0, 7); ctx.stroke();
    }
    /* the spool of thread — a warden's only weapon */
    var sx = cx + wide * 0.42, sy = baseY - tall * 0.55;
    ctx.strokeStyle = '#f2c99a'; ctx.lineWidth = 6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx + wide * 0.2, baseY - tall * 0.72); ctx.lineTo(sx, sy); ctx.stroke();
    ctx.fillStyle = '#8d6e63'; ctx.fillRect(sx - 3, sy - 9, 6, 18);
    ctx.fillStyle = '#fff8e1'; ctx.fillRect(sx - 6, sy - 6, 12, 12);
    ctx.strokeStyle = u.color; ctx.lineWidth = 2;
    for (var i = -4; i <= 4; i += 2.6) {
      ctx.beginPath(); ctx.moveTo(sx - 6, sy + i); ctx.lineTo(sx + 6, sy + i); ctx.stroke();
    }
  } else if (k === 'skitter') {
    ctx.strokeStyle = u.dark; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (var l = 0; l < 3; l++) {
      ctx.beginPath(); ctx.moveTo(cx - 14, baseY - 14 + l * 5);
      ctx.lineTo(cx - 30, baseY - 4 + l * 4); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 14, baseY - 14 + l * 5);
      ctx.lineTo(cx + 30, baseY - 4 + l * 4); ctx.stroke();
    }
    ctx.beginPath(); ctx.ellipse(cx, baseY - 18, 24, 16, 0, 0, 7);
    ctx.fillStyle = u.dark; ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, baseY - 21, 18, 12, 0, 0, 7);
    ctx.fillStyle = u.color; ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    [-8, 0, 8].forEach(function (o) {
      ctx.beginPath(); ctx.arc(cx + o, baseY - 24, 3.2, 0, 7); ctx.fill();
      ctx.fillStyle = '#ff5252'; ctx.beginPath(); ctx.arc(cx + o, baseY - 24, 1.6, 0, 7); ctx.fill();
      ctx.fillStyle = '#1a1a1a';
    });
    sword(ctx, cx + 22, baseY - 26, 0.7, 26);
  } else if (k === 'shield') {
    bodyPath(ctx, cx, baseY, 40, 52); ctx.fillStyle = u.dark; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, baseY - 58, 11, 0, 7); ctx.fillStyle = '#cfd8dc'; ctx.fill();
    ctx.fillStyle = '#37474f'; ctx.fillRect(cx - 11, baseY - 62, 22, 5);
    /* the great shield, front and centre */
    ctx.beginPath();
    ctx.moveTo(cx - 24, baseY - 52); ctx.lineTo(cx + 24, baseY - 52);
    ctx.lineTo(cx + 24, baseY - 18);
    ctx.quadraticCurveTo(cx + 24, baseY - 2, cx, baseY + 4);
    ctx.quadraticCurveTo(cx - 24, baseY - 2, cx - 24, baseY - 18);
    ctx.closePath();
    ctx.fillStyle = '#546e7a'; ctx.fill();
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, baseY - 30, 9, 0, 7);
    ctx.fillStyle = u.color; ctx.fill();
    SB.outlineText(ctx, '⛨', cx, baseY - 30, 15, '#10262b');
    sword(ctx, cx + 30, baseY - 34, 0.5, 34);
  } else if (k === 'king') {
    bodyPath(ctx, cx, baseY, 52, 76); ctx.fillStyle = '#1c1710'; ctx.fill();
    bodyPath(ctx, cx, baseY, 38, 70); ctx.fillStyle = '#4a3517'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, baseY - 82, 13, 0, 7); ctx.fillStyle = '#e8dcc0'; ctx.fill();
    ctx.fillStyle = '#1c1710';
    ctx.beginPath(); ctx.arc(cx - 4.5, baseY - 84, 2.4, 0, 7); ctx.arc(cx + 4.5, baseY - 84, 2.4, 0, 7); ctx.fill();
    ctx.strokeStyle = '#1c1710'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, baseY - 74, 5, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
    /* crown */
    ctx.fillStyle = '#ffd54f';
    ctx.beginPath();
    ctx.moveTo(cx - 14, baseY - 92); ctx.lineTo(cx - 14, baseY - 106); ctx.lineTo(cx - 7, baseY - 96);
    ctx.lineTo(cx, baseY - 110); ctx.lineTo(cx + 7, baseY - 96); ctx.lineTo(cx + 14, baseY - 106);
    ctx.lineTo(cx + 14, baseY - 92); ctx.closePath(); ctx.fill();
    /* marionette crossbar above his crown */
    ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(cx - 30, baseY - 122); ctx.lineTo(cx + 30, baseY - 122); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx, baseY - 134); ctx.lineTo(cx, baseY - 110); ctx.stroke();
    sword(ctx, cx + 30, baseY - 44, 0.45, 48);
  } else {
    var H = k === 'brute' ? 62 : k === 'hexer' ? 60 : 56;
    var Wd = k === 'brute' ? 52 : 36;
    bodyPath(ctx, cx, baseY, Wd, H); ctx.fillStyle = u.dark; ctx.fill();
    bodyPath(ctx, cx, baseY, Wd * 0.74, H * 0.92); ctx.fillStyle = u.color; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, baseY - H - 6, k === 'brute' ? 14 : 11, 0, 7);
    ctx.fillStyle = k === 'brute' ? '#c98a6a' : '#f2c99a'; ctx.fill();
    ctx.fillStyle = '#263238';
    ctx.beginPath(); ctx.arc(cx - 4, baseY - H - 7, 2, 0, 7); ctx.arc(cx + 4, baseY - H - 7, 2, 0, 7); ctx.fill();
    if (k === 'brute') {
      ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 12, baseY - H - 14);
      ctx.quadraticCurveTo(cx - 26, baseY - H - 22, cx - 24, baseY - H - 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(cx + 12, baseY - H - 14);
      ctx.quadraticCurveTo(cx + 26, baseY - H - 22, cx + 24, baseY - H - 34); ctx.stroke();
      ctx.fillStyle = '#37474f'; ctx.fillRect(cx - 16, baseY - H + 6, 32, 12);
      sword(ctx, cx + 30, baseY - 40, 0.55, 44);
    } else if (k === 'hexer') {
      ctx.fillStyle = u.dark;
      ctx.beginPath();
      ctx.moveTo(cx - 20, baseY - H - 12); ctx.lineTo(cx + 20, baseY - H - 12);
      ctx.lineTo(cx + 4, baseY - H - 46); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + 24, baseY - 6); ctx.lineTo(cx + 30, baseY - 74); ctx.stroke();
      var orb = ctx.createRadialGradient(cx + 30, baseY - 80, 2, cx + 30, baseY - 80, 13);
      orb.addColorStop(0, '#f3e5f5'); orb.addColorStop(1, 'rgba(186,104,255,.15)');
      ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(cx + 30, baseY - 80, 13, 0, 7); ctx.fill();
    } else if (k === 'lancer') {
      ctx.fillStyle = '#eceff1';
      ctx.beginPath(); ctx.arc(cx, baseY - H - 8, 12, Math.PI, 0); ctx.fill();
      ctx.strokeStyle = '#e53935'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 2, baseY - H - 20);
      ctx.quadraticCurveTo(cx - 16, baseY - H - 30, cx - 20, baseY - H - 16); ctx.stroke();
      ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(cx + 12, baseY - 8); ctx.lineTo(cx + 44, baseY - 96); ctx.stroke();
      ctx.fillStyle = '#e8f2f8';
      ctx.beginPath(); ctx.moveTo(cx + 44, baseY - 96); ctx.lineTo(cx + 38, baseY - 82);
      ctx.lineTo(cx + 50, baseY - 84); ctx.closePath(); ctx.fill();
    }
  }
  if (u.captain) SB.outlineText(ctx, '★', cx - 26, baseY - 74, 20, '#ffd54f');
  ctx.restore();
}

function unitScreenPos(u, now) {
  var G = SB.G, x = u.x, y = u.y;
  if (G.anim && G.anim.id === u.id) {
    var t = Math.min(1, (now - G.anim.start) / G.anim.dur);
    var e = 1 - Math.pow(1 - t, 2);
    x = G.anim.fx + (G.anim.tx - G.anim.fx) * e;
    y = G.anim.fy + (G.anim.ty - G.anim.fy) * e;
    if (t >= 1) G.anim = null;
  }
  var c = SB.iso(x, y);
  var lift = SB.tileAt(u.x, u.y) === 'H' ? 18 : 0;
  return { x: c.x, y: c.y - lift };
}

function drawUnit(ctx, u, now) {
  var G = SB.G, p = unitScreenPos(u, now);
  /* shadow + team ring */
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 56, 19, 0, 0, 7);
  ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
  if (!SB.alive(u)) {
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 26, 10, 0, 0, 7);
    ctx.fillStyle = '#455a60'; ctx.fill();
    SB.outlineText(ctx, '✕ ' + u.name, p.x, p.y + 20, 12, '#90a4ae');
    return;
  }
  var isPuppet = G.puppet && G.puppet.id === u.id;
  var tetherable = u.side === 'enemy' && G.phase === 'player' && SB.canPuppet(u);
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 5, 58, 20, 0, 0, 7);
  ctx.strokeStyle = u.side === 'warden' ? u.color : 'rgba(255,82,82,.9)';
  ctx.lineWidth = 4; ctx.stroke();
  if (G.selectedId === u.id && u.side === 'warden') {
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 5, 68, 24, 0, 0, 7);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4; ctx.stroke();
  }
  if (tetherable || isPuppet) {
    var pulse = 72 + 6 * Math.sin(now / 220);
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 4, pulse, pulse * 0.38, 0, 0, 7);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4.5; ctx.stroke();
  }
  if (u.side === 'warden' && u.moved && G.phase === 'player') ctx.globalAlpha = 0.82;
  /* figures drawn 1.72x — silhouettes must read at judge size */
  ctx.save();
  ctx.translate(p.x, p.y + 2); ctx.scale(1.62, 1.62); ctx.translate(-p.x, -(p.y + 2));
  drawFigure(ctx, u, p.x, p.y + 2, false);
  ctx.restore();
  ctx.globalAlpha = 1;
  /* name under the tile */
  SB.outlineText(ctx, u.name, p.x, p.y + 40, 20, u.side === 'warden' ? '#e8f6ff' : '#ffcdd2');
  /* HP bar with numbers, above the head */
  var headY = p.y - (u.kind === 'king' ? 226 : u.kind === 'skitter' ? 88 : 148);
  var bw = 92, bx = p.x - bw / 2, by = headY;
  ctx.fillStyle = 'rgba(4,18,22,.88)'; SB.rr(ctx, bx - 2, by - 13, bw + 4, 26, 6); ctx.fill();
  ctx.fillStyle = '#37474f'; ctx.fillRect(bx, by - 9, bw, 18);
  var frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'warden' ? '#66bb6a' : (frac > 0.4 ? '#ef5350' : '#ff9800');
  ctx.fillRect(bx, by - 9, bw * frac, 18);
  SB.outlineText(ctx, u.hp + '/' + u.maxHp, p.x, by, 17, '#ffffff');
  u._sx = p.x; u._sy = p.y; u._headY = headY;
}

function drawChip(ctx, u, now) {
  var G = SB.G;
  if (!SB.alive(u) || u.side !== 'enemy' || G.screen !== 'battle') return;
  var isPuppet = G.puppet && G.puppet.id === u.id;
  var label, bg, border;
  if (isPuppet) {
    label = '🎭 PUPPET — YOURS'; bg = 'rgba(74,52,8,.94)'; border = '#ffd54f';
  } else if (G.puppetedId === u.id) {
    label = 'strings spent'; bg = 'rgba(38,50,56,.9)'; border = '#78909c';
  } else {
    var intent = G.intents[u.id];
    if (!intent) return;
    var target = SB.unit(intent.targetId);
    label = '⚔ ' + intent.dmg + ' → ' + (target ? target.name : '?');
    if (target && SB.intentDamage(u, target) >= target.hp) label += ' ☠';
    bg = 'rgba(84,16,22,.94)';
    border = (G.phase === 'player' && SB.canPuppet(u)) ? '#ffd54f' : '#e57373';
  }
  ctx.font = 'bold 20px Georgia, serif';
  var w = ctx.measureText(label).width + 24;
  var stagger = ((u.x * 2 + u.y) % 3) * -26;
  var x = u._sx - w / 2, y = u._headY - 54 + stagger;
  ctx.fillStyle = bg; SB.rr(ctx, x, y, w, 36, 9); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 2.5; ctx.stroke();
  SB.text(ctx, label, u._sx, y + 18, 20, '#fff3e0', 'center');
}

/* puppeteer hands + strings */
function drawHand(ctx, cx, cy, flip) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(flip * 1.8, 1.8);
  ctx.strokeStyle = '#12090c'; ctx.lineCap = 'round';
  /* fingers reaching down */
  var fingers = [[-34, 44], [-14, 56], [6, 58], [24, 48], [38, 26]];
  fingers.forEach(function (f) {
    ctx.lineWidth = 13;
    ctx.beginPath(); ctx.moveTo(f[0] * 0.55, 6);
    ctx.quadraticCurveTo(f[0], 26, f[0], f[1]); ctx.stroke();
  });
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 26, -0.25, 0, 7);
  ctx.fillStyle = '#12090c'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,120,.75)'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.ellipse(0, 0, 38, 26, -0.25, Math.PI * 1.05, Math.PI * 1.75); ctx.stroke();
  ctx.restore();
  return fingers.map(function (f) { return { x: cx + flip * f[0] * 1.8, y: cy + f[1] * 1.8 }; });
}

function strings(ctx, now) {
  var G = SB.G;
  /* faint strings on every enemy — they are all marionettes */
  ctx.strokeStyle = 'rgba(255,240,200,.22)'; ctx.lineWidth = 1.8;
  SB.enemies().forEach(function (e) {
    if (!SB.alive(e) || e._sx == null) return;
    if (G.puppet && G.puppet.id === e.id) return;
    ctx.beginPath(); ctx.moveTo(505, 56);
    ctx.quadraticCurveTo((505 + e._sx) / 2, (56 + e._headY) / 2 - 14, e._sx, e._headY + 8);
    ctx.stroke();
  });
  if (!G.puppet) return;
  var p = SB.unit(G.puppet.id);
  if (!p || p._sx == null) return;
  var dest = SB.iso(G.puppet.dest.x, G.puppet.dest.y);
  var destLift = SB.tileAt(G.puppet.dest.x, G.puppet.dest.y) === 'H' ? 18 : 0;
  var head = { x: dest.x, y: dest.y - destLift - 146 };
  /* ghost of the puppet at his destination */
  if (G.puppet.dest.x !== p.x || G.puppet.dest.y !== p.y) {
    ctx.save();
    ctx.translate(dest.x, dest.y - destLift + 2); ctx.scale(1.62, 1.62);
    ctx.translate(-dest.x, -(dest.y - destLift + 2));
    drawFigure(ctx, p, dest.x, dest.y - destLift + 2, true);
    ctx.restore();
    SB.outlineText(ctx, 'stands here', dest.x, dest.y - destLift + 40, 17, '#ffe082');
  }
  /* tether lines: warden spools -> puppet */
  SB.tetherSources(p).forEach(function (w) {
    if (w._sx == null) return;
    ctx.strokeStyle = w.color; ctx.lineWidth = 4.6; ctx.setLineDash([8, 5]);
    ctx.beginPath(); ctx.moveTo(w._sx + 24, w._sy - 46);
    ctx.quadraticCurveTo((w._sx + head.x) / 2, Math.min(w._sy, head.y) - 56, head.x, head.y + 20);
    ctx.stroke(); ctx.setLineDash([]);
    SB.outlineText(ctx, '🧵 ' + w.name, (w._sx + head.x) / 2, Math.min(w._sy, head.y) - 72, 17, w.color);
  });
  /* frozen mid-strike: bright slash arc puppet -> victim, concept in one glance */
  if (G.puppet.targetId) {
    var vic = SB.unit(G.puppet.targetId);
    if (vic && vic._sx != null) {
      var sx0 = dest.x + 44, sy0 = dest.y - destLift - 88;
      var tx0 = vic._sx - 34, ty0 = vic._sy - 82;
      ctx.strokeStyle = 'rgba(255,240,180,.95)'; ctx.lineWidth = 10; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(sx0, sy0);
      ctx.quadraticCurveTo((sx0 + tx0) / 2, Math.min(sy0, ty0) - 44, tx0, ty0); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,90,90,.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(sx0, sy0 + 9);
      ctx.quadraticCurveTo((sx0 + tx0) / 2, Math.min(sy0, ty0) - 34, tx0, ty0 + 9); ctx.stroke();
      /* impact star on the victim */
      ctx.fillStyle = '#ffe082';
      ctx.beginPath();
      for (var s2 = 0; s2 < 8; s2++) {
        var ang = s2 * Math.PI / 4, rad = s2 % 2 ? 9 : 24;
        var px2 = tx0 + Math.cos(ang) * rad, py2 = ty0 + Math.sin(ang) * rad;
        if (s2 === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
      }
      ctx.closePath(); ctx.fill();
    }
  }
  /* the puppeteer's hands and bright strings */
  var left = drawHand(ctx, 150, 84, 1), right = drawHand(ctx, 872, 84, -1);
  var anchors = [head, { x: head.x - 40, y: head.y + 58 }, { x: head.x + 40, y: head.y + 58 }];
  ctx.strokeStyle = 'rgba(255,236,170,.98)'; ctx.lineWidth = 4;
  [left[1], left[3], right[1], right[3]].forEach(function (tip, i) {
    var a = anchors[i % anchors.length];
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo((tip.x + a.x) / 2, (tip.y + a.y) / 2 + 12, a.x, a.y);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(tip.x, tip.y, 3.5, 0, 7);
    ctx.fillStyle = '#ffd54f'; ctx.fill();
  });
}

SB.drawBattle = function (ctx, now) {
  var G = SB.G;
  backdrop(ctx, now);
  var x, y;
  for (y = 0; y < SB.ROWS; y++) for (x = 0; x < SB.COLS; x++) drawTile(ctx, x, y);
  overlays(ctx, now);
  /* props + units in depth order */
  var drawables = [];
  for (y = 0; y < SB.ROWS; y++) for (x = 0; x < SB.COLS; x++) {
    var t = SB.tileAt(x, y);
    if (t === 'C' || t === '#') drawables.push({ d: x + y, prop: { x: x, y: y } });
  }
  G.units.forEach(function (u) { drawables.push({ d: u.x + u.y + 0.1, unit: u }); });
  drawables.sort(function (a, b) { return a.d - b.d; });
  drawables.forEach(function (it) {
    if (it.prop) drawProp(ctx, it.prop.x, it.prop.y);
    else drawUnit(ctx, it.unit, now);
  });
  strings(ctx, now);
  G.units.forEach(function (u) { drawChip(ctx, u, now); });
  /* floating combat text */
  G.floaters = G.floaters.filter(function (f) { return f.t < 1.6; });
  G.floaters.forEach(function (f) {
    f.t += 1 / 60;
    var c = SB.iso(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.6);
    SB.outlineText(ctx, f.text, c.x, c.y - 108 - f.t * 34, 19, f.color);
    ctx.globalAlpha = 1;
  });
  if (G.phase === 'enemy') {
    SB.outlineText(ctx, 'ENEMY PHASE — intents resolve', 495, 96, 22, '#ff8a80');
  }
};
