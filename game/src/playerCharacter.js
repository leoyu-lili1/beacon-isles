// The player character on foot: WASD or arrow keys to walk, Shift to run,
// with simple acceleration, sliding collision against water, and a walk
// cycle that swings the legs and bobs the lantern.
import { PLAYER } from './config.js';
import { isLand } from './worldMap.js';

export function createPlayer(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    facing: 1, // -1 left, 1 right, for the sprite's flip
    moving: false,
    running: false,
    walkPhase: 0,
    inBoat: false,
  };
}

/**
 * Move the player for `dt` seconds from the input vector. On foot the
 * player may only stand on land: each axis is tried on its own, so the
 * player slides along a shoreline instead of sticking to it.
 */
export function updatePlayer(player, move, running, dt) {
  const speed = running ? PLAYER.runSpeed : PLAYER.walkSpeed;
  const targetVx = move.x * speed;
  const targetVy = move.y * speed;
  const rate = Math.min(1, (PLAYER.accel / speed) * dt);
  player.vx += (targetVx - player.vx) * rate;
  player.vy += (targetVy - player.vy) * rate;
  player.moving = Math.hypot(player.vx, player.vy) > 12;
  player.running = running && player.moving;
  if (player.vx > 8) player.facing = 1;
  else if (player.vx < -8) player.facing = -1;

  const nextX = player.x + player.vx * dt;
  const nextY = player.y + player.vy * dt;
  const r = PLAYER.radius;
  // Try x, then y, so a diagonal push slides along the shore.
  if (isLand(nextX, player.y) || (isLand(nextX - r, player.y) && isLand(nextX + r, player.y))) {
    player.x = nextX;
  } else {
    player.vx = 0;
  }
  if (isLand(player.x, nextY) || (isLand(player.x, nextY - r) && isLand(player.x, nextY + r))) {
    player.y = nextY;
  } else {
    player.vy = 0;
  }

  if (player.moving) {
    player.walkPhase += dt * (player.running ? 13 : 9);
  } else {
    player.walkPhase *= Math.max(0, 1 - dt * 8);
  }
}

/** Draw the keeper: hooded cloak, satchel, and a warm swinging lantern. */
export function drawPlayer(ctx, player, time) {
  const bob = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3 : Math.sin(time * 2) * 1.2;
  const legSwing = player.moving ? Math.sin(player.walkPhase) * 7 : 0;
  const x = player.x;
  const y = player.y - bob;
  ctx.save();
  ctx.translate(x, y);
  // Soft shadow on the ground.
  ctx.fillStyle = 'rgba(20, 30, 20, 0.30)';
  ctx.beginPath();
  ctx.ellipse(0, 12, 15, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = '#3a2c1e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-4, 2);
  ctx.lineTo(-4 + legSwing, 12);
  ctx.moveTo(4, 2);
  ctx.lineTo(4 - legSwing, 12);
  ctx.stroke();
  // Cloak.
  ctx.fillStyle = '#ff8c42';
  ctx.beginPath();
  ctx.moveTo(0, -22);
  ctx.quadraticCurveTo(13, -14, 11, 4);
  ctx.lineTo(-11, 4);
  ctx.quadraticCurveTo(-13, -14, 0, -22);
  ctx.fill();
  ctx.fillStyle = '#c65b2e';
  ctx.fillRect(-11, 2, 22, 3);
  // Hood and face.
  ctx.fillStyle = '#e86a2e';
  ctx.beginPath();
  ctx.arc(0, -20, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd9b0';
  ctx.beginPath();
  ctx.arc(player.facing * 3, -19, 5.5, 0, Math.PI * 2);
  ctx.fill();
  // Satchel.
  ctx.fillStyle = '#7c5a33';
  ctx.fillRect(-player.facing * 11 - 4, -8, 8, 10);
  // Lantern, swinging at the side, with its warm glow.
  const swing = Math.sin(time * 2.4 + player.walkPhase * 0.5) * 4;
  const lx = player.facing * 14 + swing;
  const ly = -6;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 22);
  glow.addColorStop(0, 'rgba(255, 215, 106, 0.55)');
  glow.addColorStop(1, 'rgba(255, 215, 106, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(lx, ly, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5f4630';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(player.facing * 8, -14);
  ctx.lineTo(lx, ly - 5);
  ctx.stroke();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}
