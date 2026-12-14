'use strict';
/* STRINGBOUND main: boot, hash routing (#shot1..#shot4 staged states,
   #menu, default menu), and the render loop. Single job: wiring. */
window.SB = window.SB || {};

(function () {
  var canvas = document.getElementById('game');
  var ctx = canvas.getContext('2d');
  SB.loadProgress();
  SB.initInput(canvas);

  function route() {
    var hash = (location.hash || '').toLowerCase();
    var m = hash.match(/^#shot([1-4])$/);
    if (m) { SB.setupShot(parseInt(m[1], 10)); return; }
    if (hash === '#play') { SB.loadMap(Math.min(SB.G.unlocked, SB.MAPS.length - 1)); return; }
    SB.G.screen = 'menu';
    if (!SB.G.units.length) SB.loadMap(0), SB.G.screen = 'menu';
  }
  window.addEventListener('hashchange', route);
  route();

  function frame(now) {
    if (SB.G.screen === 'menu') {
      SB.drawMenu(ctx, now);
    } else {
      SB.drawBattle(ctx, now);
      SB.drawHud(ctx);
      if (SB.G.screen === 'win' || SB.G.screen === 'lose') SB.drawEnd(ctx);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
