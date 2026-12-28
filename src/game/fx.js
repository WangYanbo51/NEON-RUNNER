import * as THREE from 'three';

const MAX_PARTICLES = 160;

/**
 * 轻量粒子系统：金币拾取火花、撞击碎屑、落地烟尘。
 * 全部是发光小方块（加法混合 + Bloom 泛光），对象池复用，不产生新的几何/材质。
 */
export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    this.parts = []; // 活跃粒子
    this.pool = []; // 回收池
  }

  /**
   * 迸发一簇粒子。
   * vz 用于叠加世界滚动速度，让粒子跟着场景走而不是瞬间被甩在身后。
   */
  burst({
    x,
    y,
    z,
    count = 8,
    colors = [0x22e6ff, 0xff2fd0],
    speed = 4,
    up = 2,
    life = 0.6,
    size = 1,
    spread = 0.25,
    vz = 0,
  }) {
    for (let i = 0; i < count; i++) {
      let p = this.pool.pop();
      if (!p) {
        if (this.parts.length >= MAX_PARTICLES) return;
        const mat = new THREE.MeshBasicMaterial({
          color: 0xffffff,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const mesh = new THREE.Mesh(this.geo, mat);
        this.scene.add(mesh);
        p = { mesh, mat, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, size: 1, spinX: 0, spinY: 0 };
      }
      p.mat.color.setHex(colors[(Math.random() * colors.length) | 0]);
      p.mesh.position.set(
        x + (Math.random() - 0.5) * spread,
        y + (Math.random() - 0.5) * spread,
        z + (Math.random() - 0.5) * spread
      );
      const a = Math.random() * Math.PI * 2;
      const r = speed * (0.35 + Math.random() * 0.65);
      p.vx = Math.cos(a) * r;
      p.vy = up * (0.3 + Math.random() * 0.9) + Math.sin(a) * r * 0.35;
      p.vz = vz + Math.sin(a) * r * 0.5;
      p.maxLife = life * (0.6 + Math.random() * 0.6);
      p.life = p.maxLife;
      p.size = size * (0.6 + Math.random() * 0.8);
      p.spinX = (Math.random() - 0.5) * 14;
      p.spinY = (Math.random() - 0.5) * 14;
      p.mesh.rotation.set(Math.random() * 6.28, Math.random() * 6.28, 0);
      p.mesh.scale.setScalar(p.size);
      p.mesh.visible = true;
      this.parts.push(p);
    }
  }

  update(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        this.pool.push(p);
        this.parts.splice(i, 1);
        continue;
      }
      p.vy -= 16 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      if (p.mesh.position.y < 0.06) {
        p.mesh.position.y = 0.06;
        p.vy *= -0.35;
      }
      p.mesh.rotation.x += p.spinX * dt;
      p.mesh.rotation.y += p.spinY * dt;
      const k = p.life / p.maxLife;
      p.mesh.scale.setScalar(p.size * (0.25 + 0.75 * k));
      p.mat.opacity = Math.min(1, k * 1.6);
    }
  }

  /** 重新开局时清空所有粒子 */
  clear() {
    for (const p of this.parts) {
      p.mesh.visible = false;
      this.pool.push(p);
    }
    this.parts.length = 0;
  }
}
