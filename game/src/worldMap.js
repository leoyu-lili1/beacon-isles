// The archipelago: five islands, the bridges that join them, and the
// landmarks that pull the player forward. Land is an island ellipse or a
// bridge strip; everything else is sea, and the sailboat lives on the sea.
import { PALETTE } from './config.js';

export const ISLANDS = [
  {
    id: 'harbor',
    name: 'Harbor Town',
    nameCn: '港湾镇',
    cx: 520, cy: 1900, rx: 430, ry: 300,
    grass: '#7fb069', accent: PALETTE.roofRed,
  },
  {
    id: 'windmill',
    name: 'Windmill Village',
    nameCn: '风车村',
    cx: 560, cy: 520, rx: 410, ry: 285,
    grass: '#8fbf6a', accent: PALETTE.roofTeal,
  },
  {
    id: 'lighthouse',
    name: 'Lighthouse Peak',
    nameCn: '灯塔峰',
    cx: 1600, cy: 1080, rx: 340, ry: 265,
    grass: '#6da85e', accent: '#f2e6c8',
  },
  {
    id: 'crystal',
    name: 'Crystal Cave Isle',
    nameCn: '水晶洞岛',
    cx: 2560, cy: 520, rx: 390, ry: 280,
    grass: '#7ba7a0', accent: PALETTE.crystal,
  },
  {
    id: 'ruins',
    name: 'Ancient Ruins',
    nameCn: '古遗迹',
    cx: 2580, cy: 1920, rx: 410, ry: 295,
    grass: '#a3b06a', accent: '#c9b896',
  },
];

/** Bridges are walkable strips between two points, half-width 46. */
export const BRIDGES = [
  { a: { x: 520, y: 1600 }, b: { x: 520, y: 805 }, half: 46 }, // harbor <-> windmill
  { a: { x: 905, y: 655 }, b: { x: 1295, y: 925 }, half: 46 }, // windmill <-> lighthouse
  { a: { x: 1905, y: 925 }, b: { x: 2205, y: 655 }, half: 46 }, // lighthouse <-> crystal
  { a: { x: 950, y: 1900 }, b: { x: 2170, y: 1900 }, half: 46 }, // harbor <-> ruins
  { a: { x: 1860, y: 1265 }, b: { x: 2260, y: 1690 }, half: 46 }, // lighthouse <-> ruins
];

/** Landmarks, each with the spot the map labels and the camera shows. */
export const LANDMARKS = [
  { id: 'harbor-town', island: 'harbor', x: 420, y: 1820, label: 'Harbor Town · 港湾镇' },
  { id: 'dock', island: 'harbor', x: 930, y: 1900, label: 'Old Dock · 旧码头' },
  { id: 'windmill', island: 'windmill', x: 700, y: 470, label: 'Windmill · 风车' },
  { id: 'fields', island: 'windmill', x: 380, y: 620, label: 'Golden Fields · 金麦田' },
  { id: 'lighthouse', island: 'lighthouse', x: 1600, y: 990, label: 'The Great Lighthouse · 大灯塔' },
  { id: 'peak', island: 'lighthouse', x: 1740, y: 1210, label: 'Beacon Peak · 灯塔峰顶' },
  { id: 'crystal-cave', island: 'crystal', x: 2560, y: 640, label: 'Crystal Cave · 水晶洞' },
  { id: 'shimmer-shore', island: 'crystal', x: 2760, y: 420, label: 'Shimmer Shore · 微光岸' },
  { id: 'ruins', island: 'ruins', x: 2580, y: 1780, label: 'Ancient Ruins · 古遗迹' },
  { id: 'stone-circle', island: 'ruins', x: 2400, y: 2050, label: 'Stone Circle · 石环' },
];

export function islandById(id) {
  return ISLANDS.find((island) => island.id === id);
}

function inEllipse(x, y, cx, cy, rx, ry) {
  const dx = (x - cx) / rx;
  const dy = (y - cy) / ry;
  return dx * dx + dy * dy <= 1;
}

function distanceToSegment(x, y, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((x - ax) * dx + (y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/** True when the point is dry land: inside an island or on a bridge. */
export function isLand(x, y) {
  for (const island of ISLANDS) {
    if (inEllipse(x, y, island.cx, island.cy, island.rx, island.ry)) return true;
  }
  for (const bridge of BRIDGES) {
    if (distanceToSegment(x, y, bridge.a.x, bridge.a.y, bridge.b.x, bridge.b.y) <= bridge.half) return true;
  }
  return false;
}

/**
 * True when the point blocks the sailboat: inside an island only. The boat
 * sails under the bridges, which is what makes the sea a shortcut.
 */
export function blocksBoat(x, y) {
  for (const island of ISLANDS) {
    if (inEllipse(x, y, island.cx, island.cy, island.rx, island.ry)) return true;
  }
  return false;
}

/** Distance from the point to the nearest dry land (0 when on land). */
export function distanceToLand(x, y) {
  if (isLand(x, y)) return 0;
  let best = Infinity;
  for (const island of ISLANDS) {
    // Distance to the ellipse edge, approximated by the radial scale.
    const dx = (x - island.cx) / island.rx;
    const dy = (y - island.cy) / island.ry;
    const scale = Math.hypot(dx, dy);
    if (scale > 0) {
      const ex = island.cx + (dx / scale) * island.rx;
      const ey = island.cy + (dy / scale) * island.ry;
      best = Math.min(best, Math.hypot(x - ex, y - ey));
    }
  }
  for (const bridge of BRIDGES) {
    best = Math.min(best, distanceToSegment(x, y, bridge.a.x, bridge.a.y, bridge.b.x, bridge.b.y) - bridge.half);
  }
  return best;
}

/**
 * Scatter decoration points across the islands with a seeded random: trees,
 * rocks and flower tufts, kept clear of beacons, landmarks and the dock.
 * Returns { trees, rocks, flowers } with {x, y, s} entries.
 */
export function scatterDecorations(random, keepClear) {
  const trees = [];
  const rocks = [];
  const flowers = [];
  for (const island of ISLANDS) {
    const count = Math.round((island.rx * island.ry) / 5200);
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 0.25 + random() * 0.72;
      const x = island.cx + Math.cos(angle) * island.rx * radius;
      const y = island.cy + Math.sin(angle) * island.ry * radius;
      if (!isLand(x, y)) continue;
      if (keepClear.some((spot) => Math.hypot(x - spot.x, y - spot.y) < spot.r)) continue;
      const roll = random();
      if (roll < 0.55) trees.push({ x, y, s: 0.8 + random() * 0.7 });
      else if (roll < 0.75) rocks.push({ x, y, s: 0.6 + random() * 0.9 });
      else flowers.push({ x, y, s: 0.7 + random() * 0.8 });
    }
  }
  return { trees, rocks, flowers };
}

/** The dock where the sailboat waits, on open water just off the harbour's east shore. */
export const DOCK = { x: 955, y: 1900 };
