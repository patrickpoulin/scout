// The Scout Jams table: every wall, target and rail. Pure geometry, shared by the physics and the drawing.
// The table is 400 wide and between 640 and 820 tall, so it can fill any phone. y grows downwards.

export const W = 400;
export const MIN_H = 640;
const BASE_H = 680; // the height the numbers below are written for
export const MAX_H = 820;
export const BALL = 12;
export const MID = 200;
export const FLIP = { length: 66, r: 11, rest: 0.5, up: -0.5 };

// The three shots, left to right, spell JAM. `need` is how fast the ball must be climbing to make one.
export const SHOTS = [
  { id: 'left', name: 'LEFT RAMP', x0: 40, x1: 122, need: 300 },
  { id: 'center', name: 'CENTER RAMP', x0: 167, x1: 233, need: 300 },
  { id: 'right', name: 'RIGHT RAMP', x0: 278, x1: 360, need: 300 },
];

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

  // Three ramp mouths with solid blocks between and beside them.
  const walls = [seg(6, front, 6, H + 60), seg(394, front, 394, H + 60)];
  const blocks = [6, ...SHOTS.map((s) => s.x1)].map((x, i) => [x, SHOTS[i]?.x0 ?? 394]);
  for (const s of SHOTS) walls.push(seg(s.x0, back, s.x0, front), seg(s.x1, back, s.x1, front), seg(s.x0, back, s.x1, back));
  for (const [x0, x1] of blocks) walls.push(seg(x0, front, x1, front));

  // The bumper box behind the ramps. Its floor tips the ball into a chute that spills it onto the court.
  const box = { x0: 40, x1: 360, top: Y(156), side: Y(250), floor: Y(286) };
  walls.push(
    seg(box.x0, box.top, box.x1, box.top),
    seg(box.x0, box.top, box.x0, box.side),
    seg(box.x1, box.top, box.x1, box.side),
    seg(box.x0, box.side, MID, box.floor),
    seg(box.x1, box.side, MID, box.floor),
  );

  const low = (y) => y + D;
  const both = (x0, y0, x1, y1, r) => [seg(x0, low(y0), x1, low(y1), r), seg(flipX(x0), low(y0), flipX(x1), low(y1), r)];
  const rails = [...both(36, 462, 36, 508, 3), ...both(36, 508, 110, 548, 3)];
  const slings = [[[73, 440], [73, 488], [114, 511]], [[327, 440], [327, 488], [286, 511]]]
    .map((s) => s.map(([x, y]) => [x, low(y)]));
  walls.push(...rails, ...slings.flatMap(([a, b, c], side) => [
    seg(...a, ...b, 4), seg(...b, ...c, 4), seg(...a, ...c, 4, { sling: side }),
  ]));
  for (const w of walls) {
    w.top = Math.min(w.y0, w.y1) - 20;
    w.bottom = Math.max(w.y0, w.y1) + 20;
  }

  const hoop = { x: MID, y: Y(84), half: 32 };
  const saucers = [[58, 102], [128, 128], [272, 128], [342, 102]].map(([x, y]) => ({ x, y: Y(y) }));
  const at = (x, y) => [x, Y(y)];
  // Every path on the left has a twin on the right.
  const pair = (name, points, more) => ({
    [`left${name}`]: curve(points, more),
    [`right${name}`]: curve(points.map(([x, y]) => [flipX(x), y]), more),
  });
  const paths = {
    ...pair('Wire', [at(81, 340), at(81, 298), at(62, 272), at(32, 282), at(23, 310), at(23, 400), at(50, 476)]),
    ...pair('Chute', [at(MID, 288), at(140, 288), at(70, 272), at(32, 282), at(23, 310), at(23, 335), [34, Math.max(front + 24, low(372))]], { speed: 480 }),
    ...pair('Hoop', [at(81, 340), at(84, 220), at(140, 60), at(MID, 28), [hoop.x, hoop.y]], { air: true, speed: 560 }),
    ...pair('Paint', [at(81, 340), at(70, 220), [saucers[0].x, saucers[0].y]], { air: true }),
    centerHoop: curve([at(MID, 340), at(MID, 180), at(MID, 24), [hoop.x, hoop.y]], { air: true, speed: 560 }),
    net: curve([[hoop.x, hoop.y], at(MID, 130), at(MID, 182)], { speed: 300 }),
    tipOff: curve([[MID, H - 70], [286, H * 0.6], at(330, 220), at(300, 130), at(250, 182)], { air: true, speed: 760 }),
    inbound: curve([[21, H - 130], [21, H - 270], [40, H - 290], [50, H - 250], [50, H - 204]], { speed: 420 }),
    lastChance: curve([[379, H - 130], [379, H - 270], [360, H - 290], [350, H - 250], [350, H - 204]], { speed: 420 }),
  };

  return {
    H, D, Y, front, back, line, walls, blocks, box, rails, slings, hoop, saucers, paths,
    bumpers: [[104, 211], [296, 211], [MID, 230]].map(([x, y]) => ({ x, y: Y(y), r: 22 })),
    flippers: [-1, 1].map((side) => ({ side, x: MID + side * 84, y: low(560) })),
    // Two targets between the ramps light threes. Two on the right wall light the inbounds pass.
    threes: [144, 256].map((x) => ({ x, y: front, half: 18 })),
    passes: [[394, 392], [394, 428]].map(([x, y]) => ({ x, y: low(y), half: 14 })),
    inlane: low(494),
    outlane: low(530),
    serve: { x: MID, y: H - 70 },
  };
}
