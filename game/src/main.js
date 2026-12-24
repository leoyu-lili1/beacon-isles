// Beacon Isles · 灯塔群岛 — boot and the one loop. Input is read every
// frame, the world advances in fixed 1/60 s steps, and the renderer paints
// what is there. The game moves between five screens: title, play, map,
// paused and win.
//
// ?seed=N fixes the world build. ?shot=start|journey|sail|finale (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP, WORLD } from './config.js';
import { createInput, ACTION_CONFIRM, ACTION_INTERACT, ACTION_MAP, ACTION_MUTE, ACTION_PAUSE } from './input.js';
import { advanceClock, createState, showMessage, spawnParticle, updateParticles } from './state.js';
import { beaconBlocker, litCount, updateQuest } from './beaconQuest.js';
import { updatePlayer } from './playerCharacter.js';
import { canBoard, canDisembark, updateBoat } from './sailboatVehicle.js';
import { drawHud, drawMinimap, drawWorldMap } from './minimapHud.js';
import { drawPaused, drawTitle, drawTitleCard, drawWin, drawWorld } from './render.js';
import { createAudio } from './gameAudio.js';
import { shotFromUrl, stagedState } from './shots.js';
import { distanceToLand, isLand } from './worldMap.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = shotFromUrl();
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');

const state = shot ? stagedState(shot, seed) : createState(seed);
const audio = createAudio();
const input = createInput(canvas);

state.bestTime = readBest();

// Exposed for playtesting and the screenshot harness, never for play.
window.__game = { state, seed };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function announce(message) {
  status.textContent = message;
}

/** Resize the canvas to the window when the window changes size. */
function fitCanvas() {
  const width = window.innerWidth;
  const height = window.innerHeight;
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  return { width, height };
}

/** The camera eases toward the player (or the boat) and stays in the world. */
function followCamera(dt) {
  const targetX = state.player.inBoat ? state.boat.x : state.player.x;
  const targetY = state.player.inBoat ? state.boat.y : state.player.y;
  const rate = Math.min(1, dt * 4);
  state.camera.x += (targetX - state.camera.x) * rate;
  state.camera.y += (targetY - state.camera.y) * rate;
  const view = { width: canvas.width, height: canvas.height };
  const halfW = view.width / 2 / state.camera.zoom;
  const halfH = view.height / 2 / state.camera.zoom;
  state.camera.x = Math.max(-halfW * 0.4, Math.min(WORLD.width + halfW * 0.4, state.camera.x));
  state.camera.y = Math.max(-halfH * 0.4, Math.min(WORLD.height + halfH * 0.4, state.camera.y));
}

/** The one-line hint for what the player can do right here, right now. */
function currentHint() {
  const player = state.player;
  const boat = state.boat;
  if (!player.inBoat && canBoard(boat, player)) {
    return 'Press E to board the sailboat · 按 E 上船';
  }
  if (player.inBoat && canDisembark(boat)) {
    return 'Press E to step ashore · 按 E 上岸';
  }
  if (!player.inBoat && state.nearBeacon) {
    const blocker = beaconBlocker(state.nearBeacon, state.crystals, state.stones);
    if (blocker) return blocker;
    return 'Hold E to light the beacon · 按住 E 点亮灯塔';
  }
  if (!player.inBoat) {
    for (const stone of state.stones) {
      if (!stone.active && Math.hypot(stone.x - player.x, stone.y - player.y) < 78) {
        return `Press E to wake stone ${['I', 'II', 'III'][stone.order - 1]} · 按 E 点亮石碑 ${['I', 'II', 'III'][stone.order - 1]}`;
      }
    }
  }
  if (player.inBoat) return 'Sail with WASD · 用 WASD 航行 — E steps ashore near land';
  if (state.elapsed < 25) return 'WASD walk · Shift run · M world map · M 打开世界地图';
  return '';
}

/** Sound and announce the quest events. Returns true when the last beacon lit and the game is won. */
function handleQuestEvents(events) {
  for (const event of events) {
    if (event === 'crystal') {
      audio.pickup();
      const taken = state.crystals.filter((crystal) => crystal.taken).length;
      showMessage(state, `Crystal ${taken}/3 — 水晶 ${taken}/3`);
    } else if (event === 'stone') {
      audio.stone();
      const active = state.stones.filter((stone) => stone.active).length;
      showMessage(state, `Stone ${active}/3 wakes — 石碑 ${active}/3 亮起`);
    } else if (event === 'stone-wrong') {
      audio.stoneWrong();
      showMessage(state, 'Wrong order — the stones go dark · 顺序错了，石碑熄灭了');
    } else if (event === 'lit') {
      audio.beaconLit();
      const lit = litCount(state.beacons);
      showMessage(state, `Beacon lit ${lit}/5! · 灯塔点亮 ${lit}/5！`, 4);
      announce(`Beacon lit. ${lit} of 5.`);
    } else if (event === 'all-lit') {
      audio.fanfare();
      if (!state.bestTime || state.elapsed < state.bestTime) {
        state.bestTime = Math.round(state.elapsed);
        saveBest(state.bestTime);
      }
      announce('All five beacons burn. The network is restored.');
      return true; // the loop switches to the win screen
    }
  }
  return false;
}

function tryInteract() {
  const player = state.player;
  const boat = state.boat;
  if (!player.inBoat && canBoard(boat, player)) {
    player.inBoat = true;
    boat.boarded = true;
    player.x = boat.x;
    player.y = boat.y;
    audio.splash();
    showMessage(state, 'Aboard! Sail the open sea · 上船了！扬帆出海');
    return;
  }
  if (player.inBoat && canDisembark(boat)) {
    // Step onto the nearest dry land, in the direction of the closest shore.
    let bestAngle = 0;
    let bestDist = Infinity;
    for (let i = 0; i < 16; i += 1) {
      const angle = (i / 16) * Math.PI * 2;
      const x = boat.x + Math.cos(angle) * 80;
      const y = boat.y + Math.sin(angle) * 80;
      const dist = distanceToLand(x, y);
      if (dist < bestDist) {
        bestDist = dist;
        bestAngle = angle;
      }
    }
    let landed = false;
    for (let radius = 80; radius >= 30; radius -= 10) {
      const x = boat.x + Math.cos(bestAngle) * radius;
      const y = boat.y + Math.sin(bestAngle) * radius;
      if (isLand(x, y)) {
        player.x = x;
        player.y = y;
        landed = true;
        break;
      }
    }
    if (!landed) {
      player.x = boat.x;
      player.y = boat.y;
    }
    player.inBoat = false;
    boat.boarded = false;
    audio.splash();
    showMessage(state, 'Ashore · 上岸了');
  }
}

function stepWorld(dt) {
  const move = input.move();
  const running = input.running();
  if (state.player.inBoat) {
    updateBoat(state.boat, move, dt, (x, y) => {
      spawnParticle(state, {
        kind: 'wake', x, y,
        vx: (Math.random() - 0.5) * 10, vy: (Math.random() - 0.5) * 10,
        life: 1.1, maxLife: 1.1, size: 4,
      });
    });
    state.player.x = state.boat.x;
    state.player.y = state.boat.y;
  } else {
    updatePlayer(state.player, move, running, dt);
  }
  const events = updateQuest(state, dt, input.interact(), state.interactPressed);
  state.interactPressed = false;
  const won = handleQuestEvents(events);
  updateParticles(state, dt);
  advanceClock(state, dt, state.screen === 'play');
  return won;
}

function runShot() {
  const view = fitCanvas();
  let painted = 0;
  function paint() {
    drawWorld(ctx, state, view);
    if (state.screen === 'title') drawTitleCard(ctx, state, view);
    else if (state.screen === 'win') drawWin(ctx, state, view);
    else {
      drawHud(ctx, state, view, currentHint());
      drawMinimap(ctx, state, view);
    }
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = 'title';
  let accumulator = 0;
  let last = performance.now();
  state.interactPressed = false;

  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyR' && state.screen === 'win') restart();
  });

  function startGame() {
    const fresh = createState(seed);
    Object.assign(state, fresh);
    state.bestTime = readBest();
    state.screen = 'play';
    screen = 'play';
    audio.unlock();
    audio.startAmbient();
    announce('Playing. Light the five beacons.');
  }

  function restart() {
    startGame();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_INTERACT) state.interactPressed = true;
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      showMessage(state, muted ? 'Sound off · 已静音' : 'Sound on · 声音开启');
    }
    if (actions & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === 'title') startGame();
      else if (screen === 'win') restart();
      else if (screen === 'map') {
        screen = 'play';
        state.screen = 'play';
      }
    }
    if (actions & ACTION_PAUSE) {
      if (screen === 'play') {
        screen = 'paused';
        state.screen = 'paused';
        announce('Paused.');
      } else if (screen === 'paused') {
        screen = 'play';
        state.screen = 'play';
        announce('Playing.');
      } else if (screen === 'map') {
        screen = 'play';
        state.screen = 'play';
      }
    }
    if (actions & ACTION_MAP) {
      if (screen === 'play') {
        screen = 'map';
        state.screen = 'map';
      } else if (screen === 'map') {
        screen = 'play';
        state.screen = 'play';
      }
    }
    if (state.interactPressed && screen === 'play') tryInteract();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const view = fitCanvas();
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'title') {
      // The title camera drifts slowly over the archipelago.
      state.camera.x = WORLD.width / 2 + Math.sin(state.time * 0.05) * 260;
      state.camera.y = WORLD.height / 2 + Math.cos(state.time * 0.04) * 180;
      state.camera.zoom = 0.42;
      while (accumulator >= STEP) {
        updateParticles(state, STEP);
        advanceClock(state, STEP, false);
        accumulator -= STEP;
      }
    } else if (screen === 'play') {
      state.camera.zoom = 1;
      while (accumulator >= STEP && screen === 'play') {
        const won = stepWorld(STEP);
        accumulator -= STEP;
        if (won) {
          screen = 'win';
          state.screen = 'win';
        }
      }
      followCamera(1 / 60);
    } else if (screen === 'map' || screen === 'paused' || screen === 'win') {
      accumulator = 0;
    }

    drawWorld(ctx, state, view);
    if (screen === 'title') {
      drawTitle(ctx, state, view);
    } else if (screen === 'map') {
      drawHud(ctx, state, view, '');
      drawMinimap(ctx, state, view);
      drawWorldMap(ctx, state, view);
    } else if (screen === 'paused') {
      drawHud(ctx, state, view, '');
      drawMinimap(ctx, state, view);
      drawPaused(ctx, state, view);
    } else if (screen === 'win') {
      drawWin(ctx, state, view);
    } else {
      drawHud(ctx, state, view, currentHint());
      drawMinimap(ctx, state, view);
    }
  }

  announce('Beacon Isles. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
