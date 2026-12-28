import * as THREE from 'three';
import * as C from './constants.js';

const neon = (hex, intensity = 2.6) =>
  new THREE.MeshStandardMaterial({
    color: 0x05040f,
    emissive: hex,
    emissiveIntensity: intensity,
    roughness: 0.4,
    metalness: 0.2,
  });

const cloth = (hex) =>
  new THREE.MeshStandardMaterial({ color: hex, roughness: 0.55, metalness: 0.35 });

const GEO = {
  leg: new THREE.BoxGeometry(0.2, 0.72, 0.22),
  shoe: new THREE.BoxGeometry(0.22, 0.1, 0.3),
  arm: new THREE.BoxGeometry(0.14, 0.56, 0.16),
  torso: new THREE.BoxGeometry(0.6, 0.64, 0.34),
  hip: new THREE.BoxGeometry(0.5, 0.18, 0.34),
  head: new THREE.BoxGeometry(0.4, 0.35, 0.38),
};

const MAT = {
  suit: cloth(0x6a5ad8),
  suitDark: cloth(0x2a2260),
  cyan: neon(0x22e6ff, 1.15),
  magenta: neon(0xff2fd0, 1.2),
};

function box(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

/** 角色脚下的柔和圆形阴影贴图（径向渐变，边缘透明） */
function makeShadowTexture() {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.95)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.8)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, S, S);
  return new THREE.CanvasTexture(c);
}

export class Player {
  constructor() {
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);

    // ---- 躯干 ----
    this.body.add(box(GEO.hip, MAT.suitDark, 0, 0.79, 0));
    this.body.add(box(GEO.torso, MAT.suit, 0, 1.18, 0));
    this.body.add(box(new THREE.BoxGeometry(0.5, 0.045, 0.355), MAT.cyan, 0, 1.34, 0));
    this.body.add(box(new THREE.BoxGeometry(0.54, 0.05, 0.37), MAT.magenta, 0, 0.92, 0));

    // 肩甲
    this.body.add(box(new THREE.BoxGeometry(0.15, 0.08, 0.2), MAT.cyan, -0.34, 1.45, 0));
    this.body.add(box(new THREE.BoxGeometry(0.15, 0.08, 0.2), MAT.cyan, 0.34, 1.45, 0));

    // 背包
    this.body.add(box(new THREE.BoxGeometry(0.42, 0.42, 0.16), MAT.suitDark, 0, 1.2, 0.25));
    this.body.add(box(new THREE.BoxGeometry(0.44, 0.06, 0.18), MAT.magenta, 0, 1.33, 0.29));
    this.body.add(box(new THREE.BoxGeometry(0.07, 0.46, 0.02), MAT.cyan, 0, 1.16, 0.345));

    // ---- 头 ----
    this.body.add(box(GEO.head, MAT.suit, 0, 1.72, 0));
    this.body.add(box(new THREE.BoxGeometry(0.3, 0.055, 0.02), MAT.cyan, 0, 1.79, 0.197));
    this.body.add(box(new THREE.BoxGeometry(0.34, 0.085, 0.03), MAT.magenta, 0, 1.75, -0.2));

    // ---- 四肢（用 pivot 组方便旋转） ----
    this.legL = new THREE.Group();
    this.legL.position.set(-0.16, 0.74, 0);
    this.legL.add(box(GEO.leg, MAT.suit, 0, -0.36, 0));
    this.legL.add(box(GEO.shoe, MAT.magenta, 0, -0.68, -0.05));
    this.body.add(this.legL);

    this.legR = new THREE.Group();
    this.legR.position.set(0.16, 0.74, 0);
    this.legR.add(box(GEO.leg, MAT.suit, 0, -0.36, 0));
    this.legR.add(box(GEO.shoe, MAT.magenta, 0, -0.68, -0.05));
    this.body.add(this.legR);

    this.armL = new THREE.Group();
    this.armL.position.set(-0.38, 1.44, 0);
    this.armL.add(box(GEO.arm, MAT.suit, 0, -0.28, 0));
    this.armL.add(box(new THREE.BoxGeometry(0.16, 0.1, 0.18), MAT.cyan, 0, -0.54, 0));
    this.body.add(this.armL);

    this.armR = new THREE.Group();
    this.armR.position.set(0.38, 1.44, 0);
    this.armR.add(box(GEO.arm, MAT.suit, 0, -0.28, 0));
    this.armR.add(box(new THREE.BoxGeometry(0.16, 0.1, 0.18), MAT.cyan, 0, -0.54, 0));
    this.body.add(this.armR);

    // 角色自带一点霓虹照明，让脚下地面有光斑
    this.light = new THREE.PointLight(0x33ddff, 4.5, 11, 2);
    this.light.position.set(0, 0.16, 0.85);
    this.root.add(this.light);

    // 背后的补光：只照亮角色附近，让剪影从暗背景里浮出来
    this.keyLight = new THREE.PointLight(0x9fd8ff, 22, 16, 2);
    this.keyLight.position.set(0, 3.4, 3.2);
    this.root.add(this.keyLight);

    // 脚下阴影：单独挂在场景里（不随角色一起腾空），落在当前支撑平台上，方便判断落点
    this.shadowMat = new THREE.MeshBasicMaterial({
      map: makeShadowTexture(),
      color: 0x000000,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      fog: false,
    });
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), this.shadowMat);
    this.shadow.rotation.x = -Math.PI / 2;
    this.shadow.renderOrder = 2;
    this.shadow.layers.set(1); // 只在 Bloom 之后的阴影通道里渲染（见 scene.js）

    this.root.scale.setScalar(1.08);
    this.reset();
  }

  reset() {
    this.shadow.visible = true;
    this.flying = false;
    this.lane = 1;
    this.x = C.LANES[1];
    this.prevX = this.x;
    this.y = 0;
    this.prevY = 0;
    this.vy = 0;
    this.grounded = true;
    this.sliding = false;
    this.slideTimer = 0;
    this.fastFall = false; // 空中已触发过快速下坠
    this.pendingSlide = false; // 快速下坠落地后自动接滑铲
    this.jumped = false; // 本次腾空是否由主动跳跃触发（区别于走下高台坠落）
    this.jumpBaseY = 0; // 起跳时所在平台高度，供相机锁定跳跃基准
    this.justLanded = false; // 本帧是否刚落地（触发落地粒子）
    this.dead = false; // 撞击后进入击飞倒地状态
    this.deadVz = 0;
    this.deadZ = 0;
    this.deadT = 0;
    this.cycle = 0;
    this.body.rotation.set(0, 0, 0);
    this.body.position.set(0, 0, 0);
    this.root.rotation.set(0, 0, 0);
    this.root.position.set(this.x, 0, C.PLAYER_Z);
    this.updateShadow(0);
  }

  hitbox() {
    const h = this.sliding ? C.SLIDE_H : C.STAND_H;
    return { x: this.x, y: this.y, prevY: this.prevY, h, hw: C.PLAYER_HW, hd: C.PLAYER_HD };
  }

  /** 撞击：角色被向后上方抛起并仰面倒地（只播动画，不影响判定） */
  knockOut() {
    if (this.dead) return;
    this.dead = true;
    this.deadT = 0;
    this.grounded = false;
    this.sliding = false;
    this.jumped = false;
    this.vy = 6.6;
    this.deadVz = 4.8; // 朝镜头方向弹回，随后衰减
    this.deadZ = 0;
  }

  updateShadow(groundY) {
    const airH = Math.max(0, this.y - groundY);
    const sc = Math.max(0.5, 1 - airH * 0.1);
    // 抬高 0.085：略高于轨道灯带（顶面 0.07），否则阴影会被亮条切碎
    this.shadow.position.set(this.x, groundY + 0.085, C.PLAYER_Z);
    this.shadow.scale.set(sc, sc, 1);
    this.shadowMat.opacity = 0.78 * Math.max(0.35, 1 - airH * 0.14);
  }

  advanceLane(dt) {
    this.prevX = this.x;
    const targetX = C.LANES[this.lane];
    this.x += (targetX - this.x) * Math.min(1, dt * 13);
    if (Math.abs(targetX - this.x) < 0.005) this.x = targetX;
  }

  moveLane(dir) {
    const next = Math.min(2, Math.max(0, this.lane + dir));
    if (next === this.lane) return false;
    this.lane = next;
    return true;
  }

  jump() {
    // 只有踩在地面/车顶/坡道时才能起跳；空中（包括滑铲中）不能二段跳
    // 滑铲中按跳直接取消滑铲起跳
    if (!this.grounded) return false;
    this.grounded = false;
    this.sliding = false;
    this.slideTimer = 0;
    this.fastFall = false;
    this.pendingSlide = false;
    this.jumped = true;
    this.jumpBaseY = this.y;
    this.vy = C.JUMP_VELOCITY;
    return true;
  }

  slide() {
    if (this.flying) return false;
    if (!this.grounded) {
      // 空中按滑铲：立即快速下坠，落地后自动接一次滑铲；同一次腾空只触发一次
      if (this.fastFall) return false;
      this.fastFall = true;
      this.pendingSlide = true;
      this.vy = Math.min(this.vy, C.FAST_FALL);
      return true;
    }
    // 正在滑铲时重复按下无效，必须等当前滑铲结束
    if (this.sliding) return false;
    this.sliding = true;
    this.slideTimer = C.SLIDE_DURATION;
    return true;
  }

  update(dt, speedRs, running = true, groundY = 0, flying = false, boarding = false) {
    this.flying = flying;
    this.shadow.visible = !flying;
    this.prevY = this.y;
    this.justLanded = false;

    // 撞击后：向后上方弹飞、翻滚倒地，之后受重力落回脚下平台
    if (this.dead) {
      this.deadT += dt;
      this.deadVz *= Math.pow(0.06, dt);
      this.deadZ = Math.min(2.4, this.deadZ + this.deadVz * dt);
      this.vy -= C.GRAVITY * dt;
      const ny = this.y + this.vy * dt;
      if (ny <= groundY && this.vy < 0) {
        this.y = groundY;
        this.vy = 0;
      } else {
        this.y = ny;
      }
      const k = Math.min(1, dt * 10);
      this.body.rotation.x += (-1.48 - this.body.rotation.x) * k;
      this.body.rotation.z += (-0.34 - this.body.rotation.z) * k;
      this.body.position.y += (0.28 - this.body.position.y) * k;
      this.body.position.z += (0.55 - this.body.position.z) * k;
      this.legL.rotation.x += (-0.35 - this.legL.rotation.x) * k;
      this.legR.rotation.x += (0.55 - this.legR.rotation.x) * k;
      this.armL.rotation.x += (-2.5 - this.armL.rotation.x) * k;
      this.armR.rotation.x += (-2.0 - this.armR.rotation.x) * k;
      this.root.position.set(this.x, this.y, C.PLAYER_Z + this.deadZ);
      this.updateShadow(groundY);
      return;
    }

    const targetX = C.LANES[this.lane];

    // 垂直：脚下可能是地面、坡道斜面或车顶
    if (!flying && this.grounded) {
      if (groundY < this.y - 0.06) {
        // 支撑消失：跑出车顶末端或侧向离开坡道
        this.grounded = false;
        this.vy = 0;
      } else if (this.y < groundY) {
        // 坡面上升：限速贴合，避免从侧面切进坡道时瞬间被抬上去
        const rate = Math.max(12, speedRs * 0.55);
        this.y = Math.min(groundY, this.y + rate * dt);
      } else {
        this.y = groundY;
      }
    }

    if (!flying && !this.grounded) {
      this.vy -= C.GRAVITY * dt;
      this.y += this.vy * dt;
      // 高速上坡时，斜面可能在角色仍向上跳时追上脚底。
      if (this.y <= groundY && (this.vy <= 0 || groundY > this.prevY)) {
        this.y = groundY;
        this.vy = 0;
        this.grounded = true;
        this.fastFall = false;
        this.jumped = false;
        this.justLanded = true;
        // 空中按过滑铲：落地瞬间直接接滑铲
        if (this.pendingSlide) {
          this.pendingSlide = false;
          this.sliding = true;
          this.slideTimer = C.SLIDE_DURATION;
        }
      }
    }

    // 滑铲计时
    if (this.sliding) {
      this.slideTimer -= dt;
      if (this.slideTimer <= 0) this.sliding = false;
    }

    // ---- 姿态 ----
    const leanTarget = (targetX - this.x) * -0.16;
    this.body.rotation.z += (leanTarget - this.body.rotation.z) * Math.min(1, dt * 10);
    this.root.rotation.y += ((targetX - this.x) * 0.09 - this.root.rotation.y) * Math.min(1, dt * 10);

    if (this.sliding) {
      this.body.rotation.x += (-1.38 - this.body.rotation.x) * Math.min(1, dt * 18);
      this.body.position.y += (0.05 - this.body.position.y) * Math.min(1, dt * 18);
      this.body.position.z += (0.5 - this.body.position.z) * Math.min(1, dt * 18);
      this.legL.rotation.x += (-0.5 - this.legL.rotation.x) * Math.min(1, dt * 16);
      this.legR.rotation.x += (0.35 - this.legR.rotation.x) * Math.min(1, dt * 16);
      this.armL.rotation.x += (-0.4 - this.armL.rotation.x) * Math.min(1, dt * 16);
      this.armR.rotation.x += (-0.4 - this.armR.rotation.x) * Math.min(1, dt * 16);
    } else {
      this.body.rotation.x += (0 - this.body.rotation.x) * Math.min(1, dt * 14);
      this.body.position.y += (0 - this.body.position.y) * Math.min(1, dt * 14);
      this.body.position.z += (0 - this.body.position.z) * Math.min(1, dt * 14);

      if (!this.grounded) {
        // 腾空收腿
        this.legL.rotation.x += (-0.95 - this.legL.rotation.x) * Math.min(1, dt * 14);
        this.legR.rotation.x += (0.4 - this.legR.rotation.x) * Math.min(1, dt * 14);
        this.armL.rotation.x += (-2.3 - this.armL.rotation.x) * Math.min(1, dt * 12);
        this.armR.rotation.x += (-2.3 - this.armR.rotation.x) * Math.min(1, dt * 12);
      } else {
        this.cycle += dt * (5.5 + speedRs * 0.3);
        const s = Math.sin(this.cycle);
        const amp = running && !boarding ? 1 : 0;
        this.legL.rotation.x = s * 0.95 * amp;
        this.legR.rotation.x = -s * 0.95 * amp;
        this.armL.rotation.x = -s * 0.78 * amp;
        this.armR.rotation.x = s * 0.78 * amp;
        this.body.position.y = boarding ? 0.18 : Math.abs(s) * 0.045 * amp;
      }
    }

    this.root.position.set(this.x, this.y, C.PLAYER_Z);
    this.updateShadow(groundY);
  }
}
