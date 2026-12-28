const $ = (id) => document.getElementById(id);

export class HUD {
  constructor() {
    this.hud = $('hud');
    this.score = $('score');
    this.coins = $('coins');
    this.speed = $('speed');
    this.dist = $('dist');
    this.combo = $('combo');
    this.zone = $('zone');
    this.chase = $('chase');
    this.overTitle = $('over-title');
    this.field = $('field');
    this.fieldText = $('field-text');
    this.fieldFill = $('field-fill');
    this.floaters = $('floaters');

    this.ready = $('overlay-ready');
    this.over = $('overlay-over');
    this.pause = $('overlay-pause');
    this.finalScore = $('final-score');
    this.finalCoins = $('final-coins');
    this.finalDist = $('final-dist');
    this.best = $('best-score');
    this.newRecord = $('new-record');

    this.btnMute = $('btn-mute');
    this.btnPause = $('btn-pause');

    this.cache = { score: -1, coins: -1, speed: -1, dist: -1, combo: -1 };
  }

  update({ score, coins, speed, dist }) {
    const c = this.cache;
    const s = Math.floor(score);
    if (s !== c.score) {
      this.score.textContent = s;
      c.score = s;
    }
    if (coins !== c.coins) {
      this.coins.textContent = coins;
      c.coins = coins;
    }
    const kmh = Math.round(speed * 3.6);
    if (kmh !== c.speed) {
      this.speed.textContent = kmh;
      c.speed = kmh;
    }
    const m = Math.floor(dist);
    if (m !== c.dist) {
      this.dist.textContent = m;
      c.dist = m;
    }
  }

  /** 连击徽章：≥3 连击时显示「连击 ×N」，否则隐藏 */
  setCombo(n) {
    if (n === this.cache.combo) return;
    this.cache.combo = n;
    if (n >= 3) {
      this.combo.textContent = `连击 ×${n}`;
      this.combo.classList.add('is-on');
    } else {
      this.combo.classList.remove('is-on');
    }
  }

  /** 在屏幕坐标 (x, y) 处飘出一条加分文字 */
  floatScore(x, y, text) {
    if (!this.floaters) return;
    while (this.floaters.children.length > 30) this.floaters.firstChild.remove();
    const el = document.createElement('span');
    el.className = 'floater';
    el.textContent = text;
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    this.floaters.appendChild(el);
    setTimeout(() => el.remove(), 800);
  }

  setChase(time) {
    const seconds = Math.ceil(time);
    if (this.cache.chase === seconds) return;
    this.cache.chase = seconds;
    this.chase.hidden = !seconds;
    this.chase.textContent = '无人机追捕 · ' + seconds + 's';
  }

  setZone(name) {
    if (this.zone.textContent !== name) this.zone.textContent = name;
  }

  setItem(items) {
    const type = items.active;
    this.field.hidden = !type && !items.grace;
    if (this.field.hidden) return;
    const time = type ? items.time : items.grace;
    const label = (type?.name ?? '保护中') + ' · ' + Math.ceil(time) + 's';
    if (this.cache.field !== label) {
      this.cache.field = label;
      this.fieldText.textContent = label;
      this.field.style.color = type ? '#' + type.color.toString(16).padStart(6, '0') : '#fff';
    }
    this.fieldFill.style.transform = 'scaleX(' + time / (type?.duration ?? 1.5) + ')';
  }

  setMuted(muted) {
    if (!this.btnMute) return;
    this.btnMute.classList.toggle('is-muted', muted);
    const label = muted ? '取消静音 (M)' : '静音 (M)';
    this.btnMute.setAttribute('aria-label', label);
    this.btnMute.setAttribute('title', label);
    this.btnMute.setAttribute('aria-pressed', String(muted));
  }

  showHUD() {
    this.hud.classList.remove('is-hidden');
  }

  hideHUD() {
    this.hud.classList.add('is-hidden');
  }

  hideReady() {
    this.ready.classList.add('is-hidden');
  }

  showReady() {
    this.ready.classList.remove('is-hidden');
  }

  showPause() {
    this.pause.classList.remove('is-hidden');
  }

  hidePause() {
    this.pause.classList.add('is-hidden');
  }

  showOver({ score, coins, dist, best, isNewRecord = false }) {
    this.finalScore.textContent = score;
    this.finalCoins.textContent = coins;
    this.finalDist.textContent = dist;
    this.best.textContent = best;
    this.newRecord.classList.toggle('is-hidden', !isNewRecord);
    this.over.classList.remove('is-hidden');
  }

  hideOver() {
    this.over.classList.add('is-hidden');
  }
}
