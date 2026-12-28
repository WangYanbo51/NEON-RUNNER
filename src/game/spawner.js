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
  red: neon(0xff3b30, 2.0),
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
  // 迎面列车：车顶可以站，但只能从相邻车顶横跳过来（从地面起跳高度够不到）；
  // 正面撞上或从侧面切进去仍按撞击处理
  oncoming: { w: 1.9, h: C.TRAIN_ROOF_Y, y0: 0, d: 22, roof: C.TRAIN_ROOF_Y },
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

/** 迎面列车：朝玩家方向疾驰而来，琥珀色车顶 + 红色车头警示条，和普通列车一眼区分 */
function buildOncoming() {
  const g = new THREE.Group();
  g.add(b(new THREE.BoxGeometry(1.9, 2.5, 22), MAT.dark, 0, 1.25, 0));
  g.add(b(new THREE.BoxGeometry(1.94, 0.1, 22.05), MAT.amber, 0, 2.55, 0));
  g.add(b(new THREE.BoxGeometry(0.05, 0.11, 22.05), MAT.amber, -0.96, 1.95, 0));
  g.add(b(new THREE.BoxGeometry(0.05, 0.11, 22.05), MAT.amber, 0.96, 1.95, 0));
  g.add(b(new THREE.BoxGeometry(0.04, 0.52, 18), MAT.amber, -0.96, 1.55, 0));
  g.add(b(new THREE.BoxGeometry(0.04, 0.52, 18), MAT.amber, 0.96, 1.55, 0));
  // 车底红光
  g.add(b(new THREE.BoxGeometry(1.94, 0.09, 22.05), MAT.red, 0, 0.07, 0));
  // 车头（+z 一侧）大灯与警示横条
  g.add(b(new THREE.BoxGeometry(1.5, 0.2, 0.1), MAT.red, 0, 2.15, 11.03));
  g.add(b(new THREE.BoxGeometry(0.5, 0.3, 0.1), MAT.amber, -0.55, 0.85, 11.03));
  g.add(b(new THREE.BoxGeometry(0.5, 0.3, 0.1), MAT.amber, 0.55, 0.85, 11.03));
  // 车顶两头的警示条
  g.add(b(new THREE.BoxGeometry(1.72, 0.09, 0.5), MAT.red, 0, 2.56, 10.4));
  g.add(b(new THREE.BoxGeometry(1.72, 0.09, 0.5), MAT.red, 0, 2.56, -10.4));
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
  oncoming: buildOncoming,
  ramp: buildRamp,
  roofBarrier: buildRoofBarrier,
};

const shuffle = (a) => a.slice().sort(() => Math.random() - 0.5);
const pick = (a) => a[(Math.random() * a.length) | 0];

const TRAIN_D = 22; // 列车长度，与 TYPES.train.d 保持一致

/** 起跳点到障碍的距离：角色在障碍正上方到达抛物线顶点 */
const jumpLead = (speed) => speed * (C.JUMP_VELOCITY / C.GRAVITY) + 3;

/** 从空闲车道里挑一条不在 used 里的轨道，没有就返回 -1 */
function pickOther(sp, used) {
  const opts = sp.freeLanes().filter((l) => !used.includes(l));
  return opts.length ? pick(opts) : -1;
}

/** 从 lanes 里找一对相邻车道（0-1 或 1-2），没有返回 null */
function adjacentPair(lanes) {
  const pairs = [];
  for (let a = 0; a < 3; a++) {
    if (!lanes.includes(a) || !lanes.includes(a + 1)) continue;
    pairs.push([a, a + 1]);
  }
  return pairs.length ? pick(pairs) : null;
}

/** 一节车厢：可带车顶金币，或带一根必须跳过去的栏架（金币换成跳跃弧线） */
function addRoofCar(sp, lane, zc, { coins = true, barrier = false, speed = 0 } = {}) {
  sp.addObstacle('train', lane, zc);
  if (barrier) {
    sp.addObstacle('roofBarrier', lane, zc);
    sp.addJumpArc(lane, zc, speed, C.TRAIN_ROOF_Y);
  } else if (coins) {
    sp.addRoofCoins(lane, zc);
  }
}

/** 退化版车顶：只有一条道坡道 + 两节车（第二节带栏架），另一条空闲道铺地面金币 */
function buildSoloRoof(sp, z, speed) {
  const lane = pick(sp.freeLanes());
  const zr = z - 22;
  const zt = zr - C.RAMP_TO_TRAIN;
  sp.addObstacle('ramp', lane, zr);
  sp.addRampCoins(lane, zr);
  addRoofCar(sp, lane, zt, { speed });
  addRoofCar(sp, lane, zt - TRAIN_D, { barrier: true, speed });
  const other = pickOther(sp, [lane]);
  if (other >= 0) sp.addCoinLine(other, z - 14, 10, C.GROUND_COIN_Y, 2.6);
}

/**
 * 障碍编组（chunk），一组就是地图循环里的一个图块。
 * 「车顶」系列是主角，权重明显高于地面：
 *   rampRoof    单坡道 + 单车，入门车顶跑
 *   rampLong    坡道 + 两节连挂车厢，车顶中段有栏架必须跳
 *   roofHop     坡道 + 并排两道各两节车厢，车顶栏架 + 邻车顶金币，左右横跳
 *   roofTriple  三道全是列车（2/3/2 节长短错落），车顶栏架 + 满车顶金币
 *   roofZigzag  三道阶梯车场：边道 2 节→中道 3 节→另一侧边道 2 节，边跳边躲栏架
 *   oncomingRoof 两条相邻道跑车顶，第三条道有列车迎面冲来（危险道）
 *   doubleRamp  两条道各一套坡道 + 两节列车，第三条道跑地面
 *   trainWall   空闲车道全是两节列车，只有一条有坡道，必须冲上去
 * 地面系列：jumpOne / slideOne / twinBlock / tripleJump / tripleSlide / oncomingDodge。
 * 所有图块都用 sp.freeLanes() 选道：有迎面列车在途时自动避开它所在的车道。
 */
export const CHUNKS = [
  // ---- 地面 ----
  {
    id: 'jumpOne',
    weight: 2,
    minDist: 0,
    build(sp, z, speed) {
      const lane = pick(sp.freeLanes());
      const zb = z - jumpLead(speed);
      sp.addObstacle('barrier', lane, zb);
      sp.addJumpArc(lane, zb, speed);
      const other = pickOther(sp, [lane]);
      if (other >= 0) sp.addCoinLine(other, z - 12, 6, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'slideOne',
    weight: 2,
    minDist: 0,
    build(sp, z, speed) {
      const lane = pick(sp.freeLanes());
      const zg = z - 15;
      sp.addObstacle('gate', lane, zg);
      sp.addSlideTrail(lane, zg, speed);
      const other = pickOther(sp, [lane]);
      if (other >= 0) sp.addCoinLine(other, z - 8, 6, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'twinBlock',
    weight: 2,
    minDist: 150,
    build(sp, z, speed) {
      const free = shuffle(sp.freeLanes());
      const blocked = free.slice(0, Math.min(2, free.length - 1));
      const clear = free[blocked.length];
      for (const lane of blocked) {
        const type = pick(['barrier', 'gate', 'crate']);
        const zz = z - (12 + Math.random() * 6);
        sp.addObstacle(type, lane, zz);
        if (type === 'barrier') sp.addJumpArc(lane, zz, speed);
        else if (type === 'gate') sp.addSlideTrail(lane, zz, speed);
      }
      sp.addCoinLine(clear, z - 10, 8, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'tripleJump',
    weight: 2,
    minDist: 600,
    build(sp, z, speed) {
      const lanes = sp.freeLanes();
      const zb = z - jumpLead(speed) - 2;
      for (const lane of lanes) sp.addObstacle('barrier', lane, zb);
      sp.addJumpArc(pick(lanes), zb, speed);
    },
  },
  {
    id: 'tripleSlide',
    weight: 2,
    minDist: 1150,
    build(sp, z, speed) {
      const lanes = sp.freeLanes();
      const zg = z - 17;
      for (const lane of lanes) sp.addObstacle('gate', lane, zg);
      sp.addSlideTrail(pick(lanes), zg, speed);
    },
  },
  {
    id: 'oncomingDodge',
    weight: 2,
    minDist: 950,
    build(sp, z, speed) {
      // 迎面车走一条道，另外的空闲道全部架门框：贴着门框滑铲，和迎面车擦身而过
      const free = sp.freeLanes();
      const zEnc = z - 26;
      const laneO = pick(shuffle(free));
      const gates = free.filter((l) => l !== laneO);
      if (gates.length && sp.canAddOncoming(laneO, zEnc, speed)) {
        sp.addOncoming(laneO, zEnc, speed);
        for (const lane of gates) sp.addObstacle('gate', lane, zEnc);
        sp.addSlideTrail(pick(gates), zEnc, speed);
        return;
      }
      // 没有迎面车可放（上一列还没走完 / 车道不空）：退化成一道普通门框
      const lane = pick(free);
      sp.addObstacle('gate', lane, zEnc);
      sp.addSlideTrail(lane, zEnc, speed);
      const other = pickOther(sp, [lane]);
      if (other >= 0) sp.addCoinLine(other, z - 14, 6, C.GROUND_COIN_Y, 2.6);
    },
  },

  // ---- 车顶 ----
  {
    id: 'rampRoof',
    weight: 3,
    minDist: 0,
    build(sp, z, speed) {
      const lane = pick(sp.freeLanes());
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      sp.addObstacle('ramp', lane, zr);
      sp.addRampCoins(lane, zr);
      addRoofCar(sp, lane, zt, { speed });
      const other = pickOther(sp, [lane]);
      if (other >= 0) sp.addCoinLine(other, z - 14, 10, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'rampLong',
    weight: 3,
    minDist: 300,
    build(sp, z, speed) {
      const lane = pick(sp.freeLanes());
      const zr = z - 22;
      const zt1 = zr - C.RAMP_TO_TRAIN;
      const zt2 = zt1 - TRAIN_D;
      sp.addObstacle('ramp', lane, zr);
      sp.addRampCoins(lane, zr);
      addRoofCar(sp, lane, zt1, { speed });
      // 第二辆车顶中段立栏架，只能跳过去（金币弧线铺在栏架上方）
      addRoofCar(sp, lane, zt2, { barrier: true, speed });
      const other = pickOther(sp, [lane]);
      if (other >= 0) sp.addCoinLine(other, z - 16, 14, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'roofHop',
    weight: 4,
    minDist: 480,
    build(sp, z, speed) {
      const free = sp.freeLanes();
      const pair = adjacentPair(free);
      if (!pair) {
        buildSoloRoof(sp, z, speed);
        return;
      }
      const R = pick(pair);
      const H = pair[0] === R ? pair[1] : pair[0];
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      const zt2 = zt - TRAIN_D;
      sp.addObstacle('ramp', R, zr);
      sp.addRampCoins(R, zr);
      // 坡道道：第一节车顶金币，第二节立栏架（跳过去，或提前横跳到邻车）
      addRoofCar(sp, R, zt, { speed });
      addRoofCar(sp, R, zt2, { barrier: true, speed });
      // 相邻道：两节车顶全铺金币，上去后可以左右横跳接着吃
      addRoofCar(sp, H, zt, { speed });
      addRoofCar(sp, H, zt2, { speed });
      const F = pickOther(sp, [R, H]);
      if (F >= 0) sp.addCoinLine(F, z - 10, 10, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'roofTriple',
    weight: 4,
    minDist: 780,
    build(sp, z, speed) {
      const free = sp.freeLanes();
      if (free.length < 3) {
        buildSoloRoof(sp, z, speed);
        return;
      }
      const R = pick(free);
      const others = shuffle(free.filter((l) => l !== R));
      const L3 = others[0];
      const L2 = others[1];
      const zt = z - 36;
      const zr = zt + C.RAMP_TO_TRAIN;
      // 坡道道：两节，第一节金币，第二节栏架
      sp.addObstacle('ramp', R, zr);
      sp.addRampCoins(R, zr);
      addRoofCar(sp, R, zt, { speed });
      addRoofCar(sp, R, zt - TRAIN_D, { barrier: true, speed });
      // 长道：三节，最后一节中段栏架；一路金币，引导横跳到这条道上继续
      addRoofCar(sp, L3, zt, { speed });
      addRoofCar(sp, L3, zt - TRAIN_D, { speed });
      addRoofCar(sp, L3, zt - 2 * TRAIN_D, { barrier: true, speed });
      // 另一条两节，全金币
      addRoofCar(sp, L2, zt, { speed });
      addRoofCar(sp, L2, zt - TRAIN_D, { speed });
    },
  },
  {
    id: 'roofZigzag',
    weight: 4,
    minDist: 1350,
    build(sp, z, speed) {
      const free = sp.freeLanes();
      if (free.length < 3) {
        buildSoloRoof(sp, z, speed);
        return;
      }
      const R = pick([0, 2]); // 坡道在边道：R(2节) → M(3节) → F(2节) 左右横跳
      const M = 1;
      const F = R === 0 ? 2 : 0;
      const zt = z - 34;
      const zr = zt + C.RAMP_TO_TRAIN;
      sp.addObstacle('ramp', R, zr);
      sp.addRampCoins(R, zr);
      // R：两节，第二节栏架 —— 跳过去或提前横跳到中道
      addRoofCar(sp, R, zt, { speed });
      addRoofCar(sp, R, zt - TRAIN_D, { barrier: true, speed });
      // M：三节全金币，作为中转主道
      addRoofCar(sp, M, zt, { speed });
      addRoofCar(sp, M, zt - TRAIN_D, { speed });
      addRoofCar(sp, M, zt - 2 * TRAIN_D, { speed });
      // F：车头晚一节的两节车，第二节栏架
      addRoofCar(sp, F, zt - TRAIN_D, { speed });
      addRoofCar(sp, F, zt - 2 * TRAIN_D, { barrier: true, speed });
    },
  },
  {
    id: 'oncomingRoof',
    weight: 3,
    minDist: 1600,
    build(sp, z, speed) {
      const free = sp.freeLanes();
      const zt = z - 38;
      const zr = zt + C.RAMP_TO_TRAIN;
      const zEnc = zt - 14;
      // 迎面车走边道，剩下相邻的两条道留给玩家在车顶左右横跳
      let O = -1;
      for (const l of shuffle(free.filter((l) => l === 0 || l === 2))) {
        if (sp.canAddOncoming(l, zEnc, speed)) {
          O = l;
          break;
        }
      }
      let R;
      let H;
      if (O >= 0) {
        const rest = [0, 1, 2].filter((l) => l !== O);
        R = pick(rest);
        H = rest[0] === R ? rest[1] : rest[0];
      } else {
        const pair = adjacentPair(free);
        if (!pair) {
          buildSoloRoof(sp, z, speed);
          return;
        }
        R = pick(pair);
        H = pair[0] === R ? pair[1] : pair[0];
      }
      sp.addObstacle('ramp', R, zr);
      sp.addRampCoins(R, zr);
      addRoofCar(sp, R, zt, { speed });
      addRoofCar(sp, R, zt - TRAIN_D, { barrier: true, speed });
      addRoofCar(sp, H, zt, { speed });
      addRoofCar(sp, H, zt - TRAIN_D, { speed });
      if (O >= 0) sp.addOncoming(O, zEnc, speed);
    },
  },
  {
    id: 'doubleRamp',
    weight: 3,
    minDist: 1900,
    build(sp, z, speed) {
      const free = shuffle(sp.freeLanes());
      const up = free.slice(0, Math.min(2, free.length));
      const zr = z - 20;
      const zt = zr - C.RAMP_TO_TRAIN;
      for (const lane of up) {
        sp.addObstacle('ramp', lane, zr);
        sp.addRampCoins(lane, zr);
        addRoofCar(sp, lane, zt, { speed });
        addRoofCar(sp, lane, zt - TRAIN_D, { speed });
      }
      const ground = free[up.length];
      if (ground !== undefined) sp.addCoinLine(ground, z - 12, 14, C.GROUND_COIN_Y, 2.6);
    },
  },
  {
    id: 'trainWall',
    weight: 2,
    minDist: 2300,
    build(sp, z, speed) {
      const free = sp.freeLanes();
      const up = pick(free);
      const zt = z - 32;
      const zr = zt + C.RAMP_TO_TRAIN;
      // 空闲车道全排两节列车，只有 up 这条道前面架了坡道
      sp.addObstacle('ramp', up, zr);
      sp.addRampCoins(up, zr);
      for (const lane of free) {
        addRoofCar(sp, lane, zt, { speed });
        addRoofCar(sp, lane, zt - TRAIN_D, { speed });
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
      emissiveIntensity: 1.8,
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

  // ---- 迎面列车 ----

  /** 车道是否有一辆仍在驶来的迎面列车（后续图块要避开这条道） */
  isLaneHot(lane) {
    for (const o of this.obstacles) {
      if (o.vz && o.lane === lane && o.z - o.hd < 4) return true;
    }
    return false;
  }

  /** 可铺静态障碍的车道（避开迎面车占用的道） */
  freeLanes() {
    const lanes = [0, 1, 2].filter((l) => !this.isLaneHot(l));
    return lanes.length ? lanes : [0, 1, 2];
  }

  /**
   * 迎面车为了在「静态布局的 zEnc 处」撞上玩家，初始中心应放在哪：
   * 迎面车相对速度是 speed + extra，让它在静态障碍 zEnc 到达玩家的同一时刻到达。
   */
  oncomingZ0(zEnc, speed, extra) {
    return (zEnc * (speed + extra)) / speed - TRAIN_D / 2;
  }

  /**
   * 能否在 lane 放一列迎面车：同一时间只允许一列；
   * 该车道从起点到回收点之间不能有会被它追上的静态障碍（按相对速度 extra 估算）。
   */
  canAddOncoming(lane, zEnc, speed, extra = 12) {
    if (this.obstacles.some((o) => o.vz)) return false;
    const z0 = this.oncomingZ0(zEnc, speed, extra);
    const zFront = z0 + TRAIN_D / 2;
    // 静态障碍 z 小于 zCatch 时，会在自己回收（z=18）前被迎面车追上
    const zCatch = (speed * zFront + 18 * extra) / (speed + extra) + 25;
    for (const o of this.obstacles) {
      if (o.lane !== lane) continue;
      if (o.z - o.hd < zCatch && o.z + o.hd > z0 - TRAIN_D) return false;
    }
    return true;
  }

  addOncoming(lane, zEnc, speed, extra = 12) {
    const z0 = this.oncomingZ0(zEnc, speed, extra);
    return this.addObstacle('oncoming', lane, z0, { vz: extra });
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

  /** 已存在物体中最深的 z（最远端），用于判断什么时候投放下一组；迎面列车不参与（它们是临时插入的） */
  deepestZ() {
    let d = Infinity;
    for (const o of this.obstacles) {
      if (o.vz) continue;
      const z = o.z - o.hd;
      if (z < d) d = z;
    }
    for (const c of this.coins) {
      if (!c.airTrail && c.z < d) d = c.z;
    }
    return d;
  }

  spawnChunk(speed) {
    this.buildMinZ = C.SPAWN_Z;
    this.pickChunk().build(this, C.SPAWN_Z, speed);
  }

  addObstacle(type, lane, z, opts = {}) {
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
      prevZ: z, // 上一帧的 z，供扫掠碰撞使用
      hw: def.w / 2,
      hd: def.d / 2,
      y0: def.y0,
      h: def.h,
      roof: def.roof,
      vz: opts.vz || 0,
      mesh,
    };
    this.obstacles.push(o);

    // 迎面列车是临时插入的动态物体，不参与图块最远端计算
    if (!o.vz) {
      const back = z - def.d / 2;
      if (back < this.buildMinZ) this.buildMinZ = back;
    }
    return o;
  }

  clearAhead(speed, onClear) {
    // 至少清空 45 米，高速时留出约两秒。整组相连的坡道、车厢和栏架一起回收。
    const reach = Math.max(45, speed * 2);
    const edge = C.LANES.map(() => C.PLAYER_Z - reach);
    const platforms = this.obstacles.filter(o => o.type === 'train' || o.type === 'ramp');
    platforms.sort((a, b) => (b.z + b.hd) - (a.z + a.hd));
    for (const o of platforms) {
      if (o.z + o.hd >= edge[o.lane] - 0.01) {
        edge[o.lane] = Math.min(edge[o.lane], o.z - o.hd);
      }
    }

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      const limit = Math.min(edge[o.lane], C.PLAYER_Z - 2 * (speed + o.vz));
      // 使用上一帧的位置，覆盖低帧率下刚扫过玩家的薄障碍。
      if (o.prevZ - o.hd > C.PLAYER_Z + C.PLAYER_HD || o.z + o.hd < limit) continue;
      onClear(o);
      this.disposeObstacle(o);
      this.obstacles.splice(i, 1);
    }

    // 车顶和跳跃路线消失后，金币落到可拾取高度。
    for (const c of this.coins) {
      if (c.z < edge[C.LANES.indexOf(c.x)] || c.z > C.PLAYER_Z || c.airTrail) continue;
      c.baseY = Math.min(c.baseY, C.GROUND_COIN_Y);
      c.mesh.position.y = c.baseY;
    }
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

  addCoin(lane, z, y, airTrail = false) {
    let mesh = this.coinPool.pop();
    if (!mesh) {
      mesh = new THREE.Mesh(this.coinGeo, this.coinMat);
      this.scene.add(mesh);
    }
    mesh.visible = true;
    mesh.position.set(C.LANES[lane], y, z);
    mesh.rotation.set(0, Math.random() * Math.PI, 0);

    this.coins.push({ airTrail, x: C.LANES[lane], z, prevZ: z, baseY: y, phase: Math.random() * 6.28, mesh });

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
  supportAt(x, z, feetY = Infinity, airborne = false, prevX = x) {
    let best = 0;
    for (const o of this.obstacles) {
      if (o.roof === undefined) continue;
      // 支撑范围与碰撞范围对齐，避免踩在边缘时「没有支撑但判定撞上」
      if (Math.abs(x - o.x) > o.hw + C.PLAYER_HW + 0.02) continue;
      if (Math.abs(z - o.z) > o.hd + C.PLAYER_HD + 0.02) continue;
      const top = o.type === 'ramp' ? rampHeight(z - o.z) : o.roof;
      if (o.type === 'ramp') {
        // 同轨前进时比较帧初的脚底和坡面。横切进来时只允许从当前坡面上方落下。
        const sameLane = Math.abs(prevX - o.x) <= o.hw + C.PLAYER_HW;
        const entry = sameLane ? rampHeight(z - o.prevZ) : top;
        if (feetY + C.RAMP_STEP_UP < entry) continue;
      } else if (airborne && top > feetY + 0.15) {
        continue;
      }
      if (top > best) best = top;
    }
    return best;
  }

  /**
   * 本帧内障碍/金币与玩家在 z 轴重合那一刻的脚底高度。
   * 低帧率下一帧可能跨过整个障碍，用帧初/帧末高度按经过 z=0 的时刻线性插值，
   * 避免用错端点高度导致「跳过栏杆却被判撞」或「贴地穿过却被判过」。
   */
  contactY(p, zPrev, zCur) {
    if (p.prevY === undefined || zCur === zPrev) return p.y;
    if (zCur > zPrev) {
      if (zCur <= C.PLAYER_Z) return p.y; // 还在玩家前方，取帧末
      if (zPrev >= C.PLAYER_Z) return p.prevY; // 帧初就已越过，取帧初
    } else {
      if (zPrev <= C.PLAYER_Z) return p.y;
      if (zCur >= C.PLAYER_Z) return p.prevY;
    }
    const t = (C.PLAYER_Z - zPrev) / (zCur - zPrev);
    return p.prevY + (p.y - p.prevY) * Math.max(0, Math.min(1, t));
  }

  overlaps(p, o) {
    if (Math.abs(p.x - o.x) >= p.hw + o.hw) return false;

    // z 轴扫掠：用上一帧到本帧障碍扫过的区间去撞玩家窗口，薄障碍在低帧率下也不会被整帧跨过
    const lim = p.hd + o.hd;
    const zPrev = o.prevZ === undefined ? o.z : o.prevZ;
    const zLo = Math.min(zPrev, o.z);
    const zHi = Math.max(zPrev, o.z);
    if (zHi <= C.PLAYER_Z - lim || zLo >= C.PLAYER_Z + lim) return false;

    if (o.type === 'ramp') {
      return rampHeight(C.PLAYER_Z - o.z) > p.y + C.RAMP_STEP_UP;
    }

    const y = this.contactY(p, zPrev, o.z);

    const top = o.y0 + o.h;
    // 已经站到顶面上（车顶/箱顶）不算撞
    if (o.roof !== undefined && y >= top - 0.15) return false;

    return y < top && y + p.h > o.y0;
  }

  attractCoins(player, speed, fieldTime) {
    const p = player.hitbox();
    const reach = speed * 0.32;
    for (const c of this.coins) {
      if (c.z < C.PLAYER_Z - Math.min(reach, speed * fieldTime) || c.prevZ > C.PLAYER_Z) continue;
      const t = Math.min(1, 1 + (c.z - C.PLAYER_Z) / reach);
      const pull = t * t;
      c.mesh.position.x = c.x + (p.x - c.x) * pull;
      c.mesh.position.y += (p.y + p.h / 2 - c.mesh.position.y) * pull;
      c.attracted = true;
    }
  }

  touchesCoin(p, c) {
    if (c.attracted) return c.z >= C.PLAYER_Z;
    if (Math.abs(p.x - c.x) > 0.92) return false;
    // 金币同样做 z 轴扫掠，高帧间隔下不会漏吃
    const zPrev = c.prevZ === undefined ? c.z : c.prevZ;
    const zLo = Math.min(zPrev, c.z);
    const zHi = Math.max(zPrev, c.z);
    if (zHi <= C.PLAYER_Z - 0.95 || zLo >= C.PLAYER_Z + 0.95) return false;
    const y = this.contactY(p, zPrev, c.z);
    const center = y + p.h * 0.5;
    return Math.abs(center - c.mesh.position.y) < 1.2;
  }

  /** 后半程强度：距离超过 OVERDRIVE_START 后在 OVERDRIVE_RAMP 米内从 0 线性升到 1 */
  overdrive() {
    const t = (this.traveled - C.OVERDRIVE_START) / C.OVERDRIVE_RAMP;
    return Math.max(0, Math.min(1, t));
  }

  /**
   * 推进世界：移动、回收、按需投放。
   * allowSpawn=false 时只移动不投放（结算后世界减速时用）。
   */
  moveWorld(dt, speed, allowSpawn = true) {
    const dz = speed * dt;
    this.traveled += dz;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      // 普通障碍随世界以 speed 后移；迎面列车额外叠加自身速度（朝玩家冲来）
      o.prevZ = o.z;
      o.z += dz + o.vz * dt;
      o.mesh.position.z = o.z;
      if (o.z - o.hd > C.DESPAWN_Z) {
        this.disposeObstacle(o);
        this.obstacles.splice(i, 1);
      }
    }

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.prevZ = c.z;
      c.z += dz;
      c.phase += dt * 4;
      c.attracted = false;
      c.mesh.position.x = c.x;
      c.mesh.position.z = c.z;
      c.mesh.position.y = c.baseY + Math.sin(c.phase) * 0.09;
      c.mesh.rotation.y += dt * 3.4;
      if (c.z > C.DESPAWN_Z) {
        this.disposeCoin(c);
        this.coins.splice(i, 1);
      }
    }

    if (!allowSpawn) return;

    // 最后一组过去足够距离后再投放下一组；后半程间隔略微收紧
    const gap = 14 + speed * 0.45 - C.OVERDRIVE_GAP_TIGHTEN * this.overdrive();
    if (this.deepestZ() > C.SPAWN_Z + gap) {
      this.spawnChunk(speed);
    }
  }

  /** 负责判定：碰撞与吃金币，需在玩家更新之后调用 */
  resolve(player, cb) {
    const p = player.hitbox();
    const hit = this.obstacles.find(o => !o.passed && this.overlaps(p, o));

    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      if (!hit && this.touchesCoin(p, c)) {
        const pos = { x: c.mesh.position.x, y: c.mesh.position.y, z: c.z };
        this.disposeCoin(c);
        this.coins.splice(i, 1);
        if (cb && cb.onCoin) cb.onCoin(pos);
      }
    }

    if (hit && cb && cb.onHit) cb.onHit(hit);
  }
}
