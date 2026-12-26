// The twelve Splat Cat tables. Pure geometry, shared by the physics and the drawing.
// A table is 400 wide and between 620 and 820 tall. y grows downwards.

export const W = 400;
export const MIN_H = 620;
export const MAX_H = 820;
const BASE_H = 680; // the height the tables below are written for
export const BALL = 10;
export const MID = 200;
export const FLIP = { length: 66, r: 11, rest: 0.5, up: -0.5, spread: 88 };
const SIDE = 14; // thickness of the side walls
const TOP = 18;
const DOME = MID - SIDE; // radius of a domed top
const EDGE = TOP + DOME; // tables stretch below this line and keep their shape above it

// Every set has its own paper, walls and four paints.
export const SETS = {
  garden: { name: 'Garden', paper: '#fffaf0', wall: '#a9d8c0', shade: '#7fb89d', paints: ['#8a4fd8', '#ff5a8a', '#ffb51f', '#2fae6b'] },
  ribbon: { name: 'Ribbon', paper: '#fffaf6', wall: '#ffb9a6', shade: '#e08f7b', paints: ['#ff2f74', '#1e86d6', '#ff8126', '#12b0a6'] },
  night: { name: 'Night', paper: '#1b1f4b', wall: '#5a4bb0', shade: '#10122f', paints: ['#ff5fa8', '#3fd0ff', '#ffd84a', '#7df0a0'], dark: true },
};

const mirror = ([x, y]) => [W - x, y];

// --- Pieces ------------------------------------------------------------------
// A pad is a stroke of paint: a line of points that bursts when the ball touches it.

const pad = (paint, pts, more) => ({ paint, pts, r: 7, coats: 1, ...more });
const drop = (paint, x, y, more) => pad(paint, [[x, y]], { r: 14, ...more });

function arc(cx, cy, r, from, to, n = 8) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    pts.push([cx + Math.sin(a) * r, cy - Math.cos(a) * r]);
  }
  return pts;
}

// Degrees are measured clockwise from straight up.
const onDome = (paint, from, to, more) => pad(paint, arc(MID, EDGE, DOME - 3, from, to), more);
const onWall = (paint, side, y0, y1, more) => {
  const x = side < 0 ? SIDE + 3 : W - SIDE - 3;
  return pad(paint, [[x, y0], [x, y1]], more);
};
const onPeg = (paint, [x, y, r], from, to, more) => pad(paint, arc(x, y, r + 3, from, to), more);
const petals = (peg, n, paints, gap = 14) => Array.from({ length: n }, (_, i) =>
  onPeg(paints[i % paints.length], peg, (i * 360) / n - 180 / n + gap, (i * 360) / n + 180 / n - gap));

// --- The tables --------------------------------------------------------------
// Y places a height so it stretches with the screen. `pegs` are solid circles, `bumpers` kick,
// `bars` are solid rounded lines, and `holes` come in pairs that lead to each other.

export const TABLES = [
  {
    id: 'hello', name: 'Hello, Scout', set: 'garden',
    build: () => ({
      pads: [onDome(0, -62, -42), onDome(1, -34, -14), onDome(2, -8, 8), onDome(1, 14, 34), onDome(0, 42, 62)],
    }),
  },
  {
    id: 'flower', name: 'Purple flower', set: 'garden',
    build: (Y) => {
      const peg = [MID, Y(238), 36];
      return {
        pegs: [peg],
        pads: [...petals(peg, 5, [0, 1, 0, 1, 0]), onWall(3, -1, Y(300), Y(350)), onWall(3, 1, Y(300), Y(350)), onDome(2, -9, 9)],
      };
    },
  },
  {
    id: 'ears', name: 'Both ears', set: 'garden', top: 'ears',
    build: (Y) => ({
      pegs: [[MID, Y(300), 20]],
      pads: [
        pad(1, [[24, 118], [36, 64]]), pad(2, [[66, 51], [104, 76]]),
        pad(1, [[376, 118], [364, 64]]), pad(2, [[334, 51], [296, 76]]),
        pad(0, [[176, 91], [224, 91]]),
        onWall(3, -1, Y(270), Y(320)), onWall(3, 1, Y(270), Y(320)),
      ],
    }),
  },
  {
    id: 'paw', name: 'Paw print', set: 'garden',
    build: (Y) => ({
      pegs: [[62, Y(330), 13], [338, Y(330), 13]],
      pads: [
        drop(0, 116, 178, { r: 18 }), drop(1, 168, 128, { r: 20 }), drop(2, 232, 128, { r: 20 }), drop(3, 284, 178, { r: 18 }),
        drop(1, MID, Y(236), { r: 36 }),
      ],
    }),
  },
  {
    id: 'ribbon', name: 'Ribbon chase', set: 'ribbon',
    build: (Y) => ({
      bars: [[82, Y(238), 150, Y(278), 8], [318, Y(238), 250, Y(278), 8]],
      pads: [
        pad(0, [[92, Y(233) - 1], [146, Y(265) - 1]]), pad(1, [[308, Y(233) - 1], [254, Y(265) - 1]]),
        pad(1, [[84, Y(250) + 2], [138, Y(282) + 1]]), pad(0, [[316, Y(250) + 2], [262, Y(282) + 1]]),
        onDome(2, -50, -28), onDome(2, 28, 50), onDome(3, -9, 9),
      ],
    }),
  },
  {
    id: 'yarn', name: 'Yarn basket', set: 'ribbon',
    build: (Y) => ({
      bumpers: [[126, Y(214), 25], [274, Y(214), 25], [MID, Y(306), 25]],
      pads: [
        drop(0, MID, Y(214)), drop(2, 126, 128), drop(2, 274, 128), drop(3, MID, 72),
        onWall(1, -1, Y(250), Y(300)), onWall(1, 1, Y(250), Y(300)),
      ],
    }),
  },
  {
    id: 'shelf', name: 'Top shelf', set: 'ribbon', top: 'square',
    build: (Y) => ({
      bars: [[8, Y(206), 112, Y(222), 7], [392, Y(286), 288, Y(302), 7]],
      pads: [
        pad(0, [[34, Y(208) - 9], [58, Y(212) - 9]]), pad(1, [[76, Y(215) - 9], [100, Y(219) - 9]]),
        pad(2, [[300, Y(299) - 9], [324, Y(295) - 9]]), pad(3, [[342, Y(293) - 9], [366, Y(289) - 9]]),
        pad(3, [[120, 21], [164, 21]]), pad(2, [[236, 21], [280, 21]]),
        onWall(1, 1, 130, 180), onWall(0, -1, Y(330), Y(380)),
      ],
    }),
  },
  {
    id: 'fish', name: 'Fish supper', set: 'ribbon',
    build: (Y) => ({
      bumpers: [[MID, Y(330), 20]],
      pads: [
        ...[[98, 176], [138, 128], [196, 112], [250, 140], [250, 212], [196, 240], [138, 224]]
          .map(([x, y], i) => drop([1, 3, 1, 3, 3, 1, 3][i], x, Y(y), { r: 13 })),
        drop(2, 306, Y(142), { r: 13 }), drop(2, 306, Y(210), { r: 13 }),
        drop(0, 90, Y(300), { move: [220, 0, 5] }),
      ],
    }),
  },
  {
    id: 'fireflies', name: 'Fireflies', set: 'night',
    build: (Y) => ({
      pegs: [[106, Y(272), 15], [294, Y(272), 15]],
      pads: [
        drop(2, 90, 150, { move: [220, 0, 6] }), drop(3, 310, Y(222), { move: [-220, 0, 7] }),
        drop(2, MID, 60, { move: [0, 60, 4] }), drop(1, 60, Y(300), { move: [0, -80, 5] }), drop(0, 340, Y(300), { move: [0, -80, 5] }),
      ],
    }),
  },
  {
    id: 'holes', name: 'Mouse holes', set: 'night', top: 'square',
    build: (Y) => ({
      // A solid shelf seals off the top. The holes are the only way in, and gaps at the sides lead out.
      bars: [[78, Y(212), MID, Y(196), 8], [322, Y(212), MID, Y(196), 8]],
      holes: [[106, Y(262), MID, 92], [294, Y(262), MID, 92]],
      pads: [
        pad(0, [[96, 21], [140, 21]]), pad(1, [[178, 21], [222, 21]]), pad(0, [[260, 21], [304, 21]]),
        pad(2, [[118, Y(207) - 10], [160, Y(201) - 10]]), pad(2, [[282, Y(207) - 10], [240, Y(201) - 10]]),
        onWall(3, -1, Y(330), Y(380)), onWall(3, 1, Y(330), Y(380)),
      ],
    }),
  },
  {
    id: 'lives', name: 'Nine lives', set: 'night',
    build: (Y) => {
      const peg = [MID, Y(248), 26];
      return {
        pegs: [peg],
        pads: [
          onDome(1, -58, -34, { coats: 2 }), onDome(0, -12, 12, { coats: 3 }), onDome(1, 34, 58, { coats: 2 }),
          onPeg(2, peg, 120, 240, { coats: 2 }),
        ],
      };
    },
  },
  {
    id: 'scout', name: 'Portrait of Scout', set: 'night', top: 'ears',
    build: (Y) => {
      const eyes = [[128, Y(212), 25], [272, Y(212), 25]];
      return {
        pegs: eyes,
        bars: [[8, Y(296), 66, Y(312), 5], [392, Y(296), 334, Y(312), 5]],
        pads: [
          ...petals(eyes[0], 3, [3]), ...petals(eyes[1], 3, [3]),
          pad(0, [[28, 98], [38, 56]]), pad(0, [[372, 98], [362, 56]]),
          pad(1, [[176, 91], [224, 91]]), drop(0, MID, Y(276), { r: 16 }),
          pad(2, [[28, Y(302) - 8], [58, Y(310) - 8]]), pad(2, [[372, Y(302) - 8], [342, Y(310) - 8]]),
        ],
      };
    },
  },
];

// The top edge from the left wall to the middle; the right half mirrors it.
const TOPS = {
  dome: () => arc(MID, EDGE, DOME, -90, 0, 24),
  square: () => [...arc(SIDE + 62, TOP + 62, 62, -90, 0, 10), [MID, TOP]],
  ears: () => [[SIDE, 150], [33, 58], [37, 46], [46, 40], [57, 42], [128, 86], [160, 89], [MID, 89]],
};

export function makeTable(index, height = BASE_H) {
  const def = TABLES[index];
  const H = Math.max(MIN_H, Math.min(MAX_H, height));
  const paw = H - 100; // height of the flippers' shoulders
  const k = (paw - 60 - EDGE) / (BASE_H - 160 - EDGE);
  const Y = (y) => (y <= EDGE ? y : EDGE + (y - EDGE) * k);

  // One closed line around the whole playing area. The floor slopes run straight on into the paws.
  const shoulder = [MID - FLIP.spread + 5.3, paw - 9.7];
  const slope = [SIDE, shoulder[1] - (shoulder[0] - SIDE) * Math.tan(FLIP.rest)];
  const left = [[100, H + 60], [100, paw + 12], shoulder, slope, ...TOPS[def.top || 'dome']()];
  const outline = [...left, ...left.slice(0, -1).reverse().map(mirror)];

  const parts = { pads: [], pegs: [], bumpers: [], bars: [], holes: [], ...def.build(Y) };
  const walls = outline.slice(1).map((p, i) => [...outline[i], ...p, 0]).concat(parts.bars);
  return {
    ...parts, index, id: def.id, name: def.name, set: SETS[def.set], H, paw, outline, walls,
    flippers: [-1, 1].map((side) => ({ side, x: MID + side * FLIP.spread, y: paw })),
    serve: [MID, H - 47],
    box: [MID, Y(300)],
  };
}
