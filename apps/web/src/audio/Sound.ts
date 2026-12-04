/** Pentatonic scale (C major pentatonic, two octaves) for selection chimes. */
const SCALE = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

/**
 * Synthesized sound, no audio files: an ambient drone, chimes when a part is selected,
 * and a soft whoosh when the model changes. Everything is created lazily on the first
 * user interaction, as browsers require.
 */
export class Sound {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private droneStarted = false;
  enabled = false;

  /** Turns sound on or off. Returns the new state. */
  async toggle(): Promise<boolean> {
    return this.setEnabled(!this.enabled);
  }

  async setEnabled(on: boolean): Promise<boolean> {
    this.enabled = on;
    if (on) {
      const ctx = this.ensure();
      await ctx.resume();
      if (!this.droneStarted) this.startDrone();
      this.master?.gain.setTargetAtTime(0.8, ctx.currentTime, 0.4);
    } else if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2);
    }
    return this.enabled;
  }

  chime(index: number): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const freq = SCALE[((index % SCALE.length) + SCALE.length) % SCALE.length] ?? 660;
    for (const [mult, level] of [
      [1, 0.12],
      [2, 0.035],
      [3, 0.012],
    ] as const) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq * mult;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(level, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      osc.connect(gain).connect(this.master);
      osc.start(t);
      osc.stop(t + 1.7);
    }
  }

  whoosh(): void {
    if (!this.enabled || !this.ctx || !this.master) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.9, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.2;
    filter.frequency.setValueAtTime(250, t);
    filter.frequency.exponentialRampToValueAtTime(2200, t + 0.6);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(0.09, t + 0.15);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  private ensure(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0;
      this.master.connect(this.ctx.destination);
    }
    return this.ctx;
  }

  /** A slow, warm pad: detuned sines through a lowpass filter whose cutoff drifts. */
  private startDrone(): void {
    const ctx = this.ctx;
    const master = this.master;
    if (!ctx || !master) return;
    this.droneStarted = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    filter.Q.value = 0.7;
    const pad = ctx.createGain();
    pad.gain.value = 0.05;
    filter.connect(pad).connect(master);

    for (const [freq, detune, type] of [
      [110, 0, 'sine'],
      [164.81, 4, 'sine'],
      [220, -5, 'triangle'],
      [329.63, 3, 'sine'],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      osc.connect(filter);
      osc.start();
    }

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.05;
    lfoGain.gain.value = 300;
    lfo.connect(lfoGain).connect(filter.frequency);
    lfo.start();
  }
}
