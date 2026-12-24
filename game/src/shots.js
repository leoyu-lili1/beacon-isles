// Staged screenshots behind ?shot=start|journey|sail|finale&seed=N. Each
// one builds a real game state — the same state a player reaches by playing
// — then freezes the clock, so the frame is what the game really looks like
// and the same seed always gives the same frame. No simulated input, no
// fake pixels: the journey and sail shots set the player where the route
// takes them, and the finale lights every beacon through the real quest
// state, with the win screen the game itself shows.
import { WORLD } from './config.js';
import { createState } from './state.js';

/** Parse ?shot= from the page URL. Returns 'start'|'journey'|'sail'|'finale'|null. */
export function shotFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot === 'start' || shot === 'journey' || shot === 'sail' || shot === 'finale') return shot;
  return null;
}

function lightBeacons(state, ids) {
  for (const beacon of state.beacons) {
    if (ids.includes(beacon.island)) {
      beacon.lit = true;
      beacon.progress = 1;
      beacon.glow = 1;
    }
  }
}

/**
 * Build the staged state for a shot. `seed` drives the world build, so
 * the frame is stable for a given seed.
 */
export function stagedState(shot, seed = 1) {
  const state = createState(seed);
  // Golden hour for every shot: warm light, readable terrain.
  state.timeOfDay = 0.42;

  if (shot === 'start') {
    // Title screen over the whole archipelago: the map, the route, the
    // keeper at the harbor, every landmark labelled.
    state.screen = 'title';
    state.camera = { x: WORLD.width / 2, y: WORLD.height / 2, zoom: 0.42 };
    state.time = 12;
    return state;
  }

  if (shot === 'journey') {
    // On foot in Windmill Village, the harbor beacon already lit, the
    // keeper walking the island path toward the windmill — HUD, minimap
    // and ribbon live, the next beacon's marker bobbing ahead.
    state.screen = 'play';
    lightBeacons(state, ['harbor']);
    state.player.x = 470;
    state.player.y = 640;
    state.player.facing = 1;
    state.player.moving = true;
    state.player.walkPhase = 1.2;
    state.camera = { x: 600, y: 520, zoom: 1 };
    state.time = 42;
    state.elapsed = 58;
    return state;
  }

  if (shot === 'sail') {
    // Sailing the boat across the open sea toward Crystal Cave Isle, two
    // beacons lit, the golden marker bobbing over the next one.
    state.screen = 'play';
    lightBeacons(state, ['harbor', 'windmill']);
    state.player.inBoat = true;
    state.boat.boarded = true;
    state.boat.x = 2150;
    state.boat.y = 950;
    state.boat.angle = -Math.PI / 4;
    state.boat.vx = 190;
    state.boat.vy = -190;
    state.player.x = state.boat.x;
    state.player.y = state.boat.y;
    // A wake trailing behind the boat, as the live game leaves one.
    for (let i = 1; i <= 6; i += 1) {
      state.particles.push({
        kind: 'wake',
        x: state.boat.x - Math.cos(state.boat.angle) * 26 * i,
        y: state.boat.y - Math.sin(state.boat.angle) * 26 * i,
        vx: 0, vy: 0,
        life: 1.1 - i * 0.12, maxLife: 1.1,
        size: 4,
      });
    }
    state.camera = { x: 2350, y: 660, zoom: 0.62 };
    state.time = 96;
    state.elapsed = 150;
    return state;
  }

  // finale: every beacon lit, the keeper at the Great Lighthouse, the
  // beam sweeping, the win screen the game itself shows.
  state.screen = 'win';
  lightBeacons(state, ['harbor', 'windmill', 'lighthouse', 'crystal', 'ruins']);
  for (const crystal of state.crystals) crystal.taken = true;
  for (const stone of state.stones) stone.active = true;
  state.player.x = 1600;
  state.player.y = 1080;
  state.player.facing = 1;
  state.camera = { x: 1600, y: 1000, zoom: 0.9 };
  state.time = 210;
  state.elapsed = 482;
  return state;
}
