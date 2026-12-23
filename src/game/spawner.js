import * as THREE from 'three';
import * as C from './constants.js';

const neon = (hex, i = 1.7) =>
  new THREE.MeshStandardMaterial({
    color: 0x05040f,
    emissive: hex,
    emissiveIntensity: i,
    roughness: 0.35,
    metalness: 0.35,
  });

const MAT = {
  dark: new THREE.MeshStandardMaterial({ color: 0x0b0724, roughness: 0.5, metalness: 0.55 }),
  dark2: new THREE.MeshStandardMaterial({ color: 0x140a2e, roughness: 0.45, metalness: 0.6 }),
  cyan: neon(0x22e6ff, 1.7),
  magenta: neon(0xff2fd0, 1.7),
  amber: neon(0xffb31f, 1.6),
};

// 坡道是地形，正反面都要可见
const RAMP_MAT = new THREE.MeshStandardMaterial({
  color: 0x120c33,
  roughness: 0.6,
  metalness: 0.4,
  side: THREE.DoubleSide,
});

const EDGE_CYAN = new THREE.LineBasicMaterial({ color: 0x7ef0ff });

// 每种障碍的碰撞盒（y0 为底部高度，h 为高度）
// roof: 顶面高度 —— 有这个字段说明可以站上去
const TYPES = {
  barrier: { w: 1.95, h: 0.85, y0: 0, d: 0.55 },
  gate: { w: 1.95, h: 2.1, y0: 1.3, d: 0.5 },
  crate: { w: 1.75, h: 2.15, y0: 0, d: 1.7, roof: 2.15 },
  train: { w: 1.9, h: C.TRAIN_ROOF_Y, y0: 0, d: 22, roof: C.TRAIN_ROOF_Y },
  ramp: { w: 1.9, h: C.TRAIN_ROOF_Y, y0: 0, d: C.RAMP_LEN, roof: C.TRAIN_ROOF_Y },
  // 车顶栏架：立在地铁车顶上的矮栏杆，只能跳过去；lift 表示模型整体抬高到车顶
  roofBarrier: {
    w: 1.95,
    h: 0.8,
    y0: C.TRAIN_ROOF_Y,
    d: 0.55,
    lift: C.TRAIN_ROOF_Y,
  },
};

/**
 * 坡道表面高度。
 * localZ 是相对坡道中心的 z，+z 一端朝向玩家（低端）。
 */
function rampHeight(localZ) {
  const t = (C.RAMP_LEN / 2 - localZ) / C.RAMP_WEDGE;
  return Math.max(0, Math.min(1, t)) * C.TRAIN_ROOF_Y;
}

function b(geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
}

function buildBarrier() {
  const g = new THREE.Group();
  g.add(b(new THREE.BoxGeometry(0.16, 0.78, 0.32), MAT.dark, -0.88, 0.39, 0));
  g.add(b(new THREE.BoxGeometry(0.16, 0.78, 0.32), MAT.dark, 0.88, 0.39, 0));
  g.add(b(new THREE.BoxGeometry(1.95, 0.34, 0.28), MAT.dark2, 0, 0.6, 0));
  g.add(b(new THREE.BoxGeometry(1.9, 0.1, 0.03), MAT.magenta, 0, 0.6, 0.16));
  g.add(b(new THREE.BoxGeometry(0.18, 0.1, 0.34), MAT.cyan, -0.88, 0.8, 0));
  g.add(b(new THREE.BoxGeometry(0.18, 0.1, 0.34), MAT.cyan, 0.88, 0.8, 0));
  return g;
}

function buildGate() {
  const g = new THREE.Group();
  g.add(b(new THREE.BoxGeometry(0.16, 3.4, 0.34), MAT.dark, -0.92, 1.7, 0));
  g.add(b(new THREE.BoxGeometry(0.16, 3.4, 0.34), MAT.dark, 0.92, 1.7, 0));
  g.add(b(new THREE.BoxGeometry(2.0, 0.66, 0.36), MAT.dark2, 0, 1.72, 0));
  // 底部警示亮条，提示可以从下面滑过去
  g.add(b(new THREE.BoxGeometry(2.02, 0.07, 0.4), MAT.cyan, 0, 1.41, 0));
  // 侧面斜纹
  for (let i = -1; i <= 1; i++) {
    g.add(b(new THREE.BoxGeometry(0.34, 0.5, 0.03), MAT.magenta, i * 0.58, 1.72, 0.19));
  }
  g.add(b(new THREE.BoxGeometry(2.06, 0.12, 0.4), MAT.magenta, 0, 3.38, 0));
  return g;
}

function buildCrate() {
  const g = new THREE.Group();
  const boxGeo = new THREE.BoxGeometry(1.75, 2.15, 1.7);
  const body = new THREE.Mesh(boxGeo, MAT.dark2);
  body.position.y = 1.075;
  g.add(body);
  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(boxGeo), EDGE_CYAN);
  edges.position.y = 1.075;
  g.add(edges);
  g.add(b(new THREE.BoxGeometry(1.79, 0.09, 1.74), MAT.cyan, 0, 2.13, 0));
  g.add(b(new THREE.BoxGeometry(1.79, 0.09, 1.74), MAT.cyan, 0, 0.09, 0));
  g.add(b(new THREE.BoxGeometry(1.2, 0.32, 0.03), MAT.magenta, 0, 1.2, 0.87));
  return g;
}

function buildTrain() {
  const g = new THREE.Group();
  // 车厢主体
  g.add(b(new THREE.BoxGeometry(1.9, 2.5, 22), MAT.dark, 0, 1.25, 0));
  // 车顶平台：顶面正好 2.6，可以直接站上去
  g.add(b(new THREE.BoxGeometry(1.94, 0.1, 22.05), MAT.magenta, 0, 2.55, 0));
  // 车侧灯带
  g.add(b(new THREE.BoxGeometry(0.05, 0.11, 22.05), MAT.cyan, -0.96, 1.95, 0));
  g.add(b(new THREE.BoxGeometry(0.05, 0.11, 22.05), MAT.cyan, 0.96, 1.95, 0));
  // 车窗
  g.add(b(new THREE.BoxGeometry(0.04, 0.52, 18), MAT.amber, -0.96, 1.55, 0));
  g.add(b(new THREE.BoxGeometry(0.04, 0.52, 18), MAT.amber, 0.96, 1.55, 0));
  // 车底泛光
  g.add(b(new THREE.BoxGeometry(1.94, 0.09, 22.05), MAT.cyan, 0, 0.07, 0));
  // 车头灯
  g.add(b(new THREE.BoxGeometry(0.4, 0.26, 0.08), MAT.amber, -0.55, 0.85, 11.02));
  g.add(b(new THREE.BoxGeometry(0.4, 0.26, 0.08), MAT.amber, 0.55, 0.85, 11.02));
  return g;
}

/** 楔形几何：低端在 +len/2，高端在 -len/2，底面贴地 */
function wedgeGeometry(w, len, h) {
  const hw = w / 2;
  const z0 = len / 2;
  const z1 = -len / 2;
  const pos = new Float32Array([
    -hw, 0, z0, hw, 0, z0, // 0,1 低端底
    -hw, 0, z1, hw, 0, z1, // 2,3 高端底
    -hw, h, z1, hw, h, z1, // 4,5 高端顶
  ]);
  const idx = [
    0, 1, 3, 0, 3, 2, // 底面
    2, 3, 5, 2, 5, 4, // 高端竖直面
    0, 5, 4, 0, 1, 5, // 斜面
    0, 2, 4, // 左侧
    1, 3, 5, // 右侧
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  // 转成非索引几何，得到硬边法线（低多边形观感）
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function buildRamp() {
  const g = new THREE.Group();
  const W = 1.9;
  const LW = C.RAMP_WEDGE;
  const LF = C.RAMP_FLAT;
  const H = C.TRAIN_ROOF_Y;
  const ang = Math.atan2(H, LW);
  const slopeLen = Math.hypot(LW, H);

  // 斜面：局部 z 从 +5 到 -2
  const wedge = new THREE.Mesh(wedgeGeometry(W, LW, H), RAMP_MAT);
  wedge.position.z = 1.5;
  g.add(wedge);

  // 顶部平台：局部 z 从 -2 到 -5
  g.add(b(new THREE.BoxGeometry(W, H, LF), MAT.dark2, 0, H / 2, -3.5));

  // 斜面两侧灯带
  for (const sx of [-0.88, 0.88]) {
    const strip = b(new THREE.BoxGeometry(0.1, 0.07, slopeLen), MAT.cyan, sx, 1.3, 1.5);
    strip.rotation.x = ang;
    g.add(strip);
  }

  // 坡底提示灯：告诉玩家从这里上去
  g.add(b(new THREE.BoxGeometry(W, 0.1, 0.14), MAT.magenta, 0, 0.05, 5));
  // 平台顶面灯带（不高于 2.6，避免脚陷进去）
  g.add(b(new THREE.BoxGeometry(W, 0.06, LF - 0.12), MAT.cyan, 0, H - 0.035, -3.5));

  return g;
}

/** 车顶栏架：几何从局部 y=0 起画，由 addObstacle 用 lift 抬到车顶高度 */
function buildRoofBarrier() {
  const g = new THREE.Group();
  g.add(b(new THREE.BoxGeometry(0.14, 0.8, 0.26), MAT.dark, -0.88, 0.4, 0));
  g.add(b(new THREE.BoxGeometry(0.14, 0.8, 0.26), MAT.dark, 0.88, 0.4, 0));
  g.add(b(new THREE.BoxGeometry(1.95, 0.2, 0.22), MAT.dark2, 0, 0.64, 0));
  g.add(b(new THREE.BoxGeometry(1.9, 0.09, 0.03), MAT.amber, 0, 0.64, 0.13));
  g.add(b(new THREE.BoxGeometry(0.16, 0.08, 0.28), MAT.magenta, -0.88, 0.82, 0));
  g.add(b(new THREE.BoxGeometry(0.16, 0.08, 0.28), MAT.magenta, 0.88, 0.82, 0));
  return g;
}

const BUILDERS = {
  barrier: buildBarrier,
  gate: buildGate,
  crate: buildCrate,
  train: buildTrain,
  ramp: buildRamp,
  roofBarrier: buildRoofBarrier,
};

const randLane = () => (Math.random() * 3) | 0;
const shuffle = (a) => a.slice().sort(() => Math.random() - 0.5);
const pick = (a) => a[(Math.random() * a.length) | 0];

/** 随机取一条不是 lane 的轨道（地面金币用） */
const otherLane = (lane) => (lane + 1 + ((Math.random() * 2) | 0)) % 3;
/** lane 的某一条相邻轨道 */
const neighborLane = (lane) => (lane === 0 ? 1 : lane === 2 ? 1 : Math.random() < 0.5 ? 0 : 2);

const TRAIN_D = 22; // 列车长度，与 TYPES.train.d 保持一致

/** 起跳点到障碍的距离：角色在障碍正上方到达抛物线顶点 */
const jumpLead = (speed) => speed * (C.JUMP_VELOCITY / C.GRAVITY) + 3;

/**
 * 障碍编组（chunk），一组就是地图循环里的一个图块。
 * 「车顶」系列是主角：
 *   rampRoof  单坡道 + 单车，入门车顶跑
 *   rampLong  坡道 + 两节连挂车厢，车顶中段有栏架必须跳
 *   roofHop   坡道上车顶后，相邻轨并排一节车顶，可以横向跳过去吃金币
 *   doubleRamp 两条道各一套坡道+列车，第三条道跑地面
 *   trainWall 三条道全是列车，只有一条有坡道，必须冲上去
 * 地面系列负责节奏间隙：jumpOne / slideOne / twinBlock / tripleJump / tripleSlide。
 */
const CHUNKS = [
  // ---- 地面 ----
  {
    id: 'jumpOne',
    weight: 3,
    minDist: 0,
    build(sp, z, speed) {
      const lane = randLane();
      const zb = z - jumpLead(speed);
      sp.addObstacle('barrier', lane, zb);
      sp.addJumpArc(lane, zb, speed);
      sp.addCoinLine(otherLane(lane), z - 12, 6, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'slideOne',
    weight: 3,
    minDist: 0,
    build(sp, z, speed) {
      const lane = randLane();
      const zg = z - 15;
      sp.addObstacle('gate', lane, zg);
      sp.addSlideTrail(lane, zg, speed);
      sp.addCoinLine(otherLane(lane), z - 8, 6, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'twinBlock',
    weight: 3,
    minDist: 50,
    build(sp, z, speed) {
      const order = shuffle([0, 1, 2]);
      const blocked = order.slice(0, 2);
      const free = order[2];
      for (const lane of blocked) {
        const type = pick(['barrier', 'gate', 'crate']);
        const zz = z - (12 + Math.random() * 6);
        sp.addObstacle(type, lane, zz);
        if (type === 'barrier') sp.addJumpArc(lane, zz, speed);
        else if (type === 'gate') sp.addSlideTrail(lane, zz, speed);
      }
      sp.addCoinLine(free, z - 10, 8, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'tripleJump',
    weight: 2,
    minDist: 240,
    build(sp, z, speed) {
      const zb = z - jumpLead(speed) - 2;
      for (const lane of [0, 1, 2]) sp.addObstacle('barrier', lane, zb);
      sp.addJumpArc(randLane(), zb, speed);
    },
  },
  {
    id: 'tripleSlide',
    weight: 2,
    minDist: 420,
    build(sp, z, speed) {
      const zg = z - 17;
      for (const lane of [0, 1, 2]) sp.addObstacle('gate', lane, zg);
      sp.addSlideTrail(randLane(), zg, speed);
    },
  },

  // ---- 车顶 ----
  {
    id: 'rampRoof',
    weight: 4,
    minDist: 0,
    build(sp, z, speed) {
      const lane = randLane();
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      sp.addObstacle('ramp', lane, zr);
      sp.addObstacle('train', lane, zt);
      sp.addRampCoins(lane, zr);
      sp.addRoofCoins(lane, zt);
      sp.addCoinLine(otherLane(lane), z - 14, 10, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'rampLong',
    weight: 4,
    minDist: 120,
    build(sp, z, speed) {
      const lane = randLane();
      const zr = z - 22;
      const zt1 = zr - C.RAMP_TO_TRAIN;
      const zt2 = zt1 - TRAIN_D;
      sp.addObstacle('ramp', lane, zr);
      sp.addObstacle('train', lane, zt1);
      sp.addObstacle('train', lane, zt2);
      sp.addRampCoins(lane, zr);
      sp.addRoofCoins(lane, zt1);
      // 第二辆车顶上立一道栏架，只能跳过去（金币弧线铺在栏架上方）
      sp.addObstacle('roofBarrier', lane, zt2);
      sp.addJumpArc(lane, zt2, speed, C.TRAIN_ROOF_Y);
      sp.addCoinLine(otherLane(lane), z - 16, 14, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'roofHop',
    weight: 4,
    minDist: 300,
    build(sp, z, speed) {
      const lane = randLane();
      const adj = neighborLane(lane);
      const free = 3 - lane - adj;
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      sp.addObstacle('ramp', lane, zr);
      sp.addObstacle('train', lane, zt);
      sp.addObstacle('train', adj, zt);
      sp.addRampCoins(lane, zr);
      sp.addRoofCoins(lane, zt);
      // 相邻车顶也铺金币，上去后可以横跳过去接着吃
      sp.addRoofCoins(adj, zt);
      sp.addCoinLine(free, z - 12, 12, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'doubleRamp',
    weight: 3,
    minDist: 600,
    build(sp, z, speed) {
      const free = randLane();
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      for (const lane of [0, 1, 2]) {
        if (lane === free) continue;
        sp.addObstacle('ramp', lane, zr);
        sp.addObstacle('train', lane, zt);
        sp.addRampCoins(lane, zr);
        sp.addRoofCoins(lane, zt);
      }
      sp.addCoinLine(free, z - 12, 14, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'trainWall',
    weight: 2,
    minDist: 800,
    build(sp, z, speed) {
      const up = randLane();
      const zt = z - 32;
      // 三条道全停着车，只有 up 这条道前面架了坡道
      const zr = zt + C.RAMP_TO_TRAIN;
      sp.addObstacle('ramp', up, zr);
      sp.addRampCoins(up, zr);
      for (const lane of [0, 1, 2]) {
        sp.addObstacle('train', lane, zt);
        sp.addRoofCoins(lane, zt);
      }
    },
  },
];

export class Spawner {
  constructor(scene) {
    this.scene = scene;
    this.obstacles = [];
    this.coins = [];
    this.pools = new Map();
    this.coinPool = [];

    this.coinGeo = new THREE.TorusGeometry(0.32, 0.085, 8, 22);
    this.coinMat = new THREE.MeshStandardMaterial({
      color: 0x2a1a00,
      emissive: 0xffb31f,
      emissiveIntensity: 2.2,
      metalness: 0.85,
      roughness: 0.22,
    });

    this.reset();
  }

  reset() {
    for (const o of this.obstacles) this.disposeObstacle(o);
    this.obstacles.length = 0;
    for (const c of this.coins) this.disposeCoin(c);
    this.coins.length = 0;

    this.traveled = 0;
    this.lastChunk = null;
    this.bag = [];
    this.buildMinZ = 0;
  }

  /** 开局先在玩家前方铺几组，避免前十秒空跑 */
  prefill(speed) {
    let z = -50;
    let guard = 0;
    while (z > -150 && guard++ < 8) {
      this.buildMinZ = z;
      this.pickChunk().build(this, z, speed);
      const len = z - this.buildMinZ + 4;
      z = z - len - speed * 0.55;
    }
  }

  /**
   * 洗牌袋选块：按权重把可用编组放进袋子（权重即份数），一轮内不连续重复；
   * 抽完再按当前已跑距离重新装袋，新编组随距离解锁后自然进入下一轮。
   */
  pickChunk() {
    const eligible = (c) => c !== this.lastChunk && this.traveled >= (c.minDist || 0);
    let bag = this.bag.filter(eligible);
    if (!bag.length) {
      bag = [];
      for (const c of CHUNKS) {
        if (!eligible(c)) continue;
        for (let i = 0; i < c.weight; i++) bag.push(c);
      }
      for (let i = bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        const t = bag[i];
        bag[i] = bag[j];
        bag[j] = t;
      }
    }
    if (!bag.length) return CHUNKS[0];

    const chosen = bag.pop();
    this.bag = bag;
    this.lastChunk = chosen;
    return chosen;
  }

  /** 已存在物体中最深的 z（最远端），用于判断什么时候投放下一组 */
  deepestZ() {
    let d = Infinity;
    for (const o of this.obstacles) {
      const z = o.z - o.hd;
      if (z < d) d = z;
    }
    for (const c of this.coins) {
      if (c.z < d) d = c.z;
    }
    return d;
  }

  spawnChunk(speed) {
    this.buildMinZ = C.SPAWN_Z;
    this.pickChunk().build(this, C.SPAWN_Z, speed);
  }

  addObstacle(type, lane, z) {
    const def = TYPES[type];
    let arr = this.pools.get(type);
    if (!arr) {
      arr = [];
      this.pools.set(type, arr);
    }

    let mesh = arr.pop();
    if (!mesh) {
      mesh = BUILDERS[type]();
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.position.set(C.LANES[lane], def.lift || 0, z);

    const o = {
      type,
      lane,
      x: C.LANES[lane],
      z,
      hw: def.w / 2,
      hd: def.d / 2,
      y0: def.y0,
      h: def.h,
      roof: def.roof,
      mesh,
    };
    this.obstacles.push(o);

    const back = z - def.d / 2;
    if (back < this.buildMinZ) this.buildMinZ = back;
    return o;
  }

  disposeObstacle(o) {
    o.mesh.visible = false;
    o.mesh.position.set(0, -50, 0);
    let arr = this.pools.get(o.type);
    if (!arr) {
      arr = [];
      this.pools.set(o.type, arr);
    }
    arr.push(o.mesh);
  }

  // ---- 金币摆放 ----

  /**
   * 跳跃弧线：按角色真实跳跃抛物线（v0=12.4, g=34）逐点铺金币，
   * 保证起跳后身体中心正好穿过去。放在需要跳的障碍正上方。
   * baseY 用于车顶栏架：整条弧线抬到车顶高度。
   */
  addJumpArc(lane, zBarrier, speed, baseY = 0) {
    const T = (2 * C.JUMP_VELOCITY) / C.GRAVITY;
    const n = Math.max(5, Math.round((speed * 0.6 * T) / 1.55));
    for (let i = 0; i < n; i++) {
      const t = (0.2 + (0.6 * i) / (n - 1)) * T;
      const y = C.JUMP_VELOCITY * t - 0.5 * C.GRAVITY * t * t;
      const dz = speed * (T / 2 - t);
      this.addCoin(lane, zBarrier + dz, baseY + y + C.COIN_Y);
    }
  }

  /** 滑铲门下的低空金币 */
  addSlideTrail(lane, zGate, speed) {
    const span = Math.max(4, speed * 0.5);
    const n = 6;
    for (let i = 0; i < n; i++) {
      this.addCoin(lane, zGate - span / 2 + (span * i) / (n - 1), C.SLIDE_COIN_Y);
    }
  }

  /** 沿坡道斜面铺到车顶 */
  addRampCoins(lane, zRamp) {
    for (let lz = C.RAMP_LEN / 2 - 0.5; lz > -3.7; lz -= 1.15) {
      this.addCoin(lane, zRamp + lz, rampHeight(lz) + C.COIN_Y);
    }
  }

  /** 车顶上一整排金币，诱导玩家走坡道上去 */
  addRoofCoins(lane, zTrain) {
    const y = C.TRAIN_ROOF_Y + C.COIN_Y;
    for (let i = 0; i < 9; i++) {
      this.addCoin(lane, zTrain + 9.5 - i * 2.4, y);
    }
  }

  /** 平铺金币 */
  addCoinLine(lane, z, count, y, step) {
    for (let i = 0; i < count; i++) {
      this.addCoin(lane, z - i * step, y);
    }
  }

  addCoin(lane, z, y) {
    let mesh = this.coinPool.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.position.set(C.LANES[lane], y, z);
    mesh.rotation.set(0, Math.random() * Math.PI, 0);

    this.coins.push({ x: C.LANES[lane], z, baseY: y, phase: Math.random() * 6.28, mesh });

    if (z < this.buildMinZ) this.buildMinZ = z;
  }

  disposeCoin(c) {
    c.mesh.visible = false;
    c.mesh.position.set(0, -50, 0);
    this.coinPool.push(c.mesh);
  }

  // ---- 支撑与碰撞 ----

  /**
   * 玩家脚下最高的可站立平台（坡道按当前位置插值）。
   * airborne=true 时只认「角色腾空时脚底已经不低于」的顶面：
   * 从地面起跳最高 2.26 米，够不到 2.6 米的车顶，所以只能走坡道上去，
   * 跳起来横切进列车侧面会被 overlaps 判成撞车。
   */
  supportAt(x, z, feetY = Infinity, airborne = false) {
    let best = 0;
    for (const o of this.obstacles) {
      if (o.roof === undefined) continue;
      // 支撑范围与碰撞范围对齐，避免踩在边缘时「没有支撑但判定撞上」
      if (Math.abs(x - o.x) > o.hw + C.PLAYER_HW + 0.02) continue;
      if (Math.abs(z - o.z) > o.hd + C.PLAYER_HD + 0.02) continue;
      const top = o.type === 'ramp' ? rampHeight(z - o.z) : o.roof;
      if (airborne) {
        const tol = o.type === 'ramp' ? C.RAMP_STEP_UP : 0.15;
        if (top > feetY + tol) continue;
      }
      if (top > best) best = top;
    }
    return best;
  }

  overlaps(p, o) {
    if (Math.abs(p.x - o.x) >= p.hw + o.hw) return false;
    if (Math.abs(C.PLAYER_Z - o.z) >= p.hd + o.hd) return false;

    if (o.type === 'ramp') {
      // 坡道是地形：脚底贴近坡面（从低端上坡）才不致命；
      // 从侧面或高处切进来按撞侧面处理，防止被支撑逻辑直接抬上车顶
      const surf = rampHeight(C.PLAYER_Z - o.z);
      return surf > p.y + C.RAMP_STEP_UP;
    }

    const top = o.y0 + o.h;
    // 已经站到顶面上（车顶/箱顶）不算撞
    if (o.roof !== undefined && p.y >= top - 0.15) return false;

    return p.y < top && p.y + p.h > o.y0;
  }

  touchesCoin(p, c) {
    if (Math.abs(p.x - c.x) > 0.92) return false;
    if (Math.abs(c.z - C.PLAYER_Z) > 0.95) return false;
    const center = p.y + p.h * 0.5;
    return Math.abs(center - c.mesh.position.y) < 1.2;
  }

  /** 只负责推进世界：移动、回收、按需投放 */
  moveWorld(dt, speed) {
    const dz = speed * dt;
    this.traveled += dz;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += dz;
      o.mesh.position.z = o.z;
      if (o.z - o.hd > C.DESPAWN_Z) {
        this.disposeObstacle(o);
        this.obstacles.splice(i, 1);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += dz;
      c.phase += dt * 4;
      c.mesh.position.z = c.z;
      c.mesh.position.y = c.baseY + Math.sin(c.phase) * 0.09;
      c.mesh.rotation.y += dt * 3.4;
      if (c.z > C.DESPAWN_Z) {
        this.disposeCoin(c);
        this.coins.splice(i, 1);
      }
    }

    // 最后一组过去足够距离后再投放下一组
    const gap = 14 + speed * 0.45;
    if (this.deepestZ() > C.SPAWN_Z + gap) {
      this.spawnChunk(speed);
    }
  }

  /** 负责判定：碰撞与吃金币，需在玩家更新之后调用 */
  resolve(player, cb) {
    const p = player.hitbox();
    let hit = false;

    for (const o of this.obstacles) {
      if (this.overlaps(p, o)) {
        hit = true;
        break;
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (!hit && this.touchesCoin(p, c)) {
        this.disposeCoin(c);
        this.coins.splice(i, 1);
        if (cb && cb.onCoin) cb.onCoin();
      }
    }

    if (hit && cb && cb.onHit) cb.onHit();
  }
}
