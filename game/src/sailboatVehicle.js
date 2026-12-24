// The sailboat: the vehicle that crosses the sea. Press E at the dock to
// board, steer with the movement keys, and press E again near a shore to
// step off. The boat only floats on water, so it can never beach itself.
import { BOAT, BEACON } from './config.js';
import { DOCK, blocksBoat, distanceToLand } from './worldMap.js';

export function createBoat() {
  return {
    // Moored in open water south-east of the dock, clear of the bridge strip.
    x: DOCK.x + 8,
    y: DOCK.y + 78,
    angle: -Math.PI / 2,
    vx: 0, vy: 0,
    boarded: false,
    wakeTimer: 0,
  };
}

/** True when the player on foot can board the boat right now. */
export function canBoard(boat, player) {
  return !boat.boarded && Math.hypot(boat.x - player.x, boat.y - player.y) < BEACON.boardReach;
}

/** True when the player in the boat can step onto a nearby shore. */
export function canDisembark(boat) {
  return boat.boarded && distanceToLand(boat.x, boat.y) < BEACON.shoreReach;
}

/**
 * Sail for `dt` seconds. The boat steers toward the movement keys and
 * glides with a little momentum; it stops dead at land and drops a wake
 * particle now and then while moving.
 */
export function updateBoat(boat, move, dt, spawnWake) {
  if (move.x !== 0 || move.y !== 0) {
    const wanted = Math.atan2(move.y, move.x);
    let diff = wanted - boat.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    const turn = Math.max(-BOAT.turnRate * dt, Math.min(BOAT.turnRate * dt, diff));
    boat.angle += turn;
  }
  const thrust = (move.x !== 0 || move.y !== 0) ? 1 : 0;
  boat.vx += Math.cos(boat.angle) * BOAT.accel * thrust * dt;
  boat.vy += Math.sin(boat.angle) * BOAT.accel * thrust * dt;
  // Water drag: the boat coasts, then settles.
  boat.vx *= Math.max(0, 1 - dt * 1.4);
  boat.vy *= Math.max(0, 1 - dt * 1.4);
  const speed = Math.hypot(boat.vx, boat.vy);
  if (speed > BOAT.speed) {
    boat.vx = (boat.vx / speed) * BOAT.speed;
    boat.vy = (boat.vy / speed) * BOAT.speed;
  }
  const nextX = boat.x + boat.vx * dt;
  const nextY = boat.y + boat.vy * dt;
  const r = BOAT.radius;
  // The boat floats and sails under bridges: only islands block it, and it
  // slides along a shore instead of sticking to it.
  if (!blocksBoat(nextX, boat.y) && !blocksBoat(nextX - r, boat.y) && !blocksBoat(nextX + r, boat.y)) {
    boat.x = nextX;
  } else {
    boat.vx = 0;
  }
  if (!blocksBoat(boat.x, nextY) && !blocksBoat(boat.x, nextY - r) && !blocksBoat(boat.x, nextY + r)) {
    boat.y = nextY;
  } else {
    boat.vy = 0;
  }
  boat.wakeTimer -= dt;
  if (speed > 60 && boat.wakeTimer <= 0) {
    boat.wakeTimer = 0.09;
    if (spawnWake) spawnWake(boat.x - Math.cos(boat.angle) * 26, boat.y - Math.sin(boat.angle) * 26);
  }
}

/** Draw the little sailboat: hull, mast, and a cream sail that bellies out. */
export function drawBoat(ctx, boat, time) {
  const bob = Math.sin(time * 1.8) * 2;
  ctx.save();
  ctx.translate(boat.x, boat.y + bob);
  ctx.rotate(boat.angle + Math.PI / 2);
  // Shadow on the water.
  ctx.fillStyle = 'rgba(10, 30, 45, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 4, 22, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hull.
  ctx.fillStyle = '#8a5a32';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(15, -8, 12, 16);
  ctx.quadraticCurveTo(0, 24, -12, 16);
  ctx.quadraticCurveTo(-15, -8, 0, -26);
  ctx.fill();
  ctx.fillStyle = '#a9804f';
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.quadraticCurveTo(10, -8, 8, 12);
  ctx.quadraticCurveTo(0, 18, -8, 12);
  ctx.quadraticCurveTo(-10, -8, 0, -26);
  ctx.fill();
  // Mast and sail.
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, -20);
  ctx.lineTo(0, -52);
  ctx.stroke();
  const belly = 4 + Math.sin(time * 2.2) * 1.5;
  ctx.fillStyle = '#fdf6e0';
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.quadraticCurveTo(belly + 12, -34, 2, -18);
  ctx.quadraticCurveTo(belly - 2, -34, 0, -50);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(0, -50);
  ctx.lineTo(5, -44);
  ctx.lineTo(0, -40);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
