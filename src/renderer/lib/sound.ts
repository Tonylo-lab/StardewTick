/**
 * 8-bit 音效：全部用 WebAudio 方波实时合成，不包含任何音频文件。
 */
let ctx: AudioContext | null = null;
let enabled = true;

export function setSoundEnabled(on: boolean) {
  enabled = on;
}

function ac() {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, vol = 0.05, type: OscillatorType = 'square') {
  const c = ac();
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + start);
  gain.gain.setValueAtTime(vol, c.currentTime + start);
  gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime + start);
  osc.stop(c.currentTime + start + dur + 0.02);
}

export const sfx = {
  /** 点击按钮：短促的“哒” */
  click() {
    if (!enabled) return;
    tone(660, 0, 0.05, 0.03);
  },
  /** 切换/选中 */
  select() {
    if (!enabled) return;
    tone(520, 0, 0.05, 0.03);
    tone(780, 0.05, 0.06, 0.03);
  },
  /** 添加自选：上行三连音 */
  coin() {
    if (!enabled) return;
    tone(988, 0, 0.07, 0.04);
    tone(1319, 0.07, 0.16, 0.04);
  },
  /** 删除 */
  trash() {
    if (!enabled) return;
    tone(330, 0, 0.08, 0.04);
    tone(220, 0.08, 0.12, 0.04);
  },
  /** 操作被拒绝：低沉的“嘟” */
  error() {
    if (!enabled) return;
    tone(196, 0, 0.12, 0.04);
    tone(147, 0.1, 0.16, 0.04);
  },
  /** 模拟成交：收银机 */
  fill() {
    if (!enabled) return;
    [784, 1047, 1319, 1047, 1568].forEach((f, i) => tone(f, i * 0.06, 0.1, 0.035));
  },
  /** 价格提醒：铃声 */
  bell() {
    if (!enabled) return;
    [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, i * 0.09, 0.25, 0.04, 'triangle'));
  },
};
