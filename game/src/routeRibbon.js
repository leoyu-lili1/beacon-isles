// The quest route ribbon: a golden dashed path that joins the five beacons
// in the order the quest suggests, so the player always knows where the
// road goes next. It is drawn on the ground, on the minimap and on the
// full world map.
import { ROUTE } from './config.js';

/** Waypoints of the suggested route, from the beacons in ROUTE order. */
export function routeWaypoints(beacons) {
  const byId = new Map(beacons.map((beacon) => [beacon.island, beacon]));
  const points = [];
  for (const islandId of ROUTE) {
    const beacon = byId.get(islandId);
    if (beacon) points.push({ x: beacon.x, y: beacon.y });
  }
  return points;
}

/** The route from the next unlit beacon onward, as waypoints. */
export function remainingRoute(beacons) {
  const byId = new Map(beacons.map((beacon) => [beacon.island, beacon]));
  const points = [];
  let started = false;
  for (const islandId of ROUTE) {
    const beacon = byId.get(islandId);
    if (!beacon) continue;
    if (!beacon.lit) started = true;
    if (started) points.push({ x: beacon.x, y: beacon.y });
  }
  return points;
}

/** The next beacon the quest points at, or null when all are lit. */
export function nextBeacon(beacons) {
  for (const islandId of ROUTE) {
    const beacon = beacons.find((item) => item.island === islandId);
    if (beacon && !beacon.lit) return beacon;
  }
  return null;
}

/**
 * Draw the ribbon as a dashed golden line through `points`, in world
 * coordinates, with a soft glow underneath. `litThrough` counts how many
 * leading waypoints are already lit, so the travelled part renders dimmer.
 */
export function drawRouteRibbon(ctx, points, litThrough, time) {
  if (points.length < 2) return;
  const dash = 14 + 4 * Math.sin(time * 2);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // Soft glow under the line.
  ctx.strokeStyle = 'rgba(255, 215, 106, 0.25)';
  ctx.lineWidth = 10;
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  // The dashed ribbon itself, marching along the route.
  ctx.strokeStyle = '#ffd76a';
  ctx.lineWidth = 3;
  ctx.setLineDash([dash, 12]);
  ctx.lineDashOffset = -time * 24;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  // Lit waypoints get a small filled dot on the ribbon.
  ctx.setLineDash([]);
  for (let i = 0; i < litThrough && i < points.length; i += 1) {
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.arc(points[i].x, points[i].y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** How many leading ROUTE beacons are lit, for the ribbon's dimmed part. */
export function litThroughCount(beacons) {
  let count = 0;
  for (const islandId of ROUTE) {
    const beacon = beacons.find((item) => item.island === islandId);
    if (beacon && beacon.lit) count += 1;
    else break;
  }
  return count;
}
