// Beacon Isles · 灯塔群岛 — every tuning number and colour in one place.
// The world is a fixed 3200 x 2400 unit archipelago; the camera shows a
// window of it, so no rule below depends on the screen size.
export const STEP = 1 / 60;

export const WORLD = { width: 3200, height: 2400 };

export const PLAYER = {
  radius: 14,
  walkSpeed: 175,
  runSpeed: 265,
  accel: 1400,
};

export const BOAT = {
  radius: 20,
  speed: 300,
  accel: 700,
  turnRate: 3.4,
};

export const BEACON = {
  /** Seconds of holding E beside an unlit beacon to light it. */
  lightSeconds: 1.6,
  /** How close the player must stand to light a beacon or work a stone. */
  reach: 78,
  /** How close to the dock the boat must be to board it. */
  boardReach: 90,
  /** How close to shore the boat must be to step off it. */
  shoreReach: 86,
};

/** The quest route, in the order a first-time player should visit the isles. */
export const ROUTE = ['harbor', 'windmill', 'lighthouse', 'crystal', 'ruins'];

export const DAY_LENGTH = 300; // seconds for one full day/night cycle

export const PALETTE = {
  seaDeep: '#1d4e6b',
  seaShallow: '#2f7d9b',
  seaSparkle: '#bfe9f2',
  sand: '#e8d29a',
  grass: '#79b264',
  grassDark: '#5d9a4e',
  meadow: '#a5c97a',
  forest: '#3f7d44',
  rock: '#8a8f98',
  rockDark: '#5f636b',
  road: '#d9c08a',
  bridge: '#a9804f',
  bridgeRail: '#7c5a33',
  wood: '#8a5a32',
  roofRed: '#c65b4e',
  roofBlue: '#4e7ec2',
  roofTeal: '#3f9a8a',
  wall: '#f2e6c8',
  crystal: '#7fe3f0',
  crystalGlow: '#bff6ff',
  beaconUnlit: '#6b7280',
  beaconLit: '#ffd76a',
  beam: '#ffe9a8',
  text: '#f4efe2',
  textDark: '#2b2620',
  muted: '#cfc8b4',
  panel: 'rgba(20, 26, 38, 0.78)',
  panelEdge: 'rgba(255, 215, 106, 0.55)',
  route: '#ffd76a',
  player: '#ff8c42',
  playerDark: '#c65b2e',
  title: '#ffd76a',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'beacon-isles.best-time';
