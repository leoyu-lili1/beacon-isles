// Landmark lore: the short story each place tells on the world map, and
// the hint the HUD shows when the player stands near it.
export const LANDMARK_LORE = {
  'harbor-town': {
    title: 'Harbor Town · 港湾镇',
    lore: 'Salt in the air, gulls on the roofs. The keeper’s house still keeps a spare lantern — light the harbor beacon to begin.',
  },
  dock: {
    title: 'Old Dock · 旧码头',
    lore: 'A sturdy little sailboat bobs at the pier. Board it with E and the whole sea is a shortcut.',
  },
  windmill: {
    title: 'Windmill · 风车',
    lore: 'Its sails turn the same wind that once carried the beacon light from isle to isle. The beacon stands beside it.',
  },
  fields: {
    title: 'Golden Fields · 金麦田',
    lore: 'Wheat the colour of lantern light. Villagers say the fields ripen fastest when all five beacons burn.',
  },
  lighthouse: {
    title: 'The Great Lighthouse · 大灯塔',
    lore: 'The last light of the network. When its beam wakes, every ship for a hundred miles finds its way home.',
  },
  peak: {
    title: 'Beacon Peak · 灯塔峰顶',
    lore: 'From this height the whole archipelago fits in one glance — five islands, one route, one promise.',
  },
  'crystal-cave': {
    title: 'Crystal Cave · 水晶洞',
    lore: 'The cave hums. Three loose crystals lie nearby; carry them to the beacon and it will drink their light.',
  },
  'shimmer-shore': {
    title: 'Shimmer Shore · 微光岸',
    lore: 'The sand glitters where the cave’s light leaks through the rock. Sailors steer by it on moonless nights.',
  },
  ruins: {
    title: 'Ancient Ruins · 古遗迹',
    lore: 'Older than the town, older than the lighthouse. Three standing stones guard the beacon — wake them in order: I, then II, then III.',
  },
  'stone-circle': {
    title: 'Stone Circle · 石环',
    lore: 'The stones remember the order even when travellers forget. Touch them in the order the carvings show.',
  },
};

/** The lore entry for the landmark nearest to a point, within `reach`, or null. */
export function loreNear(landmarks, x, y, reach = 300) {
  let best = null;
  let bestDist = reach;
  for (const landmark of landmarks) {
    const dist = Math.hypot(landmark.x - x, landmark.y - y);
    if (dist < bestDist) {
      bestDist = dist;
      best = landmark;
    }
  }
  return best ? LANDMARK_LORE[best.id] ?? null : null;
}
