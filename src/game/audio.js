// 纯 WebAudio 合成音效 + 程序化背景音乐，不依赖任何音频素材文件
const MUSIC_BPM = 112;
const MUSIC_STEP = 60 / MUSIC_BPM / 4; // 十六分音符时长

// 四小节循环：Am - F - C - G
const BARS = [
  { root: 55.0, chord: [220.0, 261.63, 329.63, 440.0] }, // Am
  { root: 43.65, chord: [174.61, 220.0, 261.63, 349.23] }, // F
  { root: 65.41, chord: [261.63, 329.63, 392.0, 523.25] }, // C
  { root: 49.0, chord: [196.0, 246.94, 293.66, 392.0] }, // G
];
// 每小节 16 步的琶音走向，-1 为休止
const ARP = [0, -1, 1, 2, 3, -1, 2, 1, 0, -1, 1, 2, 3, 2, 1, -1];
// 贝斯落点（十六分步）
const BASS_STEPS = [0, 3, 6, 8, 11, 14];

// 连续吃币的音高阶梯（半音）：五声音阶向上爬一个八度后封顶
const COMBO_SCALE = [0, 2, 4, 7, 9, 12, 12, 12, 12, 12, 12, 12];

export class Sfx {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.master = null;
    this.sfxBus = null;
    this.musicBus = null;
    this.musicOn = false;
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
  }

  /** 必须在用户手势里调用一次，浏览器才允许出声 */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();

      this.master = this.ctx.createGain();
      this.master.gain.value = this.enabled ? 1 : 0;
      this.master.connect(this.ctx.destination);

      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = 1;
      this.sfxBus.connect(this.master);

      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = 0.9;
      this.musicBus.connect(this.master);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  /** 设置静音（主增益淡入淡出，不打断已排程的音符） */
  setEnabled(on) {
    this.enabled = !!on;
    if (this.master && this.ctx) {
      const t = this.ctx.currentTime;
      this.master.gain.cancelScheduledValues(t);
      this.master.gain.setTargetAtTime(this.enabled ? 1 : 0, t, 0.02);
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  /** 暂停：挂起整个音频上下文（音乐、音效一起冻结） */
  pause() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone({ freq = 440, to = null, dur = 0.12, type = 'square', vol = 0.06, delay = 0 }) {
    if (!this.enabled || !this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(1, freq), t0);
    if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain).connect(this.sfxBus || this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.03);
  }

  // ---------------- 音效 ----------------

  /** combo 从 1 开始：连续吃币时音高逐级上升 */
  coin(combo = 1) {
    const semi = COMBO_SCALE[Math.min(Math.max(combo - 1, 0), COMBO_SCALE.length - 1)];
    const mul = Math.pow(2, semi / 12);
    this.tone({ freq: 1180 * mul, dur: 0.055, type: 'square', vol: 0.035 });
    this.tone({ freq: 1760 * mul, dur: 0.09, type: 'square', vol: 0.03, delay: 0.045 });
  }

  jump() {
    this.tone({ freq: 300, to: 720, dur: 0.2, type: 'triangle', vol: 0.05 });
  }

  slide() {
    this.tone({ freq: 520, to: 120, dur: 0.24, type: 'sawtooth', vol: 0.035 });
  }

  lane() {
    this.tone({ freq: 760, to: 1060, dur: 0.07, type: 'triangle', vol: 0.028 });
  }

  alert() {
    this.tone({ freq: 440, to: 880, dur: 0.18, type: 'triangle', vol: 0.08 });
    this.tone({ freq: 440, to: 880, dur: 0.18, type: 'triangle', vol: 0.08, delay: 0.22 });
  }

  crash() {
    this.tone({ freq: 200, to: 42, dur: 0.55, type: 'sawtooth', vol: 0.09 });
    this.tone({ freq: 90, to: 38, dur: 0.7, type: 'square', vol: 0.05, delay: 0.04 });
  }

  start() {
    this.tone({ freq: 420, dur: 0.09, type: 'square', vol: 0.045 });
    this.tone({ freq: 630, dur: 0.09, type: 'square', vol: 0.045, delay: 0.09 });
    this.tone({ freq: 940, dur: 0.16, type: 'square', vol: 0.045, delay: 0.18 });
  }

  // ---------------- 程序化 BGM ----------------

  startMusic() {
    if (!this.ctx || this.musicOn) return;
    this.musicOn = true;
    this.musicStep = 0;
    const t = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(t);
    this.musicBus.gain.setTargetAtTime(0.9, t, 0.12);
    this.nextNoteTime = t + 0.1;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 40);
  }

  stopMusic(fade = 0.35) {
    this.musicOn = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.musicBus && this.ctx) {
      const t = this.ctx.currentTime;
      this.musicBus.gain.cancelScheduledValues(t);
      this.musicBus.gain.setTargetAtTime(0.0001, t, Math.max(0.02, fade / 3));
    }
  }

  scheduleMusic() {
    if (!this.ctx || !this.musicOn || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (this.nextNoteTime < now) this.nextNoteTime = now + 0.05;
    while (this.nextNoteTime < now + 0.15) {
      this.playStep(this.musicStep, this.nextNoteTime);
      this.nextNoteTime += MUSIC_STEP;
      this.musicStep = (this.musicStep + 1) % 64;
    }
  }

  playStep(step, t) {
    const bar = BARS[(step >> 4) & 3];
    const s = step & 15;

    // 贝斯
    if (BASS_STEPS.includes(s)) {
      const octave = s === 6 || s === 14 ? 2 : 1;
      this.musicTone({ freq: bar.root * octave, t, dur: 0.24, type: 'sawtooth', vol: 0.055, cutoff: 520 });
    }

    // 琶音
    const ai = ARP[s];
    if (ai >= 0) {
      this.musicTone({ freq: bar.chord[ai], t, dur: 0.15, type: 'square', vol: 0.02, cutoff: 2400 });
    }

    // 垫音：每小节开头铺一层长音
    if (s === 0) {
      const barDur = MUSIC_STEP * 16;
      this.pad(bar.chord[0], t, barDur);
      this.pad(bar.chord[1], t, barDur);
    }

    // 轻打击：每拍后半拍一下短促高频
    if (s % 4 === 2) {
      this.musicTone({ freq: 5200, t, dur: 0.035, type: 'square', vol: 0.007, cutoff: 8000 });
    }
  }

  pad(freq, t, dur) {
    for (const det of [-7, 6]) {
      this.musicTone({
        freq,
        t,
        dur: dur + 0.5,
        type: 'sawtooth',
        vol: 0.018,
        cutoff: 760,
        detune: det,
        attack: 0.35,
      });
    }
  }

  musicTone({ freq, t, dur, type = 'square', vol = 0.03, cutoff = 0, detune = 0, attack = 0.012 }) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (detune) osc.detune.setValueAtTime(detune, t);

    let node = osc;
    if (cutoff) {
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(cutoff, t);
      lp.Q.value = 0.8;
      node.connect(lp);
      node = lp;
    }

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    node.connect(gain).connect(this.musicBus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }
}
