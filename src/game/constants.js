// 全局玩法参数
export const LANES = [-2.25, 0, 2.25]; // 三条轨道的 x 坐标
export const PLAYER_Z = 0; // 玩家永远固定在 z=0，靠障碍物向 +Z 移动来制造前进感
export const SPAWN_Z = -178; // 障碍物生成位置
export const DESPAWN_Z = 18; // 越过相机后回收

export const SPEED_START = 17;
export const SPEED_MAX = 47; // 常规速度上限（约 88 秒达到）
export const SPEED_ACCEL = 0.34; // 每秒加速度
export const SPEED_MAX_LATE = 54; // 「后半程」速度上限
// ---- 后半程：距离超过 OVERDRIVE_START 后，heat 在 OVERDRIVE_RAMP 米内从 0 升到 1，
//      速度上限抬升到 SPEED_MAX_LATE，投放间隔收紧 OVERDRIVE_GAP_TIGHTEN 米 ----
export const OVERDRIVE_START = 2600;
export const OVERDRIVE_RAMP = 800;
export const OVERDRIVE_GAP_TIGHTEN = 4;

export const GRAVITY = 34;
export const JUMP_VELOCITY = 12.4; // 跳跃高度约 2.26，滞空约 0.73s
export const FAST_FALL = -22;
export const SLIDE_DURATION = 0.62;

export const STAND_H = 1.85;
export const SLIDE_H = 0.8;
export const PLAYER_HW = 0.42; // 半宽
export const PLAYER_HD = 0.45; // 半深

export const GROUND_Y = 0;

// ---- 车顶与坡道 ----
export const TRAIN_ROOF_Y = 2.6; // 列车车顶高度，也是坡道顶端高度
export const RAMP_WEDGE = 7; // 坡道斜面段长度
export const RAMP_FLAT = 3; // 坡道顶部平台段长度
export const RAMP_LEN = RAMP_WEDGE + RAMP_FLAT; // 坡道总长
// 坡道顶端平台后缘（zr-5）与车头刚好相接：列车半长 11，所以中心距 = 5 + 11
export const RAMP_TO_TRAIN = 16;
// 坡道侧向进入的容差：脚底与坡面高差超过这个值就按撞侧面处理
export const RAMP_STEP_UP = 0.35;

// ---- 金币摆放 ----
export const COIN_Y = 0.9; // 金币相对角色身体中心的抬升（跳跃弧线用）
export const SLIDE_COIN_Y = 0.5; // 滑铲门下的金币高度
export const GROUND_COIN_Y = 0.95; // 平铺金币高度
