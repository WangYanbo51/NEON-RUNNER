/**
 * 键盘 + 触屏滑动输入
 * handlers: { left, right, jump, slide, action }
 */
export function createInput(handlers) {
  const KEYS_LEFT = ['ArrowLeft', 'a', 'A'];
  const KEYS_RIGHT = ['ArrowRight', 'd', 'D'];
  const KEYS_UP = ['ArrowUp', 'w', 'W'];
  const KEYS_DOWN = ['ArrowDown', 's', 'S'];
  const KEYS_ACTION = [' ', 'Spacebar', 'Enter'];

  window.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat) return;
      const k = e.key;
      const all = [...KEYS_LEFT, ...KEYS_RIGHT, ...KEYS_UP, ...KEYS_DOWN, ...KEYS_ACTION];
      if (all.includes(k)) e.preventDefault();

      if (KEYS_LEFT.includes(k)) handlers.left();
      else if (KEYS_RIGHT.includes(k)) handlers.right();
      else if (KEYS_UP.includes(k)) handlers.jump();
      else if (KEYS_DOWN.includes(k)) handlers.slide();
      else if (KEYS_ACTION.includes(k)) handlers.action();
    },
    { passive: false }
  );

  // 每根手指单独记录起点：支持双指同时滑（比如一边跳一边换道），互不覆盖
  const touches = new Map();
  const SWIPE_MIN = 18; // 手指移动超过这个距离（CSS 像素）就立刻触发，不等抬手

  const isButton = (target) =>
    !!(target && target.closest && target.closest('button'));

  function fire(dir, st) {
    st.fired = true;
    if (dir === 'left') handlers.left();
    else if (dir === 'right') handlers.right();
    else if (dir === 'up') handlers.jump();
    else handlers.slide();
  }

  window.addEventListener(
    'touchstart',
    (e) => {
      if (isButton(e.target)) return;
      for (const t of e.changedTouches) {
        touches.set(t.identifier, { sx: t.clientX, sy: t.clientY, fired: false });
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      let tracked = false;
      for (const t of e.changedTouches) {
        const st = touches.get(t.identifier);
        if (!st) continue;
        tracked = true;
        if (st.fired) continue;

        const dx = t.clientX - st.sx;
        const dy = t.clientY - st.sy;
        const ax = Math.abs(dx);
        const ay = Math.abs(dy);
        if (Math.max(ax, ay) < SWIPE_MIN) continue;

        // 手指一动过阈值就立即响应，不等抬手；斜向滑动按位移更大的轴判定
        if (ax > ay) fire(dx > 0 ? 'right' : 'left', st);
        else fire(dy > 0 ? 'down' : 'up', st);
      }
      // 阻止页面滚动、下拉刷新或浏览器手势打断滑动
      if (tracked && e.cancelable) e.preventDefault();
    },
    { passive: false }
  );

  window.addEventListener(
    'touchend',
    (e) => {
      for (const t of e.changedTouches) {
        const st = touches.get(t.identifier);
        if (!st) continue;
        touches.delete(t.identifier);
        if (st.fired) continue;
        if (isButton(e.target)) continue;

        // 全程没滑够阈值 = 轻点（跳跃 / 开始 / 继续）
        const dx = t.clientX - st.sx;
        const dy = t.clientY - st.sy;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) handlers.action();
      }
    },
    { passive: true }
  );

  window.addEventListener(
    'touchcancel',
    (e) => {
      for (const t of e.changedTouches) touches.delete(t.identifier);
    },
    { passive: true }
  );
}
