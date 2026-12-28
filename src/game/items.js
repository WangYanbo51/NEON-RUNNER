import * as THREE from 'three';
import { LANES, PLAYER_Z } from './constants.js';

const types = [
  { id: 'magnet', name: '霓虹磁场', color: 0xff58ca, duration: 6 },
  { id: 'board', name: '护盾滑板', color: 0x25efff, duration: 12 },
  { id: 'jet', name: '喷射背包', color: 0xffac35, duration: 7 },
];

function model(type, pickup) {
  const group = new THREE.Group();
  const bright = new THREE.MeshBasicMaterial({ color: type.color });
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const dark = new THREE.MeshStandardMaterial({ color: 0x25204d });
  function part(geometry, material, x, y, z) {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    group.add(mesh);
    return mesh;
  }
  if (pickup) {
    part(new THREE.TorusGeometry(0.72, 0.052, 8, 36), bright, 0, 0, 0);
    part(new THREE.CircleGeometry(0.71, 32), dark, 0, 0, -0.18);
  }
  if (type.id === 'magnet') {
    part(new THREE.TorusGeometry(0.28, 0.105, 10, 24, Math.PI), bright, 0, 0, 0).rotation.z = Math.PI;
    for (const side of [-1, 1]) {
      part(new THREE.BoxGeometry(0.2, 0.26, 0.2), bright, side * 0.28, 0.12, 0);
      part(new THREE.BoxGeometry(0.2, 0.16, 0.2), white, side * 0.28, 0.33, 0);
    }
    if (!pickup) {
      group.scale.setScalar(0.58);
      group.position.set(0, 1.15, 0.45);
    }
  } else if (type.id === 'board') {
    part(new THREE.BoxGeometry(0.66, 0.12, 1.65), dark, 0, 0, 0);
    for (const side of [-1, 1]) {
      part(new THREE.BoxGeometry(0.08, 0.09, 1.7), bright, side * 0.33, 0, 0);
      part(new THREE.BoxGeometry(0.72, 0.11, 0.32), bright, 0, 0.055, side * 0.92).rotation.x = -side * 0.4;
    }
    part(new THREE.BoxGeometry(0.38, 0.05, 0.12), white, 0, 0.06, 1.06);
    if (pickup) {
      const deck = new THREE.Group();
      deck.add(...group.children.slice(2));
      deck.scale.setScalar(0.5);
      deck.rotation.set(0, Math.PI / 2, 0.48, 'ZXY');
      group.add(deck);
    } else group.position.y = 0.13;
  } else {
    for (const side of [-1, 1]) {
      const x = side * 0.21;
      part(new THREE.CylinderGeometry(0.14, 0.17, 0.58, 12), bright, x, 0.09, 0);
      part(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 12), white, x, -0.15, 0);
      const length = pickup ? 0.28 : 0.84;
      part(new THREE.ConeGeometry(0.12, length, 10), bright, x, -0.21 - length / 2, 0).rotation.z = Math.PI;
    }
    if (!pickup) group.position.set(0, 1.18, 0.42);
  }
  return group;
}

export class Items {
  constructor(scene, player) {
    this.pickups = types.map(type => model(type, true));
    this.gear = types.map(type => model(type, false));
    scene.add(...this.pickups);
    player.body.add(this.gear[0], this.gear[2]);
    player.root.add(this.gear[1]);
    this.reset();
  }

  reset() {
    for (const item of [...this.pickups, ...this.gear]) item.visible = false;
    this.index = 0;
    this.time = 0;
    this.grace = 0;
    this.wait = 0;
    this.first = true;
  }

  get active() {
    return this.time > 0 ? types[this.index] : null;
  }

  finish() {
    this.gear[this.index].visible = false;
    this.time = 0;
    this.index = (this.index + 1) % types.length;
    this.wait = 1;
  }

  // 在障碍间隙投放，预留约三秒的换轨时间。
  spawn(spawner, speed) {
    const z = this.first ? -30 : -speed * 2.8;
    const lanes = [0, 1, 2].filter(lane => !spawner.isLaneHot(lane) &&
      !spawner.obstacles.some(o => o.lane === lane && Math.abs(o.z - z) < o.hd + speed * 0.42));
    if (!lanes.length) return;
    const lane = this.first ? 1 : lanes[Math.floor(Math.random() * lanes.length)];
    this.first = false;
    const mesh = this.pickups[this.index];
    mesh.position.set(LANES[lane], 1, z);
    mesh.visible = true;
  }

  update(dt, speed, player, spawner, notify) {
    this.grace = Math.max(0, this.grace - dt);
    if (this.active) {
      const jet = this.active.id === 'jet';
      this.time = Math.max(0, this.time - dt);
      if (this.time <= 0) {
        if (jet) this.grace = 1.4;
        this.finish();
      }
      return;
    }
    this.wait -= dt;
    if (this.wait > 0) return;
    const mesh = this.pickups[this.index];
    if (!mesh.visible) this.spawn(spawner, speed);
    if (!mesh.visible) return;
    const pos = mesh.position;
    const previous = pos.z;
    pos.z += speed * dt;
    pos.y = 1.1 + 0.14 * Math.sin(pos.z * 0.25);
    mesh.rotation.y = 0.32 * Math.sin(pos.z * 0.16);
    if (previous <= PLAYER_Z + 0.9 && pos.z >= PLAYER_Z - 0.9 &&
        Math.abs(player.x - pos.x) < 0.95 && player.y < pos.y + 0.65) {
      mesh.visible = false;
      this.gear[this.index].visible = true;
      this.time = types[this.index].duration;
      if (this.active.id === 'jet') {
        this.nextCoin = 0;
        this.coinIndex = 0;
        this.startY = player.y;
        this.startLane = player.lane;
      }
      notify(this.active.name, this.active.color);
    } else if (pos.z > 5) {
      mesh.visible = false;
      this.finish();
    }
  }

  fly(player, spawner, speed, dt) {
    const age = this.active.duration - this.time;
    const lift = THREE.MathUtils.smoothstep(age, 0, 0.6);
    const height = THREE.MathUtils.lerp(this.startY, 6, lift);
    const target = height * THREE.MathUtils.smoothstep(this.time, 0, 0.85);
    const surface = spawner.supportAt(player.x, PLAYER_Z);
    // 飞到平台边缘时限制下降速度，背包结束后由角色重力接管。
    player.y = Math.max(surface, target, player.y - 12 * dt);
    player.vy = 0;
    player.grounded = player.jumped = player.pendingSlide = player.sliding = player.fastFall = false;
    // 每六枚换一条轨道，留出换轨提示距离。
    this.nextCoin -= speed * dt;
    if (this.nextCoin <= 0 && this.time > 2.1) {
      const row = Math.floor(this.coinIndex / 6);
      const lane = [0, 1, 2, 1][(this.startLane + row) % 4];
      spawner.addCoin(lane, -speed * 1.2, 6.9, true);
      this.nextCoin += speed * 0.14;
      this.coinIndex++;
    }
  }

  protect(onBreak) {
    if (this.grace > 0 || this.active?.id === 'jet') return true;
    if (this.active?.id !== 'board') return false;
    this.finish();
    this.grace = 1.5;
    onBreak();
    return true;
  }
}
