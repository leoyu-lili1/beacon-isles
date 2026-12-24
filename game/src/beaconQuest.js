// The beacon quest: five beacons, one per island, and the small task each
// one asks before it will light. Lighting a beacon is holding E beside it;
// the crystal isle first wants its three loose crystals, and the ruins
// first want their three standing stones woken in carved order.
import { BEACON } from './config.js';
import { nextBeacon } from './routeRibbon.js';

export const BEACON_SPOTS = [
  { island: 'harbor', name: 'Harbor Beacon', nameCn: '港湾灯塔', x: 520, y: 1720 },
  { island: 'windmill', name: 'Windmill Beacon', nameCn: '风车灯塔', x: 560, y: 400 },
  { island: 'lighthouse', name: 'Great Beacon', nameCn: '大灯塔', x: 1600, y: 880 },
  { island: 'crystal', name: 'Crystal Beacon', nameCn: '水晶灯塔', x: 2560, y: 390 },
  { island: 'ruins', name: 'Ruins Beacon', nameCn: '遗迹灯塔', x: 2580, y: 1790 },
];

export const CRYSTAL_SPOTS = [
  { x: 2380, y: 640 },
  { x: 2720, y: 620 },
  { x: 2560, y: 760 },
];

export const STONE_SPOTS = [
  { order: 1, x: 2400, y: 1980 },
  { order: 2, x: 2580, y: 2100 },
  { order: 3, x: 2760, y: 1980 },
];

export function createBeacons() {
  return BEACON_SPOTS.map((spot) => ({
    ...spot,
    lit: false,
    progress: 0,
    glow: 0,
  }));
}

export function createCrystals() {
  return CRYSTAL_SPOTS.map((spot) => ({ ...spot, taken: false, bob: Math.random() * Math.PI * 2 }));
}

export function createStones() {
  return STONE_SPOTS.map((spot) => ({ ...spot, active: false }));
}

export function litCount(beacons) {
  return beacons.reduce((total, beacon) => total + (beacon.lit ? 1 : 0), 0);
}

export function crystalsTaken(crystals) {
  return crystals.reduce((total, crystal) => total + (crystal.taken ? 1 : 0), 0);
}

export function stonesActive(stones) {
  return stones.reduce((total, stone) => total + (stone.active ? 1 : 0), 0);
}

/** What still blocks this beacon from lighting, as a short hint, or null. */
export function beaconBlocker(beacon, crystals, stones) {
  if (beacon.lit) return null;
  if (beacon.island === 'crystal' && crystalsTaken(crystals) < 3) {
    return `Crystal Beacon needs ${3 - crystalsTaken(crystals)} more crystal${3 - crystalsTaken(crystals) === 1 ? '' : 's'} — 水晶灯塔还差 ${3 - crystalsTaken(crystals)} 颗水晶`;
  }
  if (beacon.island === 'ruins' && stonesActive(stones) < 3) {
    return 'Ruins Beacon is sealed — wake the stones I, II, III · 遗迹灯塔被封印了，先按 I、II、III 点亮石碑';
  }
  return null;
}

/**
 * Advance the quest by `dt` seconds. `player` is {x, y, inBoat}, `interact`
 * is whether E is held, `interactPressed` whether E was just pressed.
 * Returns event names the loop should sound or announce: 'lit', 'crystal',
 * 'stone', 'stone-wrong', 'all-lit'.
 */
export function updateQuest(state, dt, interact, interactPressed) {
  const events = [];
  const { player, beacons, crystals, stones } = state;

  // Loose crystals are picked up by walking over them.
  if (!player.inBoat) {
    for (const crystal of crystals) {
      if (!crystal.taken && Math.hypot(crystal.x - player.x, crystal.y - player.y) < 34) {
        crystal.taken = true;
        events.push('crystal');
      }
    }
  }

  // Standing stones wake one E press at a time, in carved order I, II, III.
  if (interactPressed && !player.inBoat) {
    for (const stone of stones) {
      if (Math.hypot(stone.x - player.x, stone.y - player.y) < BEACON.reach) {
        const wanted = stonesActive(stones) + 1;
        if (stone.order === wanted && !stone.active) {
          stone.active = true;
          events.push('stone');
        } else if (!stone.active) {
          for (const other of stones) other.active = false;
          events.push('stone-wrong');
        }
        break;
      }
    }
  }

  // Lighting: hold E beside an unlit, unblocked beacon.
  let nearBeacon = null;
  if (!player.inBoat) {
    for (const beacon of beacons) {
      if (!beacon.lit && Math.hypot(beacon.x - player.x, beacon.y - player.y) < BEACON.reach) {
        nearBeacon = beacon;
        break;
      }
    }
  }
  state.nearBeacon = nearBeacon;
  for (const beacon of beacons) {
    if (beacon === nearBeacon && interact && !beaconBlocker(beacon, crystals, stones)) {
      beacon.progress += dt / BEACON.lightSeconds;
      if (beacon.progress >= 1) {
        beacon.lit = true;
        beacon.progress = 1;
        events.push('lit');
        if (litCount(beacons) === beacons.length) events.push('all-lit');
      }
    } else if (beacon !== nearBeacon) {
      beacon.progress = Math.max(0, beacon.progress - dt * 1.5);
    }
    beacon.glow += ((beacon.lit ? 1 : 0) - beacon.glow) * Math.min(1, dt * 2);
  }
  return events;
}

/** The one-line objective the HUD shows right now. */
export function currentObjective(state) {
  const next = nextBeacon(state.beacons);
  if (!next) return 'All five beacons burn — the network is restored! · 五座灯塔全亮了，灯塔网络恢复了！';
  const blocker = beaconBlocker(next, state.crystals, state.stones);
  if (blocker) return blocker;
  return `Light the ${next.name} · 点亮${next.nameCn} (${litCount(state.beacons)}/5)`;
}
