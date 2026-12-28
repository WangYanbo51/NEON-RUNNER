import * as C from './game/constants.js';
import { World } from './game/scene.js';
import { Player } from './game/player.js';
import { Spawner } from './game/spawner.js';
import { Fx } from './game/fx.js';
import { createInput } from './game/input.js';
import { Sfx } from './game/audio.js';
import { HUD } from './game/hud.js';

import { Drone } from './game/drone.js';
import { Items } from './game/items.js';
import { Zones } from './game/zones.js';

const canvas = document.getElementById('game');
const world = new World(canvas);
const player = new Player();
world.scene.add(player.root);
world.scene.add(player.shadow);
const spawner = new Spawner(world.scene);
const fx = new Fx(world.scene);
const drone = new Drone(world.scene);
const items = new Items(world.scene, player);
const zones = new Zones(world);
const hud = new HUD();
const sfx = new Sfx();

const BEST_KEY = 'neon-runner-best-v1';
const MUTE_KEY = 'neon-runner-muted-v1';

let best = 0;
try {
  best = Number(localStorage.getItem(BEST_KEY) || 0);
} catch (e) {
  /* 隐私模式下 localStorage 可能不可用 */
  best = 0;
}

// 静音状态持久化
let muted = false;
try {
  muted = localStorage.getItem(MUTE_KEY) === '1';
} catch (e) {
  muted = false;
}
sfx.setEnabled(!muted);
hud.setMuted(muted);

let state = 'ready'; // ready | playing | paused | over
let speed = C.SPEED_START;
let distance = 0;
let coins = 0;
let coinPoints = 0;
function currentScore() {
  return Math.floor(distance) + coinPoints;
}
let overAt = 0;
let elapsed = 0; // 本局累计时间（暂停不计），用于连击判定
let combo = 0;
let lastCoinAt = -10;
let endSpeed = 0; // 结算后世界缓降的当前速度
let overShowTimer = 0; // 结算面板延迟弹出（先让击飞/碎屑露一下）

function startGame() {
  clearTimeout(overShowTimer);
  sfx.unlock();
  sfx.start();
  sfx.startMusic();

  speed = C.SPEED_START;
  distance = 0;
  coins = 0;
  coinPoints = 0;
  items.reset();
  drone.reset();
  hud.setChase(0);
  hud.setItem(items);
  hud.setZone(zones.update(0));
  elapsed = 0;
  combo = 0;
  lastCoinAt = -10;
  endSpeed = 0;

  player.reset();
  spawner.reset();
  spawner.prefill(speed);
  world.resetScroll();
  fx.clear();

  hud.hideReady();
  hud.hideOver();
  hud.hidePause();
  hud.showHUD();
  hud.setCombo(0);
  hud.update({ score: 0, coins: 0, speed, dist: 0 });

  state = 'playing';
}

function pauseGame() {
  if (state !== 'playing') return;
  state = 'paused';
  sfx.pause();
  hud.showPause();
}

function resumeGame() {
  if (state !== 'paused') return;
  state = 'playing';
  sfx.resume();
  hud.hidePause();
}

function toggleMute() {
  muted = !muted;
  sfx.setEnabled(!muted);
  hud.setMuted(muted);
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch (e) {
    /* 忽略 */
  }
}

function notifyItem(label, color) {
  hud.floatScore(window.innerWidth / 2, window.innerHeight * 0.32, label);
  sfx.start();
  fx.burst({
    x: player.x, y: player.y + 1, z: C.PLAYER_Z,
    count: 22, colors: [color, 0xffffff], speed: 4,
    up: 3, life: 0.55, size: 0.85, spread: 0.35, vz: speed,
  });
}

function breakBoard() {
  notifyItem('滑板破碎 · 前方清空', 0x25efff);
  world.shake(0.28);
  spawner.clearAhead(speed, obstacle => {
    fx.burst({
      x: obstacle.x, y: obstacle.y0 + 0.6, z: Math.min(C.PLAYER_Z, obstacle.z),
      count: 9, colors: [0x25efff, 0xffffff], speed: 5, up: 4,
      life: 0.52, size: 0.95, spread: 1.4, vz: speed,
    });
  });
}

function handleHit(obstacle) {
  if (items.protect(breakBoard)) return;
  if (drone.time > 0) {
    crash(true);
    return;
  }
  if (['barrier', 'gate', 'roofBarrier'].includes(obstacle.type)) {
    // 同一根栏杆可能连续数帧与玩家重叠，只算一次失误。
    obstacle.passed = true;
    drone.start(player);
    world.shake(0.3);
    sfx.alert();
    return;
  }
  crash();
}

function crash(caught = false) {
  if (state !== 'playing') return;
  state = 'over';
  hud.overTitle.textContent = caught ? '被无人机捕获' : '撞 击';
  overAt = performance.now();
  endSpeed = speed;

  sfx.crash();
  sfx.stopMusic();
  world.shake(0.75);

  // 角色被击飞 + 撞击碎屑
  player.knockOut();
  fx.burst({
    x: player.x,
    y: player.y + 1.1,
    z: C.PLAYER_Z,
    count: 34,
    colors: [0x22e6ff, 0xff2fd0, 0xffffff, 0xffb31f],
    speed: 6.5,
    up: 6.5,
    life: 0.95,
    size: 1.15,
    spread: 0.6,
    vz: speed * 0.8,
  });

  const finalScore = currentScore();
  const isNewRecord = finalScore > best;
  if (isNewRecord) {
    best = finalScore;
    try {
      localStorage.setItem(BEST_KEY, String(best));
    } catch (e) {
      /* 隐私模式下 localStorage 可能不可用 */
    }
  }
  const overInfo = { score: finalScore, coins, dist: Math.floor(distance), best, isNewRecord };
  // 稍晚一点再弹结算面板，让击飞与碎屑的反馈先露出来
  clearTimeout(overShowTimer);
  overShowTimer = setTimeout(() => {
    if (state === 'over') hud.showOver(overInfo);
  }, 420);
}

const handlers = {
  left() {
    if (state !== 'playing') return;
    if (player.moveLane(-1)) sfx.lane();
  },
  right() {
    if (state !== 'playing') return;
    if (player.moveLane(1)) sfx.lane();
  },
  jump() {
    if (state !== 'playing') return;
    if (player.jump()) sfx.jump();
  },
  slide() {
    if (state !== 'playing') return;
    if (player.slide()) sfx.slide();
  },
  action() {
    if (state === 'ready') {
      startGame();
    } else if (state === 'paused') {
      resumeGame();
    } else if (state === 'over') {
      // 撞击后 0.5s 内的误触不重开
      if (performance.now() - overAt > 500) startGame();
    } else if (player.jump()) {
      sfx.jump();
    }
  },
};

createInput(handlers);

document.getElementById('btn-start').addEventListener('click', startGame);
document.getElementById('btn-retry').addEventListener('click', () => {
  // 按钮点击同样遵守 0.5s 防误触（手机端 touchend 不再重复触发）
  if (state === 'over' && performance.now() - overAt > 500) startGame();
});
document.getElementById('btn-resume').addEventListener('click', resumeGame);
document.getElementById('btn-restart-pause').addEventListener('click', startGame);
document.getElementById('btn-pause').addEventListener('click', pauseGame);
document.getElementById('btn-mute').addEventListener('click', toggleMute);

// 快捷键：M 静音，Esc / P 暂停与继续
window.addEventListener('keydown', (e) => {
  if (e.key === 'm' || e.key === 'M') {
    toggleMute();
  } else if (e.key === 'Escape' || e.key === 'p' || e.key === 'P') {
    if (state === 'playing') pauseGame();
    else if (state === 'paused') resumeGame();
  }
});

// 切后台 / 失焦自动暂停
document.addEventListener('visibilitychange', () => {
  if (document.hidden && state === 'playing') pauseGame();
});
window.addEventListener('blur', () => {
  if (state === 'playing') pauseGame();
});

// 调试开关：?autostart=1 直接开局，?fixeddt=1 用固定步长（便于自动化截图比对）
const params = new URLSearchParams(location.search);
const FIXED_DT = params.get('fixeddt') === '1';

if (params.get('autostart') === '1') {
  startGame();
}

// 方便在控制台/自动化里检查内部状态
window.__runner = {
  player,
  spawner,
  world,
  fx,
  startGame,
  pauseGame,
  resumeGame,
  get state() {
    return state;
  },
  get stats() {
    return { score: currentScore(), coins, distance, speed, chase: drone.time, item: items.active?.id, remaining: items.time, grace: items.grace };
  },
};

let last = performance.now();

function frame(now) {
  // 切标签页回来时 now 可能小于 last，clamp 到 0 防止时间倒流
  const dt = FIXED_DT ? 1 / 60 : Math.max(0, Math.min((now - last) / 1000, 0.05));
  last = now;

  let groundY = 0;

  if (state === 'playing') {
    elapsed += dt;

    // 后半程：距离超过阈值后，速度上限逐步抬升（heat 0→1）
    const heat = Math.max(0, Math.min(1, (distance - C.OVERDRIVE_START) / C.OVERDRIVE_RAMP));
    const cap = C.SPEED_MAX + (C.SPEED_MAX_LATE - C.SPEED_MAX) * heat;
    speed = Math.min(cap, speed + C.SPEED_ACCEL * dt);
    distance += speed * dt;

    spawner.moveWorld(dt, speed);
    items.update(dt, speed, player, spawner, notifyItem);
    const flying = items.active?.id === 'jet';
    player.advanceLane(dt);
    if (flying) items.fly(player, spawner, speed, dt);
    if (drone.update(dt, player, flying)) {
      hud.floatScore(window.innerWidth / 2, window.innerHeight * 0.32, '已甩开无人机');
    }
    groundY = spawner.supportAt(player.x, C.PLAYER_Z, player.y, !player.grounded, player.prevX);
    player.update(dt, speed, true, groundY, flying, items.active?.id === 'board');
    const magnetic = items.active?.id === 'magnet';
    if (magnetic) spawner.attractCoins(player, speed, items.time);
    spawner.resolve(player, {
      onCoin(pos) {
        coins += 1;
        combo = elapsed - lastCoinAt < 1.1 ? combo + 1 : 1;
        lastCoinAt = elapsed;
        sfx.coin(combo);
        hud.setCombo(combo);
        const points = magnetic ? 20 : 10;
        coinPoints += points;

        // 金币火花 + 屏幕飘字
        fx.burst({
          x: pos.x,
          y: pos.y,
          z: pos.z,
          count: 6,
          colors: [0xffc23c, 0xfff2a8],
          speed: 2.2,
          up: 2.4,
          life: 0.4,
          size: 0.6,
          spread: 0.15,
          vz: speed,
        });
        const s = world.project(pos.x, pos.y + 0.25, pos.z);
        if (s.visible) hud.floatScore(s.x, s.y, '+' + points);
      },
      onHit: handleHit,
    });
    hud.setChase(drone.time);
    hud.setItem(items);
    hud.setZone(zones.update(distance));

    // 连击超时：1.1 秒内没吃到下一枚金币就清零
    if (combo > 0 && elapsed - lastCoinAt > 1.1) {
      combo = 0;
      hud.setCombo(0);
    }

    // 落地烟尘
    if (player.justLanded) {
      player.justLanded = false;
      fx.burst({
        x: player.x,
        y: player.y + 0.08,
        z: C.PLAYER_Z,
        count: 5,
        colors: [0x22e6ff, 0x9fd8ff],
        speed: 2.2,
        up: 0.9,
        life: 0.28,
        size: 0.5,
        spread: 0.35,
        vz: speed,
      });
    }

    fx.update(dt);
    world.update(dt, speed);
    hud.update({ score: currentScore(), coins, speed, dist: distance });
  } else if (state === 'ready') {
    // 待机演示：角色原地跑，场景缓慢滚动
    groundY = 0;
    player.update(dt, 11, true, groundY);
    world.update(dt, 13);
    fx.update(dt);
  } else if (state === 'over') {
    // 结算：世界和障碍一起减速停下，角色被击飞后落回平台
    endSpeed += (0 - endSpeed) * Math.min(1, dt * 3.2);
    if (endSpeed < 0.02) endSpeed = 0;
    spawner.moveWorld(dt, endSpeed, false);
    groundY = spawner.supportAt(player.x, C.PLAYER_Z, player.y, !player.grounded);
    player.update(dt, endSpeed, false, groundY);
    fx.update(dt);
    world.update(dt, endSpeed);
    zones.update(spawner.traveled);
  }

  // 暂停时不推进任何逻辑，只保留当前画面
  if (state !== 'paused') {
    world.updateCamera(dt, player, state === 'playing' ? speed : 8);
  }
  world.render();

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
