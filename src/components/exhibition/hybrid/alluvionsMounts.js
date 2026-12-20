const entry = { opening: [776, 385, 895, 385, 542, 542], frame: [757, 366, 918, 561], wall: [674, 332, 990, 564] };
const hall = [
  { opening: [746, 372, 925, 372, 616, 616], frame: [718, 346, 956, 662], wall: [629, 310, 1034, 669] },
  { opening: [1105, 463, 1192, 486, 582, 599], frame: [1094, 451, 1203, 622], wall: [1054, 421, 1222, 634], depth: .62 },
  { opening: [349, 512, 395, 512, 564, 564], frame: [340, 504, 404, 579], wall: [296, 478, 435, 596] },
  { opening: [94, 461, 126, 471, 578, 585], frame: [83, 449, 133, 602], wall: [41, 414, 157, 615], depth: .33 },
  { opening: [1311, 512, 1358, 512, 564, 564], frame: [1302, 503, 1367, 579], wall: [1267, 477, 1400, 596] },
];
const detail = { opening: [547, 216, 1125, 216, 601, 601], frame: [504, 177, 1169, 718], wall: [130, 55, 1539, 758] };
// Stops follow the central pier, its flanks and the bays visible from the hall.
export function bay(cx, cy, width, height) {
  const l = cx - width / 2, r = cx + width / 2;
  const t = cy - height / 2, b = cy + height / 2;
  return { opening: [l,t,r,t,b,b], frame: [l,t,r,b], wall: [l-145,t-65,r+145,b+85] };
}

const stops = [
  ['wall', detail],
  ['flanc', bay(860, 408, 420, 290)],
  ['fond', bay(827, 422, 390, 266)],
  ['verriere', bay(804, 460, 450, 286)],
  ['alcove', bay(834, 435, 405, 266)],
  ['retour', bay(830, 459, 450, 298)],
  ['seuil', bay(890, 456, 408, 264)],
  ['passage', bay(842, 435, 480, 300)],
];
export const plateFor = view => typeof view === 'number' ? stops[view % stops.length][0]
  : view === 'intro' ? 'entry' : 'hall';
export const mountsFor = view => typeof view === 'number' ? [stops[view % stops.length][1]]
  : view === 'intro' ? [entry] : hall;

export function fitMount(mount, ratio) {
  const [left, top, right, farTop, farBottom, bottom] = mount.opening;
  const w = right - left;
  const h = (bottom - top + farBottom - farTop) / 2;
  const projectedRatio = ratio * (mount.depth || 1);
  // Preserve wall space and a comparable visual weight for portraits and landscapes.
  const [fx, fy, fr, fb] = mount.frame;
  const [wx, wy, wr, wb] = mount.wall;
  const cx = (left + right) / 2, cy = (top + bottom + farTop + farBottom) / 4;
  const maxX = Math.min(1.35, (cx - wx - 2) / (cx - fx), (wr - cx - 2) / (fr - cx));
  const maxY = Math.min(1.12, (cy - wy - 2) / (cy - fy), (wb - cy - 2) / (fb - cy));
  const height = Math.min(Math.sqrt(w * h / projectedRatio), h * maxY, w * maxX / projectedRatio);
  const sx = height * projectedRatio / w, sy = height / h;
  return { x: n => cx + (n - cx) * sx, y: n => cy + (n - cy) * sy };
}
