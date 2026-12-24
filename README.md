# Beacon Isles · 灯塔群岛

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/leoyu-lili1/beacon-isles/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/leoyu-lili1/beacon-isles/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

**Beacon Isles · 灯塔群岛** is an original top-down open-world game: five
islands, five dark beacons, one keeper with a lantern. Walk the bridges,
sail the sea, and light them all to wake the beacon network again.
Everything — the islands, the lighthouse, the windmill, the crystal cave,
the ruins, the sounds — is drawn and synthesised in code. No images, no
audio files, no network requests.

## The world

- **Harbor Town · 港湾镇** — where the keeper starts, beside the old dock
  and the sailboat.
- **Windmill Village · 风车村** — golden fields and a turning windmill,
  joined to the harbor by the long north bridge.
- **Lighthouse Peak · 灯塔峰** — the Great Lighthouse at the heart of the
  archipelago, its beam sweeping the sea once lit.
- **Crystal Cave Isle · 水晶洞岛** — a humming cave; its beacon drinks the
  light of three loose crystals found on the shore.
- **Ancient Ruins · 古遗迹** — broken columns and three standing stones
  that must be woken in carved order: I, then II, then III.

## The quest

Light all five beacons (hold **E** beside one). The golden dashed ribbon
on the ground, the minimap and the world map shows the suggested route:
Harbor → Windmill → Lighthouse → Crystal → Ruins. The crystal beacon
needs 3 crystals first; the ruins beacon needs its 3 stones woken in
order. When the fifth beacon burns, the network wakes and the game is won.

## How to play

- **WASD / Arrow keys** — walk · **Shift** — run
- **E** — board the sailboat at the dock, step ashore near land, hold to
  light a beacon, wake a standing stone
- **M** — world map, with landmark labels and lore · **P** — pause ·
  **N** — mute · **R** — play again after winning

The world is crossable two ways: on foot over the bridges, or by sailboat
across the open sea — the boat is the shortcut. A day/night cycle warms
the light toward sunset and brings out fireflies; sea sparkles, beacon
flames and the lighthouse beam are all drawn live.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Static files only: `game/index.html` and its ES modules, no build step,
no network request.
