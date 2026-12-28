import * as THREE from 'three';

const CHASE_SECONDS = 8;

export class Drone {
  constructor(scene) {
    this.root = new THREE.Group();
    this.rotors = [];
    const armor = new THREE.MeshStandardMaterial({ color: 0x38355c, metalness: 0.45 });
    const trim = new THREE.MeshBasicMaterial({ color: 0xff4836 });
    const lens = new THREE.MeshBasicMaterial({ color: 0xfff5e6 });
    const add = (geometry, material, x, y, z) => {
      const part = new THREE.Mesh(geometry, material);
      part.position.set(x, y, z);
      this.root.add(part);
      return part;
    };

    add(new THREE.BoxGeometry(0.56, 0.27, 0.46), armor, 0, 0, 0);
    add(new THREE.BoxGeometry(0.82, 0.07, 0.14), armor, 0, 0.06, 0);
    add(new THREE.BoxGeometry(0.46, 0.055, 0.04), trim, 0, 0, 0.23);
    add(new THREE.SphereGeometry(0.08, 12, 8), lens, 0, 0, 0.24);
    for (const side of [-1, 1]) {
      const x = side * 0.47;
      const ring = add(new THREE.TorusGeometry(0.24, 0.026, 8, 24), trim, x, 0.12, 0);
      ring.rotation.x = Math.PI / 2;
      this.rotors.push(add(new THREE.BoxGeometry(0.43, 0.025, 0.065), lens, x, 0.12, 0));
    }
    scene.add(this.root);
    this.reset();
  }

  reset() {
    this.time = 0;
    this.root.visible = false;
  }

  start(player) {
    this.time = CHASE_SECONDS;
    this.root.visible = true;
    this.root.position.set(player.x + (player.x > 0 ? -1 : 1), player.y + 1.7, 1.35);
  }

  update(dt, player, flying) {
    if (!this.time) return false;
    this.time = Math.max(0, this.time - dt);
    if (flying || !this.time) {
      this.reset();
      return true;
    }
    const age = CHASE_SECONDS - this.time;
    const pos = this.root.position;
    const target = player.x + (player.x > 0.5 ? -1.15 : 1.15);
    pos.x = THREE.MathUtils.damp(pos.x, target, 5, dt);
    pos.y = THREE.MathUtils.damp(pos.y, player.y + 1.6 + Math.sin(age * 6) * 0.14, 7, dt);
    pos.z = 1.2 + 0.32 * Math.sin(age * 3);
    this.root.rotation.z = (pos.x - target) * 0.15;
    for (const rotor of this.rotors) rotor.rotation.y += dt * 38;
    return false;
  }
}
