// The renderer: the sea, the islands, the bridges, the landmarks, the
// beacons and their beams, the route ribbon, the boat, the keeper, the
// particles, and the day's light — all drawn in code, no image files.
// The camera transform is set once per frame; everything else draws in
// world coordinates, and the HUD draws after the transform is reset.
import { FONT, PALETTE, WORLD } from './config.js';
import { BRIDGES, ISLANDS, LANDMARKS } from './worldMap.js';
import { drawRouteRibbon, litThroughCount, nextBeacon, routeWaypoints } from './routeRibbon.js';
import { drawBoat } from './sailboatVehicle.js';
import { drawPlayer } from './playerCharacter.js';

const TAU = Math.PI * 2;

/** How dark and how warm the light is at this time of day (0..1). */
export function daylight(timeOfDay) {
  const sun = Math.cos((timeOfDay - 0.25) * TAU); // 1 at noon, -1 at midnight
  const dark = Math.max(0, 0.42 - 0.42 * sun);
  const warmth = Math.exp(-Math.pow((timeOfDay - 0.46) / 0.09, 2)) * 0.16
    + Math.exp(-Math.pow((timeOfDay - 0.04) / 0.07, 2)) * 0.12;
  return { dark, warmth };
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

function drawSea(ctx, state, view) {
  const cam = state.camera;
  const left = cam.x - view.width / 2 / cam.zoom - 40;
  const top = cam.y - view.height / 2 / cam.zoom - 40;
  const right = cam.x + view.width / 2 / cam.zoom + 40;
  const bottom = cam.y + view.height / 2 / cam.zoom + 40;
  const grad = ctx.createLinearGradient(0, top, 0, bottom);
  grad.addColorStop(0, PALETTE.seaShallow);
  grad.addColorStop(1, PALETTE.seaDeep);
  ctx.fillStyle = grad;
  ctx.fillRect(left, top, right - left, bottom - top);
  // Slow rolling wave lines.
  ctx.strokeStyle = 'rgba(191, 233, 242, 0.16)';
  ctx.lineWidth = 2;
  for (let y = Math.floor(top / 90) * 90; y < bottom; y += 90) {
    ctx.beginPath();
    for (let x = left; x <= right; x += 60) {
      const wave = Math.sin(x * 0.012 + state.time * 0.9 + y * 0.05) * 6;
      if (x === left) ctx.moveTo(x, y + wave);
      else ctx.lineTo(x, y + wave);
    }
    ctx.stroke();
  }
  // Sea sparkles, seeded across the world, twinkling with time.
  for (const sparkle of state.seaSparkles) {
    if (sparkle.x < left || sparkle.x > right || sparkle.y < top || sparkle.y > bottom) continue;
    const twinkle = 0.25 + 0.55 * Math.abs(Math.sin(state.time * 1.6 + sparkle.phase));
    ctx.fillStyle = `rgba(191, 233, 242, ${twinkle.toFixed(2)})`;
    ctx.fillRect(sparkle.x - 2, sparkle.y - 1, 4 + sparkle.s, 2);
    ctx.fillRect(sparkle.x - 1, sparkle.y - 2, 2, 4 + sparkle.s);
  }
}

function drawIsland(ctx, island, state) {
  // Sand rim, then grass, then meadow patches.
  ctx.fillStyle = PALETTE.sand;
  ellipse(ctx, island.cx, island.cy, island.rx + 24, island.ry + 24);
  ctx.fill();
  ctx.fillStyle = island.grass;
  ellipse(ctx, island.cx, island.cy, island.rx, island.ry);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
  ellipse(ctx, island.cx - island.rx * 0.25, island.cy - island.ry * 0.3, island.rx * 0.45, island.ry * 0.4);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 60, 20, 0.08)';
  ellipse(ctx, island.cx + island.rx * 0.3, island.cy + island.ry * 0.25, island.rx * 0.4, island.ry * 0.35);
  ctx.fill();
}

function drawBridges(ctx) {
  for (const bridge of BRIDGES) {
    ctx.strokeStyle = PALETTE.bridge;
    ctx.lineWidth = bridge.half * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bridge.a.x, bridge.a.y);
    ctx.lineTo(bridge.b.x, bridge.b.y);
    ctx.stroke();
    // Planks across the bridge.
    ctx.strokeStyle = 'rgba(60, 40, 20, 0.35)';
    ctx.lineWidth = 2;
    const len = Math.hypot(bridge.b.x - bridge.a.x, bridge.b.y - bridge.a.y);
    const steps = Math.floor(len / 26);
    const nx = (bridge.b.y - bridge.a.y) / len;
    const ny = -(bridge.b.x - bridge.a.x) / len;
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const x = bridge.a.x + (bridge.b.x - bridge.a.x) * t;
      const y = bridge.a.y + (bridge.b.y - bridge.a.y) * t;
      ctx.beginPath();
      ctx.moveTo(x - nx * bridge.half, y - ny * bridge.half);
      ctx.lineTo(x + nx * bridge.half, y + ny * bridge.half);
      ctx.stroke();
    }
    // Rails.
    ctx.strokeStyle = PALETTE.bridgeRail;
    ctx.lineWidth = 4;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bridge.a.x + nx * bridge.half * side, bridge.a.y + ny * bridge.half * side);
      ctx.lineTo(bridge.b.x + nx * bridge.half * side, bridge.b.y + ny * bridge.half * side);
      ctx.stroke();
    }
  }
}

function drawRoads(ctx, state) {
  ctx.strokeStyle = PALETTE.road;
  ctx.lineWidth = 16;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const island of ISLANDS) {
    const beacon = state.beacons.find((item) => item.island === island.id);
    if (!beacon) continue;
    ctx.beginPath();
    ctx.moveTo(island.cx, island.cy);
    ctx.lineTo(beacon.x, beacon.y);
    ctx.stroke();
  }
}

function drawTree(ctx, x, y, s) {
  ctx.fillStyle = '#5f4630';
  ctx.fillRect(x - 2.5 * s, y - 2 * s, 5 * s, 12 * s);
  ctx.fillStyle = PALETTE.forest;
  ctx.beginPath();
  ctx.arc(x, y - 12 * s, 13 * s, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#4c9153';
  ctx.beginPath();
  ctx.arc(x - 6 * s, y - 16 * s, 8 * s, 0, TAU);
  ctx.arc(x + 6 * s, y - 15 * s, 7 * s, 0, TAU);
  ctx.fill();
}

function drawRock(ctx, x, y, s) {
  ctx.fillStyle = PALETTE.rock;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y + 4 * s);
  ctx.lineTo(x - 6 * s, y - 7 * s);
  ctx.lineTo(x + 5 * s, y - 8 * s);
  ctx.lineTo(x + 11 * s, y + 3 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.rockDark;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y + 4 * s);
  ctx.lineTo(x + 11 * s, y + 3 * s);
  ctx.lineTo(x + 6 * s, y + 7 * s);
  ctx.lineTo(x - 6 * s, y + 7 * s);
  ctx.closePath();
  ctx.fill();
}

function drawHouse(ctx, x, y, roof, s = 1) {
  ctx.fillStyle = 'rgba(20, 30, 20, 0.25)';
  ellipse(ctx, x, y + 14 * s, 24 * s, 6 * s);
  ctx.fill();
  ctx.fillStyle = PALETTE.wall;
  ctx.fillRect(x - 18 * s, y - 12 * s, 36 * s, 26 * s);
  ctx.fillStyle = roof;
  ctx.beginPath();
  ctx.moveTo(x - 22 * s, y - 12 * s);
  ctx.lineTo(x, y - 30 * s);
  ctx.lineTo(x + 22 * s, y - 12 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#3a2c1e';
  ctx.fillRect(x - 5 * s, y + 2 * s, 10 * s, 12 * s);
  ctx.fillStyle = '#ffe9a8';
  ctx.fillRect(x - 13 * s, y - 6 * s, 7 * s, 7 * s);
  ctx.fillRect(x + 6 * s, y - 6 * s, 7 * s, 7 * s);
}

function drawWindmill(ctx, x, y, time) {
  ctx.fillStyle = 'rgba(20, 30, 20, 0.25)';
  ellipse(ctx, x, y + 34, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(x - 16, y + 34);
  ctx.lineTo(x - 10, y - 30);
  ctx.lineTo(x + 10, y - 30);
  ctx.lineTo(x + 16, y + 34);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.roofTeal;
  ctx.beginPath();
  ctx.moveTo(x - 12, y - 30);
  ctx.lineTo(x, y - 44);
  ctx.lineTo(x + 12, y - 30);
  ctx.closePath();
  ctx.fill();
  // Four sails, turning slowly with the wind.
  const angle = time * 0.5;
  ctx.save();
  ctx.translate(x, y - 30);
  ctx.rotate(angle);
  ctx.fillStyle = '#fdf6e0';
  for (let i = 0; i < 4; i += 1) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(7, -14);
    ctx.lineTo(7, -46);
    ctx.lineTo(0, -50);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#5f4630';
  ctx.beginPath();
  ctx.arc(x, y - 30, 5, 0, TAU);
  ctx.fill();
}

function drawLighthouse(ctx, x, y, time, lit) {
  ctx.fillStyle = 'rgba(20, 30, 20, 0.3)';
  ellipse(ctx, x, y + 52, 40, 10);
  ctx.fill();
  // Striped tower.
  for (let i = 0; i < 5; i += 1) {
    const top = y - 96 + i * 30;
    ctx.fillStyle = i % 2 === 0 ? '#f2e6c8' : PALETTE.roofRed;
    ctx.beginPath();
    ctx.moveTo(x - 26 + i * 1.5, top + 30);
    ctx.lineTo(x - 24 + i * 1.5, top);
    ctx.lineTo(x + 24 - i * 1.5, top);
    ctx.lineTo(x + 26 - i * 1.5, top + 30);
    ctx.closePath();
    ctx.fill();
  }
  // Lamp room.
  ctx.fillStyle = '#2b2620';
  ctx.fillRect(x - 20, y - 118, 40, 24);
  ctx.fillStyle = lit ? '#ffe9a8' : '#8a8f98';
  ctx.fillRect(x - 15, y - 113, 30, 14);
  ctx.fillStyle = PALETTE.roofRed;
  ctx.beginPath();
  ctx.moveTo(x - 23, y - 118);
  ctx.lineTo(x, y - 136);
  ctx.lineTo(x + 23, y - 118);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    const pulse = 0.5 + 0.2 * Math.sin(time * 2);
    const glow = ctx.createRadialGradient(x, y - 106, 4, x, y - 106, 90);
    glow.addColorStop(0, `rgba(255, 233, 168, ${pulse.toFixed(2)})`);
    glow.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 106, 90, 0, TAU);
    ctx.fill();
    // The sweeping beam, rotating slowly across the sea.
    const beamAngle = -Math.PI / 2 + Math.sin(time * 0.25) * 0.9;
    ctx.save();
    ctx.translate(x, y - 106);
    ctx.rotate(beamAngle + Math.PI / 2);
    const beam = ctx.createLinearGradient(0, 0, 0, -900);
    beam.addColorStop(0, 'rgba(255, 233, 168, 0.35)');
    beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(14, 0);
    ctx.lineTo(90, -900);
    ctx.lineTo(-90, -900);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
}

function drawCrystalCave(ctx, x, y, time) {
  ctx.fillStyle = '#4a3f55';
  ctx.beginPath();
  ctx.moveTo(x - 70, y + 30);
  ctx.quadraticCurveTo(x - 60, y - 50, x, y - 58);
  ctx.quadraticCurveTo(x + 60, y - 50, x + 70, y + 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1d1626';
  ctx.beginPath();
  ctx.moveTo(x - 44, y + 28);
  ctx.quadraticCurveTo(x - 38, y - 30, x, y - 36);
  ctx.quadraticCurveTo(x + 38, y - 30, x + 44, y + 28);
  ctx.closePath();
  ctx.fill();
  // Crystals glinting inside the mouth.
  for (let i = -1; i <= 1; i += 1) {
    const cx = x + i * 22;
    const cy = y + 8 + Math.abs(i) * 6 + Math.sin(time * 2 + i) * 2;
    ctx.fillStyle = PALETTE.crystal;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx, cy + 10);
    ctx.lineTo(cx - 7, cy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 14);
    ctx.lineTo(cx + 3, cy - 2);
    ctx.lineTo(cx, cy + 2);
    ctx.lineTo(cx - 3, cy - 2);
    ctx.closePath();
    ctx.fill();
  }
}

function drawRuins(ctx, x, y) {
  // Broken columns and a fallen lintel.
  const columns = [[-70, 20], [-30, -6], [15, 8], [60, -12]];
  for (const [dx, dy] of columns) {
    const h = 34 + ((dx * 7) % 20 + 20) % 20;
    ctx.fillStyle = '#c9b896';
    ctx.fillRect(x + dx - 8, y + dy - h, 16, h);
    ctx.fillStyle = '#a89878';
    ctx.fillRect(x + dx - 11, y + dy - h - 6, 22, 7);
    ctx.fillRect(x + dx - 11, y + dy - 2, 22, 6);
  }
  ctx.fillStyle = '#b3a284';
  ctx.save();
  ctx.translate(x + 10, y + 26);
  ctx.rotate(0.22);
  ctx.fillRect(-34, -6, 68, 12);
  ctx.restore();
}

function drawBeacon(ctx, beacon, time) {
  const { x, y } = beacon;
  const lit = beacon.lit;
  // Stone base.
  ctx.fillStyle = 'rgba(20, 30, 20, 0.28)';
  ellipse(ctx, x, y + 16, 30, 8);
  ctx.fill();
  ctx.fillStyle = '#8a8f98';
  ctx.beginPath();
  ctx.moveTo(x - 18, y + 14);
  ctx.lineTo(x - 12, y - 26);
  ctx.lineTo(x + 12, y - 26);
  ctx.lineTo(x + 18, y + 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5f636b';
  ctx.beginPath();
  ctx.moveTo(x - 24, y - 24);
  ctx.lineTo(x + 24, y - 24);
  ctx.lineTo(x + 18, y - 34);
  ctx.lineTo(x - 18, y - 34);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    // Flame and glow.
    const flicker = 1 + 0.18 * Math.sin(time * 9 + x);
    const glow = ctx.createRadialGradient(x, y - 44, 4, x, y - 44, 70);
    glow.addColorStop(0, 'rgba(255, 215, 106, 0.6)');
    glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 44, 70, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(x, y - 62 * flicker);
    ctx.quadraticCurveTo(x + 12, y - 44, x + 6, y - 32);
    ctx.quadraticCurveTo(x, y - 38, x - 6, y - 32);
    ctx.quadraticCurveTo(x - 12, y - 44, x, y - 62 * flicker);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(x, y - 52 * flicker);
    ctx.quadraticCurveTo(x + 7, y - 40, x + 3, y - 32);
    ctx.quadraticCurveTo(x, y - 36, x - 3, y - 32);
    ctx.quadraticCurveTo(x - 7, y - 40, x, y - 52 * flicker);
    ctx.fill();
    // A rising column of light.
    const beam = ctx.createLinearGradient(0, y - 60, 0, y - 420);
    beam.addColorStop(0, 'rgba(255, 233, 168, 0.30)');
    beam.addColorStop(1, 'rgba(255, 233, 168, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(x - 10, y - 420, 20, 360);
  } else {
    // Cold, empty brazier.
    ctx.fillStyle = '#3a3f47';
    ctx.beginPath();
    ctx.ellipse(x, y - 34, 16, 6, 0, 0, TAU);
    ctx.fill();
    if (beacon.progress > 0) {
      // The lighting channel, as a rising ring.
      ctx.strokeStyle = '#ffd76a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y - 40, 26, -Math.PI / 2, -Math.PI / 2 + beacon.progress * TAU);
      ctx.stroke();
    }
  }
}

function drawCrystal(ctx, crystal, time) {
  if (crystal.taken) return;
  const bob = Math.sin(time * 2 + crystal.bob) * 3;
  const x = crystal.x;
  const y = crystal.y + bob;
  const glow = ctx.createRadialGradient(x, y, 2, x, y, 26);
  glow.addColorStop(0, 'rgba(127, 227, 240, 0.5)');
  glow.addColorStop(1, 'rgba(127, 227, 240, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 26, 0, TAU);
  ctx.fill();
  ctx.fillStyle = PALETTE.crystal;
  ctx.beginPath();
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x + 9, y);
  ctx.lineTo(x, y + 12);
  ctx.lineTo(x - 9, y);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e8fdff';
  ctx.beginPath();
  ctx.moveTo(x, y - 16);
  ctx.lineTo(x + 4, y - 2);
  ctx.lineTo(x, y + 3);
  ctx.lineTo(x - 4, y - 2);
  ctx.closePath();
  ctx.fill();
}

const ROMAN = { 1: 'I', 2: 'II', 3: 'III' };

function drawStone(ctx, stone, time) {
  const { x, y } = stone;
  ctx.fillStyle = 'rgba(20, 30, 20, 0.28)';
  ellipse(ctx, x, y + 22, 22, 6);
  ctx.fill();
  ctx.fillStyle = stone.active ? '#9db8c9' : '#8a8f98';
  ctx.beginPath();
  ctx.moveTo(x - 14, y + 22);
  ctx.quadraticCurveTo(x - 16, y - 18, x - 8, y - 30);
  ctx.quadraticCurveTo(x, y - 36, x + 8, y - 30);
  ctx.quadraticCurveTo(x + 16, y - 18, x + 14, y + 22);
  ctx.closePath();
  ctx.fill();
  if (stone.active) {
    const glow = ctx.createRadialGradient(x, y - 10, 4, x, y - 10, 44);
    glow.addColorStop(0, 'rgba(127, 227, 240, 0.55)');
    glow.addColorStop(1, 'rgba(127, 227, 240, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y - 10, 44, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = stone.active ? '#e8fdff' : '#3a3f47';
  ctx.font = `700 16px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText(ROMAN[stone.order], x, y - 6);
}

function drawLandmarkLabel(ctx, landmark, time) {
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  const w = ctx.measureText(landmark.label).width;
  ctx.fillStyle = 'rgba(12, 18, 30, 0.66)';
  ctx.beginPath();
  ctx.roundRect(landmark.x - w / 2 - 7, landmark.y - 58, w + 14, 19, 9);
  ctx.fill();
  ctx.fillStyle = PALETTE.text;
  ctx.textAlign = 'center';
  ctx.fillText(landmark.label, landmark.x, landmark.y - 44);
  ctx.restore();
}

function drawParticles(ctx, state) {
  for (const particle of state.particles) {
    const t = particle.life / particle.maxLife;
    const alpha = Math.max(0, Math.min(1, t));
    if (particle.kind === 'firefly') {
      ctx.fillStyle = `rgba(255, 240, 140, ${(alpha * 0.9).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'flame') {
      ctx.fillStyle = `rgba(255, ${160 + Math.floor(60 * t)}, 60, ${(alpha * 0.8).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * t + 1, 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'wake') {
      ctx.fillStyle = `rgba(191, 233, 242, ${(alpha * 0.55).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (1 + (1 - t) * 2), 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'beam') {
      ctx.fillStyle = `rgba(255, 233, 168, ${(alpha * 0.7).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size, 0, TAU);
      ctx.fill();
    }
  }
}

/** The whole world, in world coordinates, under the camera transform. */
export function drawWorld(ctx, state, view) {
  const cam = state.camera;
  ctx.save();
  ctx.translate(view.width / 2, view.height / 2);
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);

  drawSea(ctx, state, view);
  for (const island of ISLANDS) drawIsland(ctx, island, state);
  drawRoads(ctx, state);
  drawBridges(ctx);

  // Route ribbon, painted on the ground before the landmarks.
  const waypoints = routeWaypoints(state.beacons);
  drawRouteRibbon(ctx, waypoints, litThroughCount(state.beacons), state.time);

  // Decorations, sorted by y so nearer things overlap farther ones.
  const decorations = [];
  for (const tree of state.decorations.trees) decorations.push({ kind: 'tree', ...tree });
  for (const rock of state.decorations.rocks) decorations.push({ kind: 'rock', ...rock });
  for (const flower of state.decorations.flowers) decorations.push({ kind: 'flower', ...flower });
  decorations.sort((a, b) => a.y - b.y);
  for (const item of decorations) {
    if (item.kind === 'tree') drawTree(ctx, item.x, item.y, item.s);
    else if (item.kind === 'rock') drawRock(ctx, item.x, item.y, item.s);
    else {
      ctx.fillStyle = '#e8a0c0';
      ctx.beginPath();
      ctx.arc(item.x, item.y, 3 * item.s, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(item.x + 6 * item.s, item.y + 2 * item.s, 2.5 * item.s, 0, TAU);
      ctx.fill();
    }
  }

  // Town, village, cave, ruins and lighthouse.
  drawHouse(ctx, 400, 1830, PALETTE.roofRed);
  drawHouse(ctx, 470, 1900, PALETTE.roofBlue, 1.1);
  drawHouse(ctx, 380, 1970, PALETTE.roofTeal, 0.9);
  drawHouse(ctx, 620, 1980, PALETTE.roofRed, 0.95);
  drawHouse(ctx, 330, 1880, PALETTE.roofBlue, 0.85);
  drawHouse(ctx, 420, 560, PALETTE.roofTeal);
  drawHouse(ctx, 800, 620, PALETTE.roofRed, 0.9);
  drawHouse(ctx, 500, 680, PALETTE.roofBlue, 0.95);
  drawWindmill(ctx, 700, 470, state.time);
  drawCrystalCave(ctx, 2560, 640, state.time);
  drawRuins(ctx, 2580, 1780);
  drawLighthouse(ctx, 1600, 990, state.time, state.beacons.find((b) => b.island === 'lighthouse').lit);

  // Quest pieces.
  for (const crystal of state.crystals) drawCrystal(ctx, crystal, state.time);
  for (const stone of state.stones) drawStone(ctx, stone, state.time);
  for (const beacon of state.beacons) drawBeacon(ctx, beacon, state.time);

  // Next-beacon marker: a bobbing golden arrow over the beacon to visit.
  const next = nextBeacon(state.beacons);
  if (next && state.screen === 'play') {
    const bob = Math.sin(state.time * 3) * 5;
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(next.x, next.y - 96 + bob);
    ctx.lineTo(next.x - 10, next.y - 112 + bob);
    ctx.lineTo(next.x + 10, next.y - 112 + bob);
    ctx.closePath();
    ctx.fill();
  }

  drawBoat(ctx, state.boat, state.time);
  if (!state.player.inBoat) drawPlayer(ctx, state.player, state.time);
  drawParticles(ctx, state);

  // Landmark labels, only when the camera is pulled back enough to read.
  if (cam.zoom <= 0.62) {
    for (const landmark of LANDMARKS) drawLandmarkLabel(ctx, landmark, state.time);
  }

  ctx.restore();

  // The day's light, over everything.
  const light = daylight(state.timeOfDay);
  if (light.dark > 0.01) {
    ctx.fillStyle = `rgba(8, 16, 48, ${light.dark.toFixed(2)})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  if (light.warmth > 0.01) {
    ctx.fillStyle = `rgba(255, 140, 60, ${light.warmth.toFixed(2)})`;
    ctx.fillRect(0, 0, view.width, view.height);
  }
  // A soft vignette, so the frame holds together.
  const vignette = ctx.createRadialGradient(
    view.width / 2, view.height / 2, Math.min(view.width, view.height) * 0.45,
    view.width / 2, view.height / 2, Math.max(view.width, view.height) * 0.75,
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(1, 'rgba(10, 10, 30, 0.28)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, view.width, view.height);
}

function overlayPanel(ctx, view, title, lines, prompt) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 18, 30, 0.55)';
  ctx.fillRect(0, 0, view.width, view.height);
  ctx.textAlign = 'center';
  const titleLines = Array.isArray(title) ? title : [title];
  const titleSize = titleLines.length > 1 ? 40 : 52;
  ctx.fillStyle = PALETTE.title;
  ctx.font = `700 ${titleSize}px ${FONT}`;
  titleLines.forEach((line, i) => {
    ctx.fillText(line, view.width / 2, view.height * 0.30 + i * (titleSize + 8));
  });
  const bodyTop = view.height * 0.30 + titleLines.length * (titleSize + 8) + 10;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `19px ${FONT}`;
  lines.forEach((line, i) => {
    ctx.fillText(line, view.width / 2, bodyTop + i * 30);
  });
  ctx.fillStyle = PALETTE.title;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText(prompt, view.width / 2, bodyTop + lines.length * 30 + 40);
  ctx.restore();
}

/** The title as a floating card: the world stays bright behind it, for the cover shot. */
export function drawTitleCard(ctx, state, view) {
  ctx.save();
  ctx.textAlign = 'center';
  const cardW = 780;
  const cardH = 300;
  const cardX = (view.width - cardW) / 2;
  const cardY = (view.height - cardH) / 2 - 20;
  ctx.fillStyle = 'rgba(12, 18, 30, 0.62)';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.title;
  ctx.font = `700 50px ${FONT}`;
  ctx.fillText('Beacon Isles · 灯塔群岛', view.width / 2, cardY + 72);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `18px ${FONT}`;
  ctx.fillText('Five islands. Five dark beacons. One keeper with a lantern.', view.width / 2, cardY + 118);
  ctx.fillText('Walk the bridges, sail the sea, and light them all.', view.width / 2, cardY + 148);
  ctx.fillText('WASD / Arrows — walk · Shift — run · E — board, light, wake stones', view.width / 2, cardY + 196);
  ctx.fillText('M — world map · P — pause · N — mute', view.width / 2, cardY + 224);
  ctx.fillStyle = PALETTE.title;
  ctx.font = `700 20px ${FONT}`;
  ctx.fillText('Press Space or click to begin · 按空格开始', view.width / 2, cardY + 268);
  ctx.restore();
}

export function drawTitle(ctx, state, view) {
  overlayPanel(ctx, view, 'Beacon Isles · 灯塔群岛', [
    'Five islands. Five dark beacons. One keeper with a lantern.',
    'Walk the bridges, sail the sea, and light them all —',
    'the network wakes, and every ship finds its way home.',
    '',
    'WASD / Arrows — walk · Shift — run · E — board, light, wake stones',
    'M — world map · P — pause · N — mute',
  ], 'Press Space or click to begin · 按空格开始');
}

export function drawPaused(ctx, state, view) {
  overlayPanel(ctx, view, 'Paused · 暂停', [
    'The islands wait for you.',
  ], 'Press P or Space to keep going · 按 P 继续');
}

export function drawWin(ctx, state, view) {
  const minutes = Math.floor(state.elapsed / 60);
  const seconds = Math.floor(state.elapsed % 60);
  overlayPanel(ctx, view, ['The Beacon Network Burns Bright!', '灯塔网络恢复了！'], [
    'All five beacons burn. From Harbor Town to the Great Lighthouse,',
    'the light runs island to island again — and every ship finds home.',
    '',
    `Finished in ${minutes}:${String(seconds).padStart(2, '0')} · 用时 ${minutes}分${seconds}秒`,
    'Best time saved on this browser.',
  ], 'Press R to sail again · 按 R 再玩一次');
}
