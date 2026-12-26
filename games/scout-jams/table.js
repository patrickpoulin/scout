// The Scout Jams table: every wall, target and rail. Pure geometry, shared by the physics and the drawing.
// The table is 400 wide and between 640 and 820 tall, so it can fill any phone. y grows downwards.

export const W = 400;
export const MIN_H = 640;
const BASE_H = 680; // the height the numbers below are written for
export const MAX_H = 820;
export const BALL = 10;
export const MID = 200;
export const FLIP = { length: 66, r: 10, rest: 0.5, up: -0.5 };

// The five main shots, left to right, spell SHOOT. `need` is how fast the ball must be climbing to make it.
export const SHOTS = [
  { id: 'orbit', name: 'LEFT ORBIT', x0: 6, x1: 49, need: 90 },
  { id: 'left', name: 'LEFT RAMP', x0: 98, x1: 144, need: 330 },
  { id: 'center', name: 'CENTER RAMP', x0: 160, x1: 206, need: 330 },
  { id: 'right', name: 'RIGHT RAMP', x0: 264, x1: 310, need: 330 },
  { id: 'lane', name: 'RIGHT LANE', x0: 351, x1: 394, need: 90 },
];
export const SNACK = { x0: 56, x1: 91, need: 40 };
const GAP = [214, 254]; // the open lane up to the bumpers

const flipX = (x) => 2 * MID - x;
const seg = (x0, y0, x1, y1, r = 0, extra) => ({ x0, y0, x1, y1, r, ...extra });

// A smooth line through the given points, with its length worked out for steady travel.
function curve(points, more) {
  const pts = [points[0]];
  for (let i = 0; i < points.length - 1; i++) {
    const p = [points[i - 1] || points[i], points[i], points[i + 1], points[i + 2] || points[i + 1]];
    for (let k = 1; k <= 10; k++) {
      const t = k / 10;
      pts.push([0, 1].map((a) => 0.5 * (2 * p[1][a] + (p[2][a] - p[0][a]) * t
        + (2 * p[0][a] - 5 * p[1][a] + 4 * p[2][a] - p[3][a]) * t * t
        + (3 * p[1][a] - p[0][a] - 3 * p[2][a] + p[3][a]) * t ** 3)));
    }
  }
  const at = [0];
  for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return { pts, at, length: at[at.length - 1], speed: 640, ...more };
}

export function along(path, d) {
  let i = 1;
  while (i < path.at.length - 1 && path.at[i] < d) i++;
  const u = Math.max(0, Math.min(1, (d - path.at[i - 1]) / (path.at[i] - path.at[i - 1] || 1)));
  const [a, b] = [path.pts[i - 1], path.pts[i]];
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
}

export function makeTable(height = BASE_H) {
  const H = Math.max(MIN_H, Math.min(MAX_H, height));
  const D = H - BASE_H;
  // Height above or below the base stretches the top a little and resizes the open court below the shots.
  const Y = (y) => (y <= 352 ? y * (1 + (0.35 * D) / 352) : y + D);
  const front = Y(350);
  const back = Y(300);
  const line = Y(340);

  const mouths = [SHOTS[0], SNACK, SHOTS[1], SHOTS[2], { x0: GAP[0], x1: GAP[1], open: true }, SHOTS[3], SHOTS[4]];
  const walls = [seg(6, back, 6, H + 60), seg(394, back, 394, H + 60)];
  const blocks = [];
  mouths.forEach((m, i) => {
    if (!m.open) walls.push(seg(m.x0, back, m.x1, back));
    const next = mouths[i + 1];
    if (!next) return;
    blocks.push([m.x1, next.x0]);
    walls.push(seg(m.x1, back, m.x1, front), seg(m.x1, front, next.x0, front), seg(next.x0, front, next.x0, back));
  });

  // The bumper box behind the ramps. Its floor tips the ball out through the gap.
  const box = { x0: 108, x1: 348, top: Y(180), side: Y(264), floor: back };
  walls.push(
    seg(box.x0, box.top, box.x1, box.top),
    seg(box.x0, box.top, box.x0, box.side),
    seg(box.x1, box.top, box.x1, box.side),
    seg(box.x0, box.side, GAP[0], box.floor),
    seg(box.x1, box.side, GAP[1], box.floor),
  );

  const low = (y) => y + D;
  const both = (x0, y0, x1, y1, r) => [seg(x0, low(y0), x1, low(y1), r), seg(flipX(x0), low(y0), flipX(x1), low(y1), r)];
  const rails = [...both(36, 462, 36, 508, 3), ...both(36, 508, 110, 548, 3)];
  const slings = [[[68, 440], [68, 488], [112, 512]], [[332, 440], [332, 488], [288, 512]]]
    .map((s) => s.map(([x, y]) => [x, low(y)]));
  walls.push(...rails, ...slings.flatMap(([a, b, c], side) => [
    seg(...a, ...b, 4), seg(...b, ...c, 4), seg(...a, ...c, 4, { sling: side }),
  ]));
  for (const w of walls) {
    w.top = Math.min(w.y0, w.y1) - 20;
    w.bottom = Math.max(w.y0, w.y1) + 20;
  }

  const hoop = { x: MID, y: Y(80), half: 24 };
  const saucers = [[78, 120], [148, 150], [252, 150], [322, 120]].map(([x, y]) => ({ x, y: Y(y) }));
  const at = (x, y) => [x, Y(y)];
  const intoHoop = [at(196, 40), at(200, 30), [hoop.x, hoop.y]];
  const paths = {
    // Around the back of the table and down to the right inlane.
    loop: curve([at(25, 340), at(25, 120), at(66, 36), at(200, 14), at(334, 36), at(375, 120), at(375, 330), at(352, 420), at(352, 476)]),
    toLeftPaint: curve([at(25, 340), at(25, 140), [saucers[0].x, saucers[0].y]]),
    toRightPaint: curve([at(375, 340), at(375, 140), [saucers[3].x, saucers[3].y]]),
    toBumpers: curve([at(375, 340), at(375, 200), at(350, 160), at(318, 200)]),
    leftWire: curve([at(121, 340), at(121, 292), at(84, 262), at(48, 300), at(48, 400), at(50, 476)]),
    rightWire: curve([at(287, 340), at(287, 292), at(322, 262), at(352, 300), at(352, 400), at(350, 476)]),
    leftHoop: curve([at(121, 340), at(124, 220), at(160, 80), ...intoHoop.slice(1)], { air: true, speed: 560 }),
    centerHoop: curve([at(183, 340), at(183, 220), at(190, 90), ...intoHoop.slice(1)], { air: true, speed: 560 }),
    net: curve([[hoop.x, hoop.y], at(200, 118), at(206, 150), at(222, 196)], { speed: 300 }),
    tipOff: curve([[MID, H - 70], [286, H * 0.6], at(330, 220), at(312, 130), at(290, 196)], { air: true, speed: 760 }),
    inbound: curve([[21, H - 130], [21, H - 270], [40, H - 290], [50, H - 250], [50, H - 204]], { speed: 420 }),
    lastChance: curve([[379, H - 130], [379, H - 270], [360, H - 290], [350, H - 250], [350, H - 204]], { speed: 420 }),
  };

  return {
    H, D, Y, front, back, line, walls, blocks, mouths, box, rails, slings, hoop, saucers, paths,
    snack: { x: (SNACK.x0 + SNACK.x1) / 2, y: Y(322) },
    bumpers: [[164, 224], [292, 224], [228, 241]].map(([x, y]) => ({ x, y: Y(y), r: 18 })),
    flippers: [-1, 1].map((side) => ({ side, x: MID + side * 84, y: low(560) })),
    // Three targets between the ramps spell 3PT. Two on the right wall light the inbounds pass.
    threes: [152, 259, 330].map((x, i) => ({ x, y: front, half: [8, 5, 18][i] })),
    passes: [[394, 392], [394, 428]].map(([x, y]) => ({ x, y: low(y), half: 14 })),
    inlane: low(494),
    outlane: low(530),
    serve: { x: MID, y: H - 70 },
  };
}
