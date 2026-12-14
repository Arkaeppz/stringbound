'use strict';
/* STRINGBOUND data: warden/enemy definitions, terrain, and the 6-map campaign.
   Single job: static game data. No logic lives here. */
window.SB = window.SB || {};

SB.LAW = 'YOUR KNIGHTS CARRY NO SWORDS — 1 PUPPET A TURN, HIS SWORD IS YOURS';
SB.W = 1280; SB.H = 800;
SB.COLS = 9; SB.ROWS = 7;

/* Terrain legend. '.' floor  'H' high balcony  'C' curtain cover
   'T' trapdoor  'S' spotlight  '#' stage prop (blocked) */
SB.TERRAIN = {
  '.': { name: 'Stage floor', desc: '' },
  'H': { name: 'High balcony', desc: '+1 tether range' },
  'C': { name: 'Curtain', desc: 'blocks tether line; cover vs hits' },
  'T': { name: 'Trapdoor', desc: '5 fall dmg stepping, 8 when shoved in' },
  'S': { name: 'Spotlight', desc: '+4 puppet attack dmg' },
  '#': { name: 'Stage prop', desc: 'blocked' }
};

/* The four wardens. They carry spools of thread, never swords. */
SB.WARDENS = [
  { kind: 'mira',  name: 'Mira',  hp: 22, move: 4, tether: 3, color: '#b388ff', dark: '#5e35b1',
    ability: 'Re-string', abilityDesc: 'Swap the chosen puppet for another enemy in Mira\u2019s tether.' },
  { kind: 'bram',  name: 'Bram',  hp: 30, move: 3, tether: 2, color: '#ffb74d', dark: '#a85b12',
    ability: 'Shove', abilityDesc: 'Push an adjacent enemy 1 tile. Trapdoors and walls hurt.' },
  { kind: 'sella', name: 'Sella', hp: 16, move: 4, tether: 4, color: '#4dd0e1', dark: '#14707e',
    ability: 'Double-tether', abilityDesc: 'This turn\u2019s puppet moves +2 extra tiles.' },
  { kind: 'odric', name: 'Odric', hp: 28, move: 3, tether: 2, color: '#a5d6a7', dark: '#2e6b34',
    ability: 'Brace', abilityDesc: 'Halve intent damage to Odric and adjacent wardens. Aura: adjacent wardens take -2.' }
];

/* Six enemy kinds. Their weapons are the only weapons on the stage. */
SB.ENEMIES = {
  brute:  { label: 'Brute',        hp: 26, dmg: 12, move: 3, range: 1, armor: 0, color: '#e57373', dark: '#8e2f2f' },
  hexer:  { label: 'Hexer',        hp: 16, dmg: 8,  move: 3, range: 3, armor: 0, color: '#ce93d8', dark: '#6a2a7a' },
  lancer: { label: 'Lancer',       hp: 20, dmg: 10, move: 4, range: 2, armor: 0, color: '#b0bec5', dark: '#546e7a', pierce: true },
  shield: { label: 'Shieldbearer', hp: 30, dmg: 7,  move: 2, range: 1, armor: 3, color: '#90caf9', dark: '#37597a' },
  skitter:{ label: 'Skitter',      hp: 14, dmg: 6,  move: 5, range: 1, armor: 0, color: '#dce775', dark: '#7a8420' },
  king:   { label: 'The Hollow King', hp: 46, dmg: 14, move: 3, range: 2, armor: 2, color: '#ffd54f', dark: '#3a2c10', resistant: true }
};

/* Campaign: 6 maps, each ends when its whole enemy force (captain included) falls.
   wardens: start tiles in SB.WARDENS order. enemies: [kind, x, y, nameOverride?, captain?] */
SB.MAPS = [
  {
    name: 'Act I — First Strings', seed: 101,
    objective: 'Defeat the troupe and Captain Rook.',
    terrain: [
      '.........',
      '..H...C..',
      '....S....',
      '..C...T..',
      '....H....',
      '..T...C..',
      '.........'
    ],
    wardens: [[1,5],[2,6],[0,4],[3,6]],
    enemies: [
      ['skitter',6,2], ['hexer',7,1], ['brute',7,4,'Captain Rook',true]
    ],
    hints: [
      'Your wardens have NO swords. Click a warden, move into tether range.',
      'Gold-ringed enemies can be puppeted: click one, move him, pick his victim.',
      'Read the red intent chips — that is what they will do to you next.'
    ]
  },
  {
    name: 'Act II — Spotlight Gallery', seed: 202,
    objective: 'Defeat the troupe and Captain Vane. Spotlight = +4 puppet dmg.',
    terrain: [
      '....C....',
      '.H.....H.',
      '...S.S...',
      '..C...C..',
      '....T....',
      '.T.....T.',
      '....H....'
    ],
    wardens: [[1,6],[3,6],[0,5],[5,6]],
    enemies: [
      ['skitter',2,2], ['brute',4,2], ['shield',5,3], ['hexer',7,1], ['lancer',6,4,'Captain Vane',true]
    ],
    hints: ['Park the puppet on a spotlight tile: his sword hits for +4.']
  },
  {
    name: 'Act III — Curtain Call', seed: 303,
    objective: 'Defeat the troupe and Captain Morvain. Curtains break tether lines.',
    terrain: [
      '..C...C..',
      '.H..T..H.',
      '....S....',
      'C.......C',
      '....T....',
      '.H.....H.',
      '..C.S.C..'
    ],
    wardens: [[3,6],[4,6],[2,5],[5,6]],
    enemies: [
      ['lancer',2,2], ['hexer',6,1], ['skitter',1,4], ['skitter',7,4],
      ['shield',4,2,'Captain Morvain',true], ['hexer',4,0]
    ],
    hints: ['A curtain between warden and enemy cuts the tether. Flank it.']
  },
  {
    name: 'Act IV — Trapdoor Waltz', seed: 404,
    objective: 'Defeat the troupe and Captain Ilex. Bram shoves; trapdoors finish.',
    terrain: [
      '.........',
      '.T..H..T.',
      '...T.T...',
      '..C.S.C..',
      '...T.T...',
      '.H..T..H.',
      '.........'
    ],
    wardens: [[1,6],[3,6],[0,5],[5,6]],
    enemies: [
      ['brute',4,2], ['lancer',2,2], ['skitter',6,2], ['hexer',7,1],
      ['shield',4,4], ['brute',6,5,'Captain Ilex',true]
    ],
    hints: ['Shove an enemy into a trapdoor for 8. Or puppet him onto one: 5.']
  },
  {
    name: 'Act V — The Rigging', seed: 505,
    objective: 'Defeat the troupe and Captain Sable. Balconies stretch tethers.',
    terrain: [
      '.H..C..H.',
      '....#....',
      'H...S...H',
      '..C...C..',
      '.H..T..H.',
      '....#....',
      '..H...H..'
    ],
    wardens: [[2,6],[4,6],[1,5],[6,6]],
    enemies: [
      ['hexer',1,1], ['hexer',7,1], ['lancer',4,3], ['shield',3,2],
      ['skitter',6,4], ['brute',5,2], ['lancer',4,2,'Captain Sable',true]
    ],
    hints: ['Sella on a balcony tethers 5 tiles. Fragile — brace her with Odric.']
  },
  {
    name: 'Finale — The Hollow King', seed: 606,
    objective: 'Bring down The Hollow King and his court. He needs TWO tethers.',
    terrain: [
      '....H....',
      '..C...C..',
      '.H..S..H.',
      '....T....',
      '..C...C..',
      '.T..H..T.',
      '.........'
    ],
    wardens: [[2,6],[4,6],[1,5],[6,6]],
    enemies: [
      ['shield',3,2], ['shield',5,2], ['hexer',1,1], ['hexer',7,1],
      ['lancer',2,3], ['skitter',6,3], ['king',4,1]
    ],
    hints: ['The King is puppet-resistant: two wardens must hold his strings at once.']
  }
];
