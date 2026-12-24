// The HUD: the objective panel, the beacon tally, the corner minimap with
// its route ribbon, the contextual hints, and the full world map (M key)
// with landmark labels and lore.
import { PALETTE, FONT, WORLD } from './config.js';
import { BRIDGES, ISLANDS, LANDMARKS } from './worldMap.js';
import { currentObjective } from './beaconQuest.js';
import { litThroughCount, remainingRoute, routeWaypoints } from './routeRibbon.js';
import { loreNear } from './landmarkLore.js';

function roundedPanel(ctx, x, y, w, h, radius = 10) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** Draw the sea-and-islands map shape into `rect`, at the given scale. */
function drawMapShape(ctx, rect, scale, state, showRoute) {
  const ox = rect.x;
  const oy = rect.y;
  const sx = (x) => ox + x * scale;
  const sy = (y) => oy + y * scale;
  // Sea.
  ctx.fillStyle = '#2a6d8c';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  // Islands.
  for (const island of ISLANDS) {
    ctx.fillStyle = '#e8d29a';
    ctx.beginPath();
    ctx.ellipse(sx(island.cx), sy(island.cy), island.rx * scale + 3, island.ry * scale + 3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = island.grass;
    ctx.beginPath();
    ctx.ellipse(sx(island.cx), sy(island.cy), island.rx * scale, island.ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // Bridges.
  ctx.strokeStyle = '#a9804f';
  ctx.lineWidth = Math.max(2, 5 * scale);
  ctx.lineCap = 'round';
  for (const bridge of BRIDGES) {
    ctx.beginPath();
    ctx.moveTo(sx(bridge.a.x), sy(bridge.a.y));
    ctx.lineTo(sx(bridge.b.x), sy(bridge.b.y));
    ctx.stroke();
  }
  if (showRoute) {
    const points = routeWaypoints(state.beacons);
    const lit = litThroughCount(state.beacons);
    ctx.save();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = Math.max(1.5, 2.5 * scale);
    ctx.beginPath();
    points.forEach((point, i) => {
      if (i === 0) ctx.moveTo(sx(point.x), sy(point.y));
      else ctx.lineTo(sx(point.x), sy(point.y));
    });
    ctx.stroke();
    ctx.setLineDash([]);
    points.forEach((point, i) => {
      ctx.fillStyle = i < lit ? '#ffe9a8' : '#ffd76a';
      ctx.beginPath();
      ctx.arc(sx(point.x), sy(point.y), Math.max(2, 3.5 * scale), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  // Beacons.
  for (const beacon of state.beacons) {
    ctx.fillStyle = beacon.lit ? '#ffd76a' : '#dfe6ee';
    ctx.strokeStyle = '#2b2620';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx(beacon.x), sy(beacon.y), Math.max(3, 5 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (beacon.lit) {
      ctx.fillStyle = 'rgba(255, 215, 106, 0.35)';
      ctx.beginPath();
      ctx.arc(sx(beacon.x), sy(beacon.y), Math.max(6, 9 * scale), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // The boat.
  ctx.fillStyle = '#fdf6e0';
  ctx.beginPath();
  ctx.arc(sx(state.boat.x), sy(state.boat.y), Math.max(2.5, 4 * scale), 0, Math.PI * 2);
  ctx.fill();
  // The player, as a bright arrow that turns with the facing.
  const px = sx(state.player.x);
  const py = sy(state.player.y);
  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(state.player.inBoat ? state.boat.angle : 0);
  ctx.fillStyle = '#ff8c42';
  ctx.strokeStyle = '#2b2620';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, -7);
  ctx.lineTo(5, 5);
  ctx.lineTo(0, 2);
  ctx.lineTo(-5, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** The corner minimap, with the route ribbon and the player arrow. */
export function drawMinimap(ctx, state, view) {
  const w = 208;
  const h = 156;
  const x = view.width - w - 14;
  const y = 14;
  ctx.save();
  roundedPanel(ctx, x, y, w, h, 10);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.save();
  roundedPanel(ctx, x, y, w, h, 10);
  ctx.clip();
  const scale = Math.min(w / WORLD.width, h / WORLD.height);
  const mapW = WORLD.width * scale;
  const mapH = WORLD.height * scale;
  drawMapShape(ctx, { x: x + (w - mapW) / 2, y: y + (h - mapH) / 2, w: mapW, h: mapH }, scale, state, true);
  ctx.restore();
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 12px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Beacon Isles · 灯塔群岛', x + 8, y + h - 7);
  ctx.restore();
}

/** The objective panel, beacon tally and contextual hints. */
export function drawHud(ctx, state, view, hint) {
  const lit = state.beacons.filter((beacon) => beacon.lit).length;
  const total = state.beacons.length;
  ctx.save();
  // Objective panel, top-left.
  const panelW = 380;
  const panelH = 64;
  roundedPanel(ctx, 14, 14, panelW, panelH, 10);
  ctx.fillStyle = PALETTE.panel;
  ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = PALETTE.title;
  ctx.font = `700 15px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillText('Beacon Isles · 灯塔群岛', 28, 36);
  ctx.fillStyle = PALETTE.text;
  ctx.font = `13px ${FONT}`;
  ctx.fillText(currentObjective(state), 28, 57, panelW - 28);
  // Beacon tally, under the objective.
  const tallyY = 92;
  for (let i = 0; i < total; i += 1) {
    const cx = 30 + i * 30;
    const cy = tallyY;
    ctx.fillStyle = i < lit ? '#ffd76a' : 'rgba(244, 239, 226, 0.35)';
    ctx.strokeStyle = '#2b2620';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (i < lit) {
      ctx.fillStyle = '#fff3c4';
      ctx.beginPath();
      ctx.arc(cx, cy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = PALETTE.text;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`Beacons ${lit}/${total} · 灯塔 ${lit}/${total}`, 30 + total * 30 + 6, tallyY + 4);
  // Contextual hint, bottom-centre.
  if (hint) {
    ctx.font = `600 15px ${FONT}`;
    const textW = ctx.measureText(hint).width;
    const hx = (view.width - textW) / 2 - 14;
    const hy = view.height - 44;
    roundedPanel(ctx, hx, hy, textW + 28, 30, 15);
    ctx.fillStyle = PALETTE.panel;
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(hint, view.width / 2, hy + 20);
  }
  // Toast message, above the hint.
  if (state.message && state.time < state.messageUntil) {
    ctx.font = `700 17px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.title;
    ctx.fillText(state.message, view.width / 2, view.height - 84);
  }
  ctx.restore();
}

/** The full world map overlay (M key): labels, lore, route and legend. */
export function drawWorldMap(ctx, state, view) {
  ctx.save();
  ctx.fillStyle = 'rgba(12, 18, 30, 0.82)';
  ctx.fillRect(0, 0, view.width, view.height);
  const mapW = Math.min(view.width - 120, 980, (view.height - 200) * WORLD.width / WORLD.height);
  const mapH = (mapW * WORLD.height) / WORLD.width;
  const mapX = (view.width - mapW) / 2;
  const mapY = 62;
  const scale = mapW / WORLD.width;
  ctx.fillStyle = PALETTE.text;
  ctx.font = `700 22px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('World Map · 世界地图 — Beacon Isles 灯塔群岛', view.width / 2, 36);
  drawMapShape(ctx, { x: mapX, y: mapY, w: mapW, h: mapH }, scale, state, true);
  // Landmark labels.
  ctx.font = `600 13px ${FONT}`;
  for (const landmark of LANDMARKS) {
    const x = mapX + landmark.x * scale;
    const y = mapY + landmark.y * scale;
    const label = landmark.label;
    const textW = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(12, 18, 30, 0.72)';
    roundedPanel(ctx, x - textW / 2 - 6, y - 22, textW + 12, 17, 8);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'center';
    ctx.fillText(label, x, y - 9);
  }
  // Route legend and lore.
  const lit = state.beacons.filter((beacon) => beacon.lit).length;
  ctx.font = `14px ${FONT}`;
  ctx.fillStyle = PALETTE.muted;
  ctx.textAlign = 'center';
  const next = remainingRoute(state.beacons);
  ctx.fillText(`Route: Harbor → Windmill → Lighthouse → Crystal → Ruins · 灯塔 ${lit}/5 lit — gold dashed line is the quest route`, view.width / 2, mapY + mapH + 28);
  const lore = loreNear(LANDMARKS, state.player.x, state.player.y, 420);
  if (lore) {
    ctx.fillStyle = PALETTE.title;
    ctx.font = `700 15px ${FONT}`;
    ctx.fillText(lore.title, view.width / 2, mapY + mapH + 54);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `14px ${FONT}`;
    ctx.fillText(lore.lore, view.width / 2, mapY + mapH + 76);
  }
  ctx.fillStyle = PALETTE.muted;
  ctx.font = `13px ${FONT}`;
  ctx.fillText('M / Esc to close · 按 M 或 Esc 关闭地图', view.width / 2, view.height - 18);
  ctx.restore();
}
