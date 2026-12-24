// The game state: one object the loop steps and the renderer paints. The
// world is built from a seed, so the same seed always builds the same
// archipelago, and the screenshot scenes can stage it deterministically.
import { DAY_LENGTH, WORLD } from './config.js';
import { createRandom } from './random.js';
import { createBeacons, createCrystals, createStones } from './beaconQuest.js';
import { createPlayer } from './playerCharacter.js';
import { createBoat } from './sailboatVehicle.js';
import { scatterDecorations, LANDMARKS } from './worldMap.js';

export function createState(seed = 1) {
  const random = createRandom(seed);
  const beacons = createBeacons();
  const crystals = createCrystals();
  const stones = createStones();
  // Keep decorations clear of beacons, landmarks, the dock and the stones.
  const keepClear = [
    ...beacons.map((beacon) => ({ x: beacon.x, y: beacon.y, r: 120 })),
    ...LANDMARKS.map((landmark) => ({ x: landmark.x, y: landmark.y, r: 90 })),
    ...crystals.map((crystal) => ({ x: crystal.x, y: crystal.y, r: 60 })),
    ...stones.map((stone) => ({ x: stone.x, y: stone.y, r: 70 })),
    { x: 955, y: 1900, r: 130 },
    { x: 520, y: 1900, r: 160 },
  ];
  const decorations = scatterDecorations(random, keepClear);
  // Sea sparkles, seeded across the whole world.
  const seaSparkles = [];
  for (let i = 0; i < 240; i += 1) {
    seaSparkles.push({
      x: random() * WORLD.width,
      y: random() * WORLD.height,
      s: random() * 3,
      phase: random() * Math.PI * 2,
    });
  }
  return {
    seed,
    random,
    screen: 'title',
    time: 0,
    elapsed: 0,
    timeOfDay: 0.42, // golden hour: the sun low, the light warm
    player: createPlayer(520, 1960),
    boat: createBoat(),
    beacons,
    crystals,
    stones,
    decorations,
    seaSparkles,
    particles: [],
    camera: { x: 520, y: 1900, zoom: 1 },
    nearBeacon: null,
    message: '',
    messageUntil: 0,
    bestTime: null,
    fireflyTimer: 0,
    sparkleTimer: 0,
  };
}

/** Push a particle into the state's pool (capped, so it cannot grow). */
export function spawnParticle(state, particle) {
  if (state.particles.length > 320) state.particles.shift();
  state.particles.push({
    vx: 0, vy: 0,
    life: 1, maxLife: 1,
    size: 3,
    kind: 'sparkle',
    ...particle,
  });
}

/** Step every particle, and spawn ambient ones: fireflies at night, flame wisps over lit beacons. */
export function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const particle = state.particles[i];
    particle.life -= dt;
    if (particle.life <= 0) {
      state.particles.splice(i, 1);
      continue;
    }
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    if (particle.kind === 'firefly') {
      particle.vx += (Math.random() - 0.5) * 30 * dt;
      particle.vy += (Math.random() - 0.5) * 30 * dt;
    }
    if (particle.kind === 'flame' || particle.kind === 'beam') {
      particle.vy -= 26 * dt;
    }
  }
  // Fireflies gather near trees once the light fades.
  const night = state.timeOfDay > 0.55 || state.timeOfDay < 0.12;
  state.fireflyTimer -= dt;
  if (night && state.fireflyTimer <= 0 && state.decorations.trees.length > 0) {
    state.fireflyTimer = 0.4;
    const tree = state.decorations.trees[Math.floor(state.random() * state.decorations.trees.length)];
    spawnParticle(state, {
      kind: 'firefly',
      x: tree.x + (state.random() - 0.5) * 60,
      y: tree.y + (state.random() - 0.5) * 40,
      vx: (state.random() - 0.5) * 12,
      vy: (state.random() - 0.5) * 8,
      life: 3 + state.random() * 2,
      maxLife: 5,
      size: 2 + state.random() * 1.5,
    });
  }
  // Lit beacons breathe out sparks.
  for (const beacon of state.beacons) {
    if (!beacon.lit) continue;
    if (state.random() < dt * 6) {
      spawnParticle(state, {
        kind: 'flame',
        x: beacon.x + (state.random() - 0.5) * 16,
        y: beacon.y - 46,
        vx: (state.random() - 0.5) * 8,
        vy: -14 - state.random() * 12,
        life: 0.9,
        maxLife: 0.9,
        size: 2.5,
      });
    }
  }
}

/** Advance the clock: the day/night cycle and the elapsed play time. */
export function advanceClock(state, dt, playing) {
  state.time += dt;
  state.timeOfDay = (state.timeOfDay + dt / DAY_LENGTH) % 1;
  if (playing) state.elapsed += dt;
}

/** Show a toast message above the HUD for `seconds`. */
export function showMessage(state, text, seconds = 3.5) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}
