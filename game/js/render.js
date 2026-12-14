'use strict';
/* STRINGBOUND render: the painted stage — warm theatre, chunky illustrated
   figures with faces and big weapons, glowing marionette strings as the hero
   visual, compact intent badges. HUD panels live in hud.js. */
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
  ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(26,10,4,.92)';
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
};

/* saturated stage palette per kind (data colors are pastel; paint bolder) */
var PAL = {
  mira:    { main: '#8b5cf6', dark: '#5b21b6', light: '#c4b5fd', skin: '#ffd9b3', hair: '#3b1d5e' },
  bram:    { main: '#f59e0b', dark: '#92400e', light: '#fcd34d', skin: '#f2b183', hair: '#6d3b16' },
  sella:   { main: '#06b6d4', dark: '#155e75', light: '#67e8f9', skin: '#ffe0bd', hair: '#0e3a4a' },
  odric:   { main: '#22c55e', dark: '#166534', light: '#86efac', skin: '#e8b08a', hair: '#d8d3c3' },
  brute:   { main: '#ef4444', dark: '#7f1d1d', light: '#fca5a5', skin: '#e09a6c', hair: '#2b1408' },
  hexer:   { main: '#a855f7', dark: '#581c87', light: '#d8b4fe', skin: '#f2c9e0', hair: '#1e1033' },
  lancer:  { main: '#cbd5e1', dark: '#475569', light: '#f8fafc', skin: '#ffd9b3', hair: '#7c2d12' },
  shield:  { main: '#3b82f6', dark: '#1e3a8a', light: '#93c5fd', skin: '#f2b183', hair: '#1c1917' },
  skitter: { main: '#84cc16', dark: '#3f6212', light: '#bef264', skin: '#d9f99d', hair: '#365314' },
  king:    { main: '#f59e0b', dark: '#451a03', light: '#fde68a', skin: '#efe3c8', hair: '#171310' }
};
var INK = '#241209';
var FIG = 1.72; /* figure scale: ~145px tall on the 1280 frame */

var dust = [];
(function () {
  var s = 12345;
  for (var i = 0; i < 110; i++) {
    s = (s * 16807) % 2147483647;
    dust.push({ x: (s % 960) + 20, y: 70 + (s >> 4) % 640, r: 1 + (s >> 8) % 2 });
  }
})();

function diamond(ctx, cx, cy, w, h) {
  ctx.beginPath();
  ctx.moveTo(cx, cy - h / 2); ctx.lineTo(cx + w / 2, cy);
  ctx.lineTo(cx, cy + h / 2); ctx.lineTo(cx - w / 2, cy);
  ctx.closePath();
}
function circ(ctx, x, y, r, fill, lw) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, 7);
  ctx.fillStyle = fill; ctx.fill();
  if (lw !== 0) { ctx.strokeStyle = INK; ctx.lineWidth = lw || 3; ctx.stroke(); }
}
function ell(ctx, x, y, rx, ry, fill, lw) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7);
  ctx.fillStyle = fill; ctx.fill();
  if (lw !== 0) { ctx.strokeStyle = INK; ctx.lineWidth = lw || 3; ctx.stroke(); }
}
function poly(ctx, pts, fill, lw) {
  ctx.beginPath();
  pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  if (lw !== 0) { ctx.strokeStyle = INK; ctx.lineWidth = lw || 3; ctx.lineJoin = 'round'; ctx.stroke(); }
}
/* chunky outlined limb through points */
function limb(ctx, pts, w, color) {
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  [ [w + 5, INK], [w, color] ].forEach(function (pass) {
    ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0];
    ctx.beginPath();
    pts.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.stroke();
  });
}
function line(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color; ctx.lineWidth = w; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
}

/* ---- the warm theatre --------------------------------------------------- */
function backdrop(ctx, now) {
  var g = ctx.createLinearGradient(0, 0, 0, SB.H);
  g.addColorStop(0, '#3d1d2e'); g.addColorStop(0.45, '#5a2a33'); g.addColorStop(1, '#2a140f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, SB.W, SB.H);
  /* arched back-wall panels with gold trim */
  for (var px = 84; px < 1000; px += 128) {
    ctx.fillStyle = 'rgba(255,190,110,.10)'; ctx.fillRect(px, 92, 112, 300);
    ctx.strokeStyle = 'rgba(255,205,120,.35)'; ctx.lineWidth = 2.5;
    ctx.strokeRect(px, 92, 112, 300);
    ctx.beginPath(); ctx.arc(px + 56, 150, 34, Math.PI, 0); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + 56, 150, 22, Math.PI, 0);
    ctx.strokeStyle = 'rgba(255,205,120,.20)'; ctx.stroke();
  }
  /* hanging banners: crimson / teal with gold emblems */
  var banners = [ [150, '#9f1d35', '★'], [404, '#0f766e', '⚔'], [660, '#9f1d35', '🎭'], [900, '#0f766e', '★'] ];
  banners.forEach(function (bn) {
    var bx = bn[0];
    line(ctx, bx + 34, 56, bx + 34, 84, 3, '#d9a441');
    poly(ctx, [[bx, 84], [bx + 68, 84], [bx + 68, 196], [bx + 34, 172], [bx, 196]], bn[1], 3);
    ctx.fillStyle = 'rgba(255,255,255,.14)'; ctx.fillRect(bx + 6, 90, 12, 96);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3;
    ctx.strokeRect(bx + 7, 91, 54, 88);
    SB.outlineText(ctx, bn[2], bx + 34, 132, 30, '#ffe082');
  });
  /* wooden stage floor: warm planks, perspective seams, spotlight pools */
  var fg = ctx.createLinearGradient(0, 380, 0, SB.H);
  fg.addColorStop(0, '#7a4a26'); fg.addColorStop(1, '#4a2a14');
  ctx.fillStyle = fg; ctx.fillRect(0, 380, SB.W, SB.H - 380);
  for (var fy = 404; fy < SB.H; fy += 36) {
    line(ctx, 0, fy, SB.W, fy, 3, 'rgba(40,18,6,.55)');
    line(ctx, 0, fy + 3, SB.W, fy + 3, 1.5, 'rgba(255,205,140,.28)');
  }
  for (var fx = -260; fx < SB.W + 260; fx += 150) {
    line(ctx, 500 + (fx - 500) * 0.42, 380, fx, SB.H, 2.5, 'rgba(40,18,6,.4)');
  }
  [ [300, 560, 240], [640, 470, 300], [880, 620, 220] ].forEach(function (pool) {
    var pg = ctx.createRadialGradient(pool[0], pool[1], 10, pool[0], pool[1], pool[2]);
    pg.addColorStop(0, 'rgba(255,220,150,.34)'); pg.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = pg;
    ctx.beginPath(); ctx.ellipse(pool[0], pool[1], pool[2], pool[2] * 0.42, 0, 0, 7); ctx.fill();
  });
  /* big warm spotlight wash from the rafters */
  var cone = ctx.createRadialGradient(505, 60, 50, 505, 430, 820);
  cone.addColorStop(0, 'rgba(255,214,140,.40)');
  cone.addColorStop(0.55, 'rgba(255,180,90,.15)');
  cone.addColorStop(1, 'rgba(255,180,90,0)');
  ctx.fillStyle = cone; ctx.fillRect(0, 56, SB.W, SB.H - 56);
  /* scalloped valance across the top of the stage */
  for (var vx = 40; vx < 1010; vx += 62) {
    ctx.beginPath(); ctx.arc(vx + 31, 58, 33, 0, Math.PI);
    ctx.fillStyle = (vx / 62) % 2 ? '#8e1f38' : '#a82644'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.beginPath(); ctx.arc(vx + 31, 58, 26, 0.15, Math.PI - 0.15);
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();
    circ(ctx, vx + 31, 88, 4, '#ffd54f', 1.5);
  }
  /* heavy folded curtains cropped by both frame edges, gold tiebacks */
  [0, SB.W - 66].forEach(function (x0) {
    for (var i = 0; i < 6; i++) {
      var cg = ctx.createLinearGradient(x0 + i * 11, 0, x0 + i * 11 + 11, 0);
      cg.addColorStop(0, '#5e1224'); cg.addColorStop(0.5, '#b02a48'); cg.addColorStop(1, '#5e1224');
      ctx.fillStyle = cg; ctx.fillRect(x0 + i * 11, 56, 11, SB.H - 56);
    }
    ctx.fillStyle = '#f2c14e';
    ctx.fillRect(x0 === 0 ? 62 : x0, 56, 4, SB.H - 56);
    ell(ctx, x0 === 0 ? 52 : x0 + 14, 470, 13, 22, '#f2c14e', 2.5);
  });
  /* footlights + audience silhouettes along the bottom edge */
  for (var fl = 110; fl < 1000; fl += 96) {
    var lg = ctx.createRadialGradient(fl, 714, 2, fl, 714, 36);
    lg.addColorStop(0, 'rgba(255,228,160,.9)'); lg.addColorStop(1, 'rgba(255,190,90,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(fl, 714, 36, 0, 7); ctx.fill();
    circ(ctx, fl, 714, 5.5, '#fff3c4', 1.5);
  }
  for (var ax = 58, ai = 0; ax < 1020; ax += 52, ai++) {
    var ay = 744 + (ai % 3) * 7, ar = 19 + (ai % 4) * 3;
    ctx.beginPath(); ctx.arc(ax, ay, ar, 0, 7);
    ctx.fillStyle = '#1d0d16'; ctx.fill();
    ctx.beginPath(); ctx.arc(ax, ay, ar, Math.PI * 1.08, Math.PI * 1.72);
    ctx.strokeStyle = 'rgba(255,205,140,.55)'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.fillStyle = '#ffe9b0';
  dust.forEach(function (d, i) {
    ctx.globalAlpha = 0.16 + 0.13 * Math.sin(now / 900 + i);
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, 7); ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function drawTile(ctx, x, y) {
  var t = SB.tileAt(x, y), c = SB.iso(x, y), b = SB.BOARD;
  var lift = t === 'H' ? 20 : 0;
  if (lift) { /* balcony side faces, warm wood */
    poly(ctx, [[c.x - b.tw / 2, c.y], [c.x, c.y + b.th / 2],
               [c.x, c.y + b.th / 2 - lift], [c.x - b.tw / 2, c.y - lift]], '#8a5a2e', 2.5);
    poly(ctx, [[c.x + b.tw / 2, c.y], [c.x, c.y + b.th / 2],
               [c.x, c.y + b.th / 2 - lift], [c.x + b.tw / 2, c.y - lift]], '#6e451f', 2.5);
    line(ctx, c.x - 44, c.y + 2, c.x - 44, c.y - lift + 12, 3, 'rgba(40,18,6,.5)');
    line(ctx, c.x + 44, c.y + 2, c.x + 44, c.y - lift + 12, 3, 'rgba(40,18,6,.5)');
  }
  diamond(ctx, c.x, c.y - lift, b.tw, b.th);
  var base = (x + y) % 2 ? '#1f7a7d' : '#c98a45'; /* painted teal / honey checker */
  if (t === 'H') base = '#e0aa4a';
  if (t === 'S') base = '#f2c14e';
  if (t === 'T') base = '#4a2436';
  if (t === 'C') base = '#8e2f45';
  if (t === '#') base = '#9a6a38';
  ctx.fillStyle = base; ctx.fill();
  ctx.strokeStyle = 'rgba(36,18,9,.85)'; ctx.lineWidth = 3; ctx.stroke();
  /* plank seams + bevel highlight, clipped to the diamond */
  ctx.save();
  diamond(ctx, c.x, c.y - lift, b.tw - 4, b.th - 3); ctx.clip();
  ctx.strokeStyle = 'rgba(36,18,9,.28)'; ctx.lineWidth = 2;
  for (var s = -2; s <= 2; s++) {
    ctx.beginPath();
    ctx.moveTo(c.x - b.tw / 2, c.y - lift + s * 16);
    ctx.lineTo(c.x + b.tw / 2, c.y - lift + s * 16 - 8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255,240,200,.20)';
  ctx.beginPath();
  ctx.moveTo(c.x, c.y - lift - b.th / 2); ctx.lineTo(c.x + b.tw / 2, c.y - lift);
  ctx.lineTo(c.x, c.y - lift); ctx.closePath(); ctx.fill();
  ctx.restore();
  diamond(ctx, c.x, c.y - lift, b.tw * 0.8, b.th * 0.8);
  ctx.strokeStyle = 'rgba(255,243,205,.4)'; ctx.lineWidth = 2; ctx.stroke();
  if (t === 'S') {
    var glow = ctx.createRadialGradient(c.x, c.y, 4, c.x, c.y, 66);
    glow.addColorStop(0, 'rgba(255,236,170,.75)'); glow.addColorStop(1, 'rgba(255,220,140,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(c.x, c.y, 66, 0, 7); ctx.fill();
    SB.outlineText(ctx, '★ +4', c.x, c.y + 26, 19, '#fff3c4');
  } else if (t === 'T') {
    diamond(ctx, c.x, c.y, b.tw * 0.64, b.th * 0.64);
    ctx.fillStyle = '#180a12'; ctx.fill();
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 3; ctx.stroke();
    line(ctx, c.x - 26, c.y - 8, c.x + 26, c.y + 8, 5, '#ef4444');
    line(ctx, c.x - 26, c.y + 8, c.x + 26, c.y - 8, 5, '#ef4444');
    SB.outlineText(ctx, 'TRAP', c.x, c.y + 30, 16, '#ffb74d');
  } else if (t === 'H') {
    SB.outlineText(ctx, 'HIGH +1', c.x, c.y - lift + 24, 16, '#fff3c4');
  }
}

/* chunky painted stage props, drawn in depth order with the units */
function drawProp(ctx, x, y) {
  var t = SB.tileAt(x, y), c = SB.iso(x, y);
  if (t === 'C') { /* curtain pillar with valance + tieback */
    for (var i = -2; i <= 2; i++) {
      var cg = ctx.createLinearGradient(c.x + i * 20 - 12, 0, c.x + i * 20 + 12, 0);
      cg.addColorStop(0, '#6d142c'); cg.addColorStop(0.5, '#c22e50'); cg.addColorStop(1, '#6d142c');
      ctx.beginPath();
      ctx.moveTo(c.x + i * 20 - 12, c.y + 14);
      ctx.quadraticCurveTo(c.x + i * 18, c.y - 56, c.x + i * 16 - 9, c.y - 108);
      ctx.lineTo(c.x + i * 16 + 11, c.y - 108);
      ctx.quadraticCurveTo(c.x + i * 18 + 12, c.y - 56, c.x + i * 20 + 12, c.y + 14);
      ctx.closePath(); ctx.fillStyle = cg; ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    }
    poly(ctx, [[c.x - 56, c.y - 122], [c.x + 56, c.y - 122], [c.x + 50, c.y - 100], [c.x - 50, c.y - 100]], '#7a1830', 3);
    for (var sc = -2; sc <= 2; sc++) {
      ctx.beginPath(); ctx.arc(c.x + sc * 21, c.y - 100, 11, 0, Math.PI);
      ctx.fillStyle = '#a82644'; ctx.fill(); ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 2.5; ctx.stroke();
    }
    ctx.strokeStyle = '#f2c14e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x - 50, c.y - 40);
    ctx.quadraticCurveTo(c.x, c.y - 18, c.x + 50, c.y - 40); ctx.stroke();
    circ(ctx, c.x, c.y - 26, 7, '#ffd54f', 2.5);
    SB.outlineText(ctx, 'COVER', c.x, c.y + 32, 16, '#ffd9e2');
  } else if (t === '#') { /* crate stack + barrel */
    poly(ctx, [[c.x - 44, c.y + 8], [c.x + 6, c.y + 8], [c.x + 6, c.y - 42], [c.x - 44, c.y - 42]], '#a9743c', 3);
    line(ctx, c.x - 44, c.y - 42, c.x + 6, c.y + 8, 4, '#5e3c1a');
    line(ctx, c.x + 6, c.y - 42, c.x - 44, c.y + 8, 4, '#5e3c1a');
    poly(ctx, [[c.x - 34, c.y - 42], [c.x + 2, c.y - 42], [c.x + 2, c.y - 72], [c.x - 34, c.y - 72]], '#c98a45', 3);
    line(ctx, c.x - 34, c.y - 57, c.x + 2, c.y - 57, 3.5, '#5e3c1a');
    ell(ctx, c.x + 34, c.y - 26, 24, 34, '#8a5a2e', 3);
    ell(ctx, c.x + 34, c.y - 58, 20, 8, '#c98a45', 3);
    ctx.strokeStyle = '#3f3f46'; ctx.lineWidth = 5;
    [-44, -14].forEach(function (oy) {
      ctx.beginPath(); ctx.ellipse(c.x + 34, c.y + oy, 24, 9, 0, 0.15, Math.PI - 0.15); ctx.stroke();
    });
  }
}

function overlays(ctx, now) {
  var G = SB.G, b = SB.BOARD;
  function fillTiles(tiles, fill, stroke) {
    tiles.forEach(function (t) {
      var c = SB.iso(t.x, t.y), lift = SB.tileAt(t.x, t.y) === 'H' ? 20 : 0;
      diamond(ctx, c.x, c.y - lift, b.tw - 6, b.th - 4);
      ctx.fillStyle = fill; ctx.fill();
      ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke();
    });
  }
  var sel = SB.unit(G.selectedId);
  if (G.phase === 'player' && sel && SB.alive(sel) && !G.busy) {
    var reach = [];
    for (var x = 0; x < SB.COLS; x++) for (var y = 0; y < SB.ROWS; y++) {
      if (Math.abs(x - sel.x) + Math.abs(y - sel.y) <= SB.tetherRange(sel)) reach.push({ x: x, y: y });
    }
    ctx.setLineDash([5, 6]);
    fillTiles(reach, 'rgba(196,181,253,.08)', 'rgba(221,200,255,.6)');
    ctx.setLineDash([]);
    if (!sel.moved) fillTiles(SB.moveTiles(sel, sel.move), 'rgba(103,232,249,.30)', 'rgba(190,245,255,.95)');
  }
  if (G.phase === 'puppetMove' && G.puppet) {
    var p = SB.unit(G.puppet.id);
    fillTiles(SB.moveTiles(p, SB.puppetMovePts(p)), 'rgba(216,180,254,.34)', 'rgba(233,213,255,.95)');
  }
  if (G.phase === 'puppetTarget' && G.puppet) {
    var pu = SB.unit(G.puppet.id), dest = G.puppet.dest;
    var dc = SB.iso(dest.x, dest.y);
    diamond(ctx, dc.x, dc.y, b.tw - 4, b.th - 2);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4; ctx.stroke();
    SB.enemies().forEach(function (e) {
      if (!SB.alive(e) || e.id === pu.id) return;
      if (Math.abs(e.x - dest.x) + Math.abs(e.y - dest.y) > pu.range) return;
      var c = SB.iso(e.x, e.y), lift = SB.tileAt(e.x, e.y) === 'H' ? 20 : 0;
      diamond(ctx, c.x, c.y - lift, b.tw - 6, b.th - 4);
      ctx.fillStyle = G.puppet.targetId === e.id ? 'rgba(255,60,60,.45)' : 'rgba(255,60,60,.22)';
      ctx.fill(); ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 3; ctx.stroke();
    });
  }
  var focus = G.hover || G.cursor;
  if (focus && G.screen === 'battle') {
    var fc = SB.iso(focus.x, focus.y), fl = SB.tileAt(focus.x, focus.y) === 'H' ? 20 : 0;
    diamond(ctx, fc.x, fc.y - fl, b.tw - 2, b.th - 1);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2.5; ctx.stroke();
  }
}

/* ---- chunky illustrated figures ------------------------------------------
   Local coords: feet at (cx, baseY), ~2.5 heads tall, thick ink outline,
   cel shading (base + shadow side + highlight), big weapons, real faces.
   pose: 'idle' | 'swing' (puppet mid-strike) | 'recoil' (victim)        */
function face(ctx, cx, cy, r, pal, mood) {
  /* eyes: white + pupil + glint */
  [-1, 1].forEach(function (s) {
    ell(ctx, cx + s * r * 0.36, cy - r * 0.08, r * 0.20, r * 0.24, '#ffffff', 2);
    circ(ctx, cx + s * r * 0.36, cy - r * 0.04, r * 0.11, '#1c1008', 0);
    circ(ctx, cx + s * r * 0.36 + 1.5, cy - r * 0.10, r * 0.045, '#ffffff', 0);
    /* brows: wardens gentle, enemies angled */
    var by = cy - r * 0.42, tilt = mood === 'kind' ? 1.5 : 4;
    line(ctx, cx + s * r * 0.16, by + (mood === 'kind' ? 0 : tilt),
         cx + s * r * 0.56, by - (mood === 'kind' ? tilt : 0), 3.2, pal.hair);
  });
  circ(ctx, cx, cy + r * 0.18, 2, 'rgba(160,90,50,.7)', 0); /* nose */
  ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = 2.8; ctx.lineCap = 'round';
  ctx.beginPath();
  if (mood === 'kind') ctx.arc(cx, cy + r * 0.34, r * 0.30, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (mood === 'hurt') { ctx.arc(cx, cy + r * 0.58, r * 0.22, 1.15 * Math.PI, 1.85 * Math.PI); }
  else { /* enemy grin with teeth */
    ctx.arc(cx, cy + r * 0.30, r * 0.34, 0.1 * Math.PI, 0.9 * Math.PI);
  }
  ctx.stroke();
  if (mood === 'grin') {
    line(ctx, cx - r * 0.3, cy + r * 0.44, cx + r * 0.3, cy + r * 0.44, 2, '#ffffff');
  }
  if (mood === 'kind') { /* blush */
    ell(ctx, cx - r * 0.58, cy + r * 0.30, r * 0.18, r * 0.11, 'rgba(244,114,182,.55)', 0);
    ell(ctx, cx + r * 0.58, cy + r * 0.30, r * 0.18, r * 0.11, 'rgba(244,114,182,.55)', 0);
  }
}

function bigSword(ctx, hx, hy, ang, len, wid, blade) {
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(ang);
  poly(ctx, [[-wid / 2, -8], [wid / 2, -8], [wid / 2, -len + 12], [0, -len], [-wid / 2, -len + 12]],
       blade || '#e8f2f8', 3);
  line(ctx, 0, -12, 0, -len + 14, 2.5, 'rgba(71,85,105,.8)');
  ctx.fillStyle = 'rgba(255,255,255,.65)';
  ctx.fillRect(-wid / 2 + 1.5, -len + 16, 3, len - 26);
  poly(ctx, [[-13, -10], [13, -10], [10, -2], [-10, -2]], '#f2c14e', 2.5); /* guard */
  poly(ctx, [[-3.5, -2], [3.5, -2], [3.5, 10], [-3.5, 10]], '#5e3c1a', 2.5); /* grip */
  circ(ctx, 0, 13, 5, '#f2c14e', 2.5);
  ctx.restore();
}

function drawFigure(ctx, u, cx, baseY, opts) {
  opts = opts || {};
  var pose = opts.pose || 'idle', k = u.kind, pal = PAL[k] || PAL.brute;
  var warden = u.side === 'warden';
  /* per-class bulk: Brute huge, Skitter small, Hexer tall, Bram broad */
  var dims = {
    mira: [19, 30, 15], bram: [24, 26, 15], sella: [17, 34, 14], odric: [21, 28, 15],
    brute: [27, 30, 16], hexer: [18, 36, 14], lancer: [20, 32, 14],
    shield: [21, 30, 14], skitter: [20, 14, 13], king: [24, 34, 16]
  }[k] || [20, 30, 14];
  var W = dims[0], legH = dims[1], headR = dims[2];
  var hipY = baseY - legH, shoY = hipY - 30;
  var headCY = shoY - headR - 3;
  if (k === 'skitter') { hipY = baseY - 16; shoY = hipY - 16; headCY = shoY - 8; }

  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  if (opts.flip) { ctx.translate(cx, 0); ctx.scale(-1, 1); ctx.translate(-cx, 0); }
  if (pose === 'swing') { ctx.translate(cx, baseY); ctx.rotate(0.10); ctx.translate(-cx, -baseY); }
  if (pose === 'recoil') { ctx.translate(cx, baseY); ctx.rotate(-0.13); ctx.translate(-cx, -baseY); }

  /* cape behind captains, King, Lancer, Mira */
  if (u.captain || k === 'king' || k === 'lancer' || k === 'mira') {
    var capeCol = k === 'king' ? '#7f1d1d' : k === 'mira' ? pal.dark : '#991b1b';
    poly(ctx, [[cx - W - 4, shoY + 4], [cx + W + 4, shoY + 4],
               [cx + W + 12, baseY - 2], [cx - W - 12, baseY - 2]], capeCol, 3);
    poly(ctx, [[cx + 2, shoY + 4], [cx + W + 4, shoY + 4],
               [cx + W + 12, baseY - 2], [cx + 4, baseY - 2]], 'rgba(0,0,0,.28)', 0);
  }
  /* back arm (left) — pose decides where the hand lands */
  var handL, handR;
  if (warden) { handL = [cx - 27, headCY - headR - 15]; handR = [cx + 27, headCY - headR - 15]; }
  else if (pose === 'swing') { handL = [cx - W - 14, shoY + 16]; handR = [cx + W + 16, shoY - 26]; }
  else if (pose === 'recoil') { handL = [cx - W - 12, shoY - 14]; handR = [cx + W + 12, shoY - 18]; }
  else { handL = [cx - W - 9, hipY - 4]; handR = [cx + W + 11, hipY - 8]; }
  if (k === 'shield') handL = [cx - 8, hipY - 12];
  if (k === 'skitter') { handL = [cx - 26, baseY - 6]; handR = [cx + 28, baseY - 22]; }

  limb(ctx, [[cx - W + 3, shoY + 7], [cx - W - 7, (shoY + handL[1]) / 2], handL], 11, pal.dark);
  circ(ctx, handL[0], handL[1], 6.5, pal.skin, 2.5);

  /* legs + chunky boots (Skitter gets insect legs) */
  if (k === 'skitter') {
    [-1, 1].forEach(function (s) {
      for (var l = 0; l < 3; l++) {
        limb(ctx, [[cx + s * 14, baseY - 18 + l * 4], [cx + s * 32, baseY - 22 + l * 6],
                   [cx + s * 38, baseY - 2]], 5, pal.dark);
      }
    });
  } else {
    var stride = pose === 'swing' ? 7 : 0;
    limb(ctx, [[cx - W * 0.45, hipY], [cx - W * 0.55 - stride, baseY - 8]], 12, pal.dark);
    limb(ctx, [[cx + W * 0.45, hipY], [cx + W * 0.55 + stride, baseY - 8]], 12, pal.dark);
    ell(ctx, cx - W * 0.55 - stride - 2, baseY - 3, 11, 6, '#3b2412', 2.5);
    ell(ctx, cx + W * 0.55 + stride + 2, baseY - 3, 11, 6, '#3b2412', 2.5);
  }

  /* torso: trapezoid with cel shadow + highlight, belt, trim */
  var torso = [[cx - W, shoY], [cx + W, shoY], [cx + W * 0.74, hipY + 4], [cx - W * 0.74, hipY + 4]];
  poly(ctx, torso, pal.main, 3.5);
  ctx.save();
  ctx.beginPath();
  torso.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
  ctx.closePath(); ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,.26)'; ctx.fillRect(cx + W * 0.25, shoY - 2, W, 40);
  ctx.fillStyle = 'rgba(255,255,255,.30)'; ctx.fillRect(cx - W + 3, shoY + 2, 7, 34);
  ctx.restore();
  /* chest plate / robe V + emblem */
  if (!warden && k !== 'skitter') {
    poly(ctx, [[cx - W * 0.62, shoY + 3], [cx + W * 0.62, shoY + 3],
               [cx + W * 0.4, shoY + 20], [cx - W * 0.4, shoY + 20]],
         k === 'lancer' || k === 'shield' ? '#e2e8f0' : pal.light, 2.5);
    circ(ctx, cx, shoY + 12, 6, '#f2c14e', 2.5);
  } else if (warden) {
    poly(ctx, [[cx - 9, shoY + 2], [cx + 9, shoY + 2], [cx, shoY + 18]], pal.light, 2.5);
    circ(ctx, cx, shoY + 9, 4.5, '#ffd54f', 2);
  }
  /* belt + buckle */
  ctx.fillStyle = '#4a2a14';
  ctx.fillRect(cx - W * 0.78, hipY - 7, W * 1.56, 9);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - W * 0.78, hipY - 7, W * 1.56, 9);
  poly(ctx, [[cx - 6, hipY - 7], [cx + 6, hipY - 7], [cx + 6, hipY + 2], [cx - 6, hipY + 2]], '#f2c14e', 2);
  /* shoulder pads */
  ell(ctx, cx - W + 1, shoY + 4, 11, 8, pal.dark, 3);
  ell(ctx, cx + W - 1, shoY + 4, 11, 8, pal.dark, 3);
  if (k === 'brute') { /* spiked pauldrons */
    poly(ctx, [[cx - W - 8, shoY - 2], [cx - W + 2, shoY - 14], [cx - W + 6, shoY]], '#cbd5e1', 2.5);
    poly(ctx, [[cx + W + 8, shoY - 2], [cx + W - 2, shoY - 14], [cx + W - 6, shoY]], '#cbd5e1', 2.5);
  }

  /* front arm (right) */
  limb(ctx, [[cx + W - 3, shoY + 7], [cx + W + 8, (shoY + handR[1]) / 2], handR], 11, pal.dark);
  circ(ctx, handR[0], handR[1], 6.5, pal.skin, 2.5);

  /* weapons — big and held visibly. Wardens: EMPTY hands + control bar. */
  if (warden) {
    var barY = headCY - headR - 17;
    line(ctx, cx - 36, barY, cx + 36, barY, 7, INK);
    line(ctx, cx - 36, barY, cx + 36, barY, 3.5, '#a9743c');
    line(ctx, cx, barY - 13, cx, barY + 13, 7, INK);
    line(ctx, cx, barY - 13, cx, barY + 13, 3.5, '#a9743c');
    [-36, -18, 18, 36].forEach(function (o) { circ(ctx, cx + o, barY, 4, '#ffd54f', 2); });
    circ(ctx, cx, barY - 15, 5, '#ffd54f', 2);
    /* short dangling strings with beads, ready to tie on */
    [-36, 36].forEach(function (o) {
      ctx.strokeStyle = 'rgba(255,243,205,.95)'; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.moveTo(cx + o, barY + 3);
      ctx.quadraticCurveTo(cx + o + (o < 0 ? -4 : 4), barY + 18, cx + o, barY + 30); ctx.stroke();
      circ(ctx, cx + o, barY + 32, 3.5, '#ffd54f', 1.8);
    });
  } else if (k === 'brute') {
    bigSword(ctx, handR[0], handR[1], pose === 'swing' ? 0.95 : 0.5, 62, 17, '#dbe7f0');
  } else if (k === 'king') {
    bigSword(ctx, handR[0], handR[1], pose === 'swing' ? 0.95 : 0.42, 58, 13, '#fde68a');
  } else if (k === 'shield') {
    bigSword(ctx, handR[0], handR[1], pose === 'swing' ? 0.95 : 0.55, 46, 11);
    /* tower shield front and centre */
    var sh = [[cx - 27, shoY - 4], [cx + 13, shoY - 4], [cx + 13, hipY + 12],
              [cx - 7, baseY - 1], [cx - 27, hipY + 12]];
    poly(ctx, sh, '#2563eb', 3.5);
    ctx.save();
    ctx.beginPath();
    sh.forEach(function (p, i) { if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.closePath(); ctx.clip();
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fillRect(cx - 2, shoY - 6, 18, 70);
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.fillRect(cx - 25, shoY - 4, 7, 66);
    ctx.restore();
    poly(ctx, [[cx - 27, shoY - 4], [cx + 13, shoY - 4], [cx + 13, shoY + 6], [cx - 27, shoY + 6]], '#f2c14e', 2.5);
    circ(ctx, cx - 7, shoY + 26, 11, '#f2c14e', 3);
    SB.outlineText(ctx, '⛨', cx - 7, shoY + 27, 15, '#1e3a8a');
  } else if (k === 'hexer') {
    line(ctx, handR[0] - 4, baseY - 2, handR[0] + 8, shoY - 34, 8, INK);
    line(ctx, handR[0] - 4, baseY - 2, handR[0] + 8, shoY - 34, 4.5, '#5e3c1a');
    var orb = ctx.createRadialGradient(handR[0] + 9, shoY - 42, 2, handR[0] + 9, shoY - 42, 17);
    orb.addColorStop(0, '#ffffff'); orb.addColorStop(0.4, '#e9d5ff'); orb.addColorStop(1, 'rgba(168,85,247,.25)');
    ctx.fillStyle = orb; ctx.beginPath(); ctx.arc(handR[0] + 9, shoY - 42, 17, 0, 7); ctx.fill();
    circ(ctx, handR[0] + 9, shoY - 42, 10, 'rgba(216,180,254,.9)', 2.5);
    SB.outlineText(ctx, '✦', handR[0] + 9, shoY - 42, 14, '#581c87');
  } else if (k === 'lancer') {
    var tipX = pose === 'swing' ? handR[0] + 58 : handR[0] + 34;
    var tipY = pose === 'swing' ? shoY - 6 : shoY - 62;
    line(ctx, handR[0] - 14, baseY - 4, tipX, tipY, 8, INK);
    line(ctx, handR[0] - 14, baseY - 4, tipX, tipY, 4.5, '#8a5a2e');
    poly(ctx, [[tipX, tipY - 4], [tipX - 16, tipY + 6], [tipX - 4, tipY + 14]], '#e8f2f8', 2.5);
    poly(ctx, [[tipX - 14, tipY + 8], [tipX - 26, tipY + 26], [tipX - 8, tipY + 20]], '#dc2626', 2);
  } else if (k === 'skitter') {
    bigSword(ctx, handR[0], handR[1], pose === 'swing' ? 1.1 : 0.8, 34, 9);
  }

  /* head + hair / helmet / hood per class */
  if (k === 'mira' || k === 'sella') { /* long hair behind shoulders */
    poly(ctx, [[cx - headR - 3, headCY - 4], [cx + headR + 3, headCY - 4],
               [cx + headR + 1, shoY + 20], [cx - headR - 1, shoY + 20]], pal.hair, 3);
  }
  circ(ctx, cx, headCY, headR, pal.skin, 3.5);
  ell(ctx, cx - headR - 1, headCY + 2, 4.5, 6, pal.skin, 2.5);
  ell(ctx, cx + headR + 1, headCY + 2, 4.5, 6, pal.skin, 2.5);
  face(ctx, cx, headCY, headR, pal, warden ? 'kind' : pose === 'recoil' ? 'hurt' : 'grin');

  if (k === 'mira') {
    ctx.beginPath(); ctx.arc(cx, headCY - 3, headR + 1, Math.PI * 1.02, Math.PI * 1.98);
    ctx.lineTo(cx + headR * 0.7, headCY - headR * 0.55);
    ctx.quadraticCurveTo(cx, headCY - headR * 1.05, cx - headR * 0.7, headCY - headR * 0.55);
    ctx.closePath(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    circ(ctx, cx, headCY - headR - 6, 8, pal.hair, 3); /* bun */
    circ(ctx, cx, headCY - headR * 0.72, 4.5, '#ffd54f', 2); /* circlet gem */
  } else if (k === 'bram') {
    ctx.beginPath(); ctx.arc(cx, headCY - 2, headR + 1, Math.PI, 0);
    ctx.quadraticCurveTo(cx, headCY - headR * 0.75, cx - headR - 1, headCY - 2);
    ctx.closePath(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, headCY + headR * 0.34, headR * 0.78, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.quadraticCurveTo(cx, headCY + headR * 1.15, cx - headR * 0.78, headCY + headR * 0.5);
    ctx.closePath(); ctx.fillStyle = pal.hair; ctx.fill(); ctx.stroke(); /* beard */
    ell(ctx, cx, headCY + headR * 0.52, 6, 3.5, pal.skin, 0); /* mouth gap in beard */
  } else if (k === 'sella') {
    poly(ctx, [[cx - headR - 5, headCY + 8], [cx - headR + 2, headCY - headR - 12],
               [cx + headR + 6, headCY - headR - 4], [cx + headR + 5, headCY + 8],
               [cx + headR * 0.55, headCY - headR * 0.5], [cx - headR * 0.55, headCY - headR * 0.5]],
         pal.dark, 3); /* pointed hood */
    circ(ctx, cx + headR + 4, headCY - headR - 6, 4.5, '#ffd54f', 2);
  } else if (k === 'odric') {
    ctx.beginPath(); ctx.arc(cx, headCY + headR * 0.4, headR * 0.8, 0.05 * Math.PI, 0.95 * Math.PI);
    ctx.quadraticCurveTo(cx, headCY + headR * 1.25, cx - headR * 0.8, headCY + headR * 0.55);
    ctx.closePath(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); /* white beard, bald head */
    ctx.strokeStyle = 'rgba(134,239,172,.95)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.ellipse(cx, headCY - headR - 7, 15, 5, 0, 0, 7); ctx.stroke(); /* halo */
  } else if (k === 'brute') {
    ctx.beginPath(); ctx.arc(cx, headCY - 2, headR + 1, Math.PI, 0);
    ctx.quadraticCurveTo(cx, headCY - headR * 0.7, cx - headR - 1, headCY - 2);
    ctx.closePath(); ctx.fillStyle = pal.hair; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    [-1, 1].forEach(function (s) { /* horns */
      ctx.strokeStyle = INK; ctx.lineWidth = 9; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + s * (headR - 2), headCY - headR * 0.6);
      ctx.quadraticCurveTo(cx + s * (headR + 13), headCY - headR - 4, cx + s * (headR + 10), headCY - headR - 16);
      ctx.stroke();
      ctx.strokeStyle = '#eceff1'; ctx.lineWidth = 5.5;
      ctx.beginPath(); ctx.moveTo(cx + s * (headR - 2), headCY - headR * 0.6);
      ctx.quadraticCurveTo(cx + s * (headR + 13), headCY - headR - 4, cx + s * (headR + 10), headCY - headR - 16);
      ctx.stroke();
    });
    poly(ctx, [[cx - 4, headCY + headR * 0.72], [cx, headCY + headR * 0.38], [cx + 4, headCY + headR * 0.72]],
         '#ffffff', 1.8); /* fang */
  } else if (k === 'hexer') {
    poly(ctx, [[cx - headR - 10, headCY - headR * 0.55], [cx + headR + 10, headCY - headR * 0.55],
               [cx + 6, headCY - headR - 38], [cx - 8, headCY - headR - 30]], pal.dark, 3.5); /* tall hat */
    ell(ctx, cx, headCY - headR * 0.55, headR + 11, 6, pal.dark, 3);
    poly(ctx, [[cx - headR - 4, headCY - headR * 0.78], [cx + headR + 4, headCY - headR * 0.78],
               [cx + headR + 2, headCY - headR * 0.55], [cx - headR - 2, headCY - headR * 0.55]], '#f2c14e', 2);
    SB.outlineText(ctx, '★', cx + 2, headCY - headR - 20, 17, '#ffe082');
  } else if (k === 'lancer' || k === 'shield') {
    ctx.beginPath(); ctx.arc(cx, headCY - 1, headR + 2.5, Math.PI * 0.95, Math.PI * 2.05);
    ctx.lineTo(cx + headR + 2, headCY + 3); ctx.lineTo(cx - headR - 2, headCY + 3);
    ctx.closePath(); ctx.fillStyle = '#cbd5e1'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); /* steel helmet */
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillRect(cx - headR * 0.62, headCY - headR - 1, 6, headR * 0.8);
    poly(ctx, [[cx - 3, headCY - headR * 0.3], [cx + 3, headCY - headR * 0.3],
               [cx + 3, headCY + headR * 0.42], [cx - 3, headCY + headR * 0.42]], '#94a3b8', 2); /* nose guard */
    if (k === 'lancer') { /* crimson plume */
      ctx.strokeStyle = INK; ctx.lineWidth = 11; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + 2, headCY - headR - 2);
      ctx.quadraticCurveTo(cx - 16, headCY - headR - 16, cx - 26, headCY - headR + 6); ctx.stroke();
      ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(cx + 2, headCY - headR - 2);
      ctx.quadraticCurveTo(cx - 16, headCY - headR - 16, cx - 26, headCY - headR + 6); ctx.stroke();
    }
  } else if (k === 'skitter') {
    [-1, 1].forEach(function (s) { /* antennae with glow tips */
      ctx.strokeStyle = INK; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx + s * 7, headCY - headR + 2);
      ctx.quadraticCurveTo(cx + s * 20, headCY - headR - 14, cx + s * 26, headCY - headR - 8); ctx.stroke();
      circ(ctx, cx + s * 27, headCY - headR - 8, 5, '#bef264', 2);
    });
    circ(ctx, cx, headCY - headR * 0.62, 5.5, '#dc2626', 2.5); /* third eye */
    poly(ctx, [[cx - 7, headCY + headR * 0.66], [cx - 3, headCY + headR * 0.34], [cx + 1, headCY + headR * 0.66]],
         '#ffffff', 1.8);
    poly(ctx, [[cx + 3, headCY + headR * 0.66], [cx + 7, headCY + headR * 0.34], [cx + 10, headCY + headR * 0.66]],
         '#ffffff', 1.8);
  } else if (k === 'king') {
    poly(ctx, [[cx - headR - 2, headCY - headR * 0.45], [cx - headR - 2, headCY - headR - 20],
               [cx - headR * 0.45, headCY - headR - 8], [cx, headCY - headR - 26],
               [cx + headR * 0.45, headCY - headR - 8], [cx + headR + 2, headCY - headR - 20],
               [cx + headR + 2, headCY - headR * 0.45]], '#f2c14e', 3); /* crown */
    circ(ctx, cx, headCY - headR * 0.62, 4.5, '#dc2626', 2);
    circ(ctx, cx - headR * 0.6, headCY - headR * 0.62, 3.5, '#2563eb', 1.8);
    circ(ctx, cx + headR * 0.6, headCY - headR * 0.62, 3.5, '#22c55e', 1.8);
    ctx.beginPath(); ctx.arc(cx, headCY + headR * 0.42, headR * 0.72, 0.1 * Math.PI, 0.9 * Math.PI);
    ctx.quadraticCurveTo(cx, headCY + headR * 1.3, cx - headR * 0.72, headCY + headR * 0.6);
    ctx.closePath(); ctx.fillStyle = '#e7e0cc'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke(); /* pale beard */
  }
  if (u.captain) SB.outlineText(ctx, '★', cx - W - 14, shoY - 6, 22, '#ffd54f');
  ctx.restore();
}

/* screen-space height of a figure, for HP bars / chips / string anchors */
function figTop(u) {
  var local = { mira: 104, bram: 98, sella: 108, odric: 100, brute: 102, hexer: 122,
                lancer: 104, shield: 98, skitter: 62, king: 116 }[u.kind] || 100;
  return local * FIG;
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
  var lift = SB.tileAt(u.x, u.y) === 'H' ? 20 : 0;
  return { x: c.x, y: c.y - lift };
}

function drawUnitAt(ctx, u, px, py, opts) {
  opts = opts || {};
  var scale = FIG * (opts.big || 1);
  ctx.save();
  ctx.translate(px, py + 2); ctx.scale(scale, scale); ctx.translate(-px, -(py + 2));
  drawFigure(ctx, u, px, py + 2, opts);
  ctx.restore();
}

function drawUnit(ctx, u, now) {
  var G = SB.G, p = unitScreenPos(u, now);
  var pal = PAL[u.kind] || PAL.brute;
  /* drop shadow + team ring */
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 8, 54, 18, 0, 0, 7);
  ctx.fillStyle = 'rgba(20,6,2,.45)'; ctx.fill();
  if (!SB.alive(u)) {
    ctx.beginPath(); ctx.ellipse(p.x, p.y, 30, 11, 0, 0, 7);
    ctx.fillStyle = '#57534e'; ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 2.5; ctx.stroke();
    SB.outlineText(ctx, '✕ ' + u.name, p.x, p.y + 22, 13, '#d6d3d1');
    u._sx = p.x; u._sy = p.y; u._headY = p.y - 30;
    return;
  }
  var isPuppet = G.puppet && G.puppet.id === u.id;
  var isVictim = G.puppet && G.puppet.targetId === u.id;
  var tetherable = u.side === 'enemy' && G.phase === 'player' && SB.canPuppet(u);
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 57, 19, 0, 0, 7);
  ctx.strokeStyle = u.side === 'warden' ? pal.main : '#ef4444';
  ctx.lineWidth = 5; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 57, 19, 0, 0, 7);
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.8; ctx.stroke();
  if (G.selectedId === u.id && u.side === 'warden') {
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 6, 68, 23, 0, 0, 7);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 4.5; ctx.stroke();
  }
  if (tetherable || isPuppet) {
    var pulse = 70 + 6 * Math.sin(now / 220);
    ctx.beginPath(); ctx.ellipse(p.x, p.y + 5, pulse, pulse * 0.38, 0, 0, 7);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.stroke();
  }
  /* the puppet himself is drawn at his destination, mid-swing (see strings);
     his origin tile keeps only a faint ghost so the preview reads clearly */
  var ghostOrigin = isPuppet && G.puppet.targetId &&
    (G.puppet.dest.x !== u.x || G.puppet.dest.y !== u.y);
  var alpha = ghostOrigin ? 0.32 : (u.side === 'warden' && u.moved && G.phase === 'player' ? 0.85 : 1);
  drawUnitAt(ctx, u, p.x, p.y, {
    alpha: alpha,
    pose: isVictim ? 'recoil' : (isPuppet && G.puppet.targetId && !ghostOrigin ? 'swing' : 'idle')
  });
  /* name pill below the feet */
  ctx.font = 'bold 17px Georgia, serif';
  var nw = ctx.measureText(u.name).width + 18;
  ctx.fillStyle = 'rgba(26,10,4,.82)';
  SB.rr(ctx, p.x - nw / 2, p.y + 26, nw, 24, 8); ctx.fill();
  ctx.strokeStyle = u.side === 'warden' ? pal.light : '#fca5a5'; ctx.lineWidth = 1.8; ctx.stroke();
  SB.text(ctx, u.name, p.x, p.y + 38, 17, '#fff8e1', 'center');
  /* HP bar with numbers, clean above the head */
  var headY = p.y - figTop(u) - 16;
  var bw = 78, bx = p.x - bw / 2, by = headY;
  ctx.fillStyle = 'rgba(26,10,4,.88)'; SB.rr(ctx, bx - 2, by - 12, bw + 4, 24, 6); ctx.fill();
  ctx.fillStyle = '#44403c'; ctx.fillRect(bx, by - 8, bw, 16);
  var frac = Math.max(0, u.hp / u.maxHp);
  ctx.fillStyle = u.side === 'warden' ? '#4ade80' : (frac > 0.4 ? '#f87171' : '#fb923c');
  ctx.fillRect(bx, by - 8, bw * frac, 16);
  ctx.strokeStyle = 'rgba(255,243,205,.5)'; ctx.lineWidth = 1.5;
  ctx.strokeRect(bx, by - 8, bw, 16);
  SB.outlineText(ctx, u.hp + '/' + u.maxHp, p.x, by, 15.5, '#ffffff');
  u._sx = p.x; u._sy = p.y; u._headY = headY;
}

/* compact intent badge, offset up-right so it never covers a face */
function drawChip(ctx, u, now) {
  var G = SB.G;
  if (!SB.alive(u) || u.side !== 'enemy' || G.screen !== 'battle' || u._sx == null) return;
  var isPuppet = G.puppet && G.puppet.id === u.id;
  var label, bg, border, size = 16.5;
  if (isPuppet) {
    label = '🎭 YOURS ⚔' + u.dmg; bg = 'rgba(120,72,4,.96)'; border = '#ffd54f'; size = 17.5;
  } else if (G.puppetedId === u.id) {
    label = 'strings spent'; bg = 'rgba(68,64,60,.92)'; border = '#a8a29e'; size = 14;
  } else {
    var intent = G.intents[u.id];
    if (!intent) return;
    var target = SB.unit(intent.targetId);
    label = '⚔' + intent.dmg + '→' + (target ? target.name : '?');
    if (target && SB.intentDamage(u, target) >= target.hp) label += ' ☠';
    bg = 'rgba(127,29,29,.95)';
    border = (G.phase === 'player' && SB.canPuppet(u)) ? '#ffd54f' : '#fca5a5';
  }
  ctx.font = 'bold ' + size + 'px Georgia, serif';
  var w = ctx.measureText(label).width + 20, h = 30;
  var x = u._sx + 34, y = u._headY - 44;
  if (isPuppet) { /* hero badge centred above the puppet's destination */
    var dc = SB.iso(G.puppet.dest.x, G.puppet.dest.y);
    x = dc.x - w / 2; y = dc.y - figTop(u) * 1.12 - 88;
  }
  ctx.fillStyle = bg; SB.rr(ctx, x, y, w, h, 9); ctx.fill();
  ctx.strokeStyle = border; ctx.lineWidth = 2.5; ctx.stroke();
  SB.text(ctx, label, x + w / 2, y + h / 2, size, '#fff7e0', 'center');
}

/* glowing string from a warden's crossbar to a puppet joint */
function glowString(ctx, x1, y1, x2, y2, sag) {
  var mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + (sag || 18);
  [ [10, 'rgba(255,205,80,.30)'], [5.5, 'rgba(255,224,140,.85)'], [2.6, '#fffbe8'] ]
    .forEach(function (pass) {
      ctx.strokeStyle = pass[1]; ctx.lineWidth = pass[0]; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x1, y1);
      ctx.quadraticCurveTo(mx, my, x2, y2); ctx.stroke();
    });
  circ(ctx, x2, y2, 4.5, '#ffd54f', 2);
}

function strings(ctx, now) {
  var G = SB.G;
  /* faint strings on every other enemy — they are all marionettes */
  ctx.strokeStyle = 'rgba(255,240,200,.28)'; ctx.lineWidth = 1.8;
  SB.enemies().forEach(function (e) {
    if (!SB.alive(e) || e._sx == null) return;
    if (G.puppet && G.puppet.id === e.id) return;
    ctx.beginPath(); ctx.moveTo(e._sx + 30, 66);
    ctx.quadraticCurveTo(e._sx + 16, (66 + e._headY) / 2, e._sx, e._headY + 26);
    ctx.stroke();
  });
  if (!G.puppet) return;
  var p = SB.unit(G.puppet.id);
  if (!p || p._sx == null) return;
  var dest = SB.iso(G.puppet.dest.x, G.puppet.dest.y);
  var destLift = SB.tileAt(G.puppet.dest.x, G.puppet.dest.y) === 'H' ? 20 : 0;
  var dy = dest.y - destLift;
  var moved = G.puppet.dest.x !== p.x || G.puppet.dest.y !== p.y;
  var victim = G.puppet.targetId ? SB.unit(G.puppet.targetId) : null;
  var flip = victim && victim._sx != null && victim._sx < dest.x - 10;

  /* HERO MOMENT: the puppet frozen mid-swing at his destination, bigger
     than life, slash arc + impact star on the recoiling victim */
  if (moved || victim) {
    ctx.beginPath(); ctx.ellipse(dest.x, dy + 8, 62, 20, 0, 0, 7);
    ctx.fillStyle = 'rgba(20,6,2,.45)'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(dest.x, dy + 6, 66, 22, 0, 0, 7);
    ctx.strokeStyle = '#ffd54f'; ctx.lineWidth = 5; ctx.stroke();
    drawUnitAt(ctx, p, dest.x, dy, {
      big: 1.14, flip: flip, pose: victim ? 'swing' : 'idle',
      alpha: victim ? 1 : 0.92
    });
    if (!victim) SB.outlineText(ctx, 'stands here', dest.x, dy + 44, 17, '#ffe082');
  }
  if (victim && victim._sx != null) {
    var dir = flip ? -1 : 1;
    /* victim redrawn over the puppet so the loser reads at a glance */
    drawUnitAt(ctx, victim, victim._sx, victim._sy, { pose: 'recoil' });
    var sx0 = dest.x + dir * 80, sy0 = dy - 152;
    var tx0 = victim._sx - dir * 8, ty0 = victim._sy - 80;
    /* slash arc: wide pale crescent + red edge */
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,246,200,.95)'; ctx.lineWidth = 17;
    ctx.beginPath(); ctx.moveTo(sx0, sy0);
    ctx.quadraticCurveTo((sx0 + tx0) / 2 + dir * 10, Math.min(sy0, ty0) - 58, tx0, ty0); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(sx0, sy0);
    ctx.quadraticCurveTo((sx0 + tx0) / 2 + dir * 10, Math.min(sy0, ty0) - 58, tx0, ty0); ctx.stroke();
    ctx.strokeStyle = 'rgba(239,68,68,.9)'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(sx0, sy0 + 12);
    ctx.quadraticCurveTo((sx0 + tx0) / 2 + dir * 10, Math.min(sy0, ty0) - 44, tx0, ty0 + 12); ctx.stroke();
    /* impact star with the real forecast number */
    var f = SB.forecast(p, G.puppet.dest, victim);
    ctx.fillStyle = '#ffe082';
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (var s2 = 0; s2 < 16; s2++) {
      var ang = s2 * Math.PI / 8, rad = s2 % 2 ? 19 : 45;
      var px2 = tx0 + Math.cos(ang) * rad, py2 = ty0 + Math.sin(ang) * rad * 0.92;
      if (s2 === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    SB.outlineText(ctx, '−' + f.dmg, tx0, ty0, 26, '#b91c1c');
    if (f.kill) SB.outlineText(ctx, '☠ KILL', tx0 + dir * 16, ty0 - 62, 25, '#ffd54f');
  }
  /* THE STRINGS: brightest element on stage — warden crossbars to joints */
  var joints = [
    { x: dest.x, y: dy - figTop(p) * 1.1 + 34 },              /* head */
    { x: dest.x - 58, y: dy - 104 },                          /* left wrist */
    { x: dest.x + 62, y: dy - 128 },                          /* sword wrist */
    { x: dest.x - 26, y: dy - 34 }                            /* knee */
  ];
  var sources = SB.tetherSources(p).filter(function (w) { return w._sx != null; });
  if (!sources.length) sources = SB.wardens().filter(function (w) { return w._sx != null; }).slice(0, 1);
  sources.forEach(function (w, wi) {
    var barY = w._sy - figTop(w) + 14;
    var ends = [ { x: w._sx - 60, y: barY }, { x: w._sx + 60, y: barY }, { x: w._sx, y: barY - 24 } ];
    joints.forEach(function (j, ji) {
      var e = ends[(ji + wi) % ends.length];
      glowString(ctx, e.x, e.y, j.x, j.y, 14 + ji * 7);
    });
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
    SB.outlineText(ctx, f.text, c.x, c.y - 128 - f.t * 34, 21, f.color);
    ctx.globalAlpha = 1;
  });
  if (G.phase === 'enemy') {
    SB.outlineText(ctx, 'ENEMY PHASE — intents resolve', 495, 100, 23, '#ff8a80');
  }
};
