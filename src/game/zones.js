import * as THREE from 'three';

const zones = [
  { name: '霓虹都市', sky: 0x05010f, fog: 0x0a0420, rail: 0xff2fd0 },
  { name: '深海隧道', sky: 0x010f1f, fog: 0x013b4a, rail: 0x19c79a },
  { name: '云端天轨', sky: 0x2c1840, fog: 0xb35f4e, rail: 0xd98f32 },
];
const length = 600;
const zoneAt = distance => Math.floor(Math.max(0, distance) / length) % zones.length;

export class Zones {
  constructor(world) {
    this.world = world;
    this.tint = new THREE.Color();
    this.ribs = [];
    this.clouds = [];
    const glass = new THREE.MeshBasicMaterial({ color: 0x03303f, side: THREE.BackSide });
    const tube = new THREE.CylinderGeometry(10, 10, 12.1, 32, 1, true);
    const hoop = new THREE.TorusGeometry(9.8, 0.11, 8, 48);
    const aqua = new THREE.MeshBasicMaterial({ color: 0x19a99a });
    const cloud = new THREE.DodecahedronGeometry(1, 0);
    const peach = new THREE.MeshStandardMaterial({ color: 0xd9bcc9, emissive: 0x4a2648, emissiveIntensity: 0.7 });
    for (let i = 0; i < 18; i++) {
      const rib = new THREE.Group();
      const wall = new THREE.Mesh(tube, glass);
      wall.rotation.x = Math.PI / 2;
      rib.add(wall, new THREE.Mesh(hoop, aqua));
      rib.position.y = 3;
      this.ribs.push(rib);
      const bank = new THREE.Group();
      for (const side of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          const puff = new THREE.Mesh(cloud, peach);
          puff.scale.set(6 + j, 2 + j, 6);
          puff.position.set(side * (12 + j * 5), -4 + Math.sin(i + j) * 3, j * 2);
          bank.add(puff);
        }
      }
      this.clouds.push(bank);
      world.scene.add(rib, bank);
    }
    this.update(0);
  }

  update(distance) {
    const world = this.world;
    const index = zoneAt(distance);
    const zone = zones[index];
    const next = zones[(index + 1) % zones.length];
    const blend = THREE.MathUtils.smoothstep(distance % length, length - 90, length);
    world.scene.background.setHex(zone.sky).lerp(this.tint.setHex(next.sky), blend);
    world.scene.fog.color.setHex(zone.fog).lerp(this.tint.setHex(next.fog), blend);
    for (const mat of world.outerRails) {
      mat.emissive.setHex(zone.rail).lerp(this.tint.setHex(next.rail), blend);
    }
    const width = index === 2 ? 8.5 : 64;
    const nextWidth = next === zones[2] ? 8.5 : 64;
    world.floor.scale.x = THREE.MathUtils.lerp(width, nextWidth, blend) / 64;
    for (const building of world.buildings) {
      building.group.visible = zoneAt(distance - building.group.position.z) === 0;
    }
    for (const arch of world.arches) {
      arch.visible = zoneAt(distance - arch.position.z) === 0;
    }
    for (let i = 0; i < this.ribs.length; i++) {
      const z = 36 - ((i * 12 - distance % 216 + 216) % 216);
      const section = zoneAt(distance - z);
      this.ribs[i].position.z = z;
      this.clouds[i].position.z = z;
      this.ribs[i].visible = section === 1;
      this.clouds[i].visible = section === 2;
    }
    return zone.name;
  }
}
