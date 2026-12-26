// Museum-grade Web Audio API soundscape & subtle tactile SFX engine for "Angga & Isra".
// - Zero external loading bloat (procedural felt-piano, harp, ambient strings, granular sand brush,
//   crystalline chimes, cinematic scroll swells, and modal whispers).
// - Optionally swaps BGM to a custom audio file defined in WEDDING.audio.bgm.
// - Strictly respects browser autoplay (starts only on user click / Sound toggle).
// - Smoothly fades/ducks on mute, modal open, and tab visibilitychange.

import { WEDDING } from "@/data/wedding";

class MuseumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  // Continuous velocity-modulated granular sand-brush synth
  private sandSrc: AudioBufferSourceNode | null = null;
  private sandFilter: BiquadFilterNode | null = null;
  private sandGain: GainNode | null = null;
  private sandShimmerFilter: BiquadFilterNode | null = null;
  private sandShimmerGain: GainNode | null = null;

  // Optional HTMLAudioElement BGM override (dynamically configurable from Dashboard)
  private bgmUrl: string = WEDDING.audio.bgm;
  private customAudio: HTMLAudioElement | null = null;
  private customSource: MediaElementAudioSourceNode | null = null;

  private timer: number | null = null;
  private step = 0;
  private started = false;
  private muted = true;
  private ducked = false;
  private tabHidden = false;
  private lastHoverAt = 0;
  private lastCrystalHoverAt = 0;
  private visBound = false;

  // Romantic D Major progression with warm Acehnese/Javanese modal warmth
  private chords: number[][] = [
    [146.83, 220.0, 277.18, 329.63, 369.99, 440.0], // Dmaj9
    [123.47, 185.0, 220.0, 293.66, 369.99, 440.0], // Bm9
    [98.0, 146.83, 185.0, 246.94, 293.66, 369.99], // Gmaj7
    [110.0, 164.81, 220.0, 277.18, 329.63, 369.99], // A6
  ];

  private ensure(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      const ctx = new AC();
      this.ctx = ctx;

      // Master bus
      const master = ctx.createGain();
      master.gain.value = 0.0001;
      master.connect(ctx.destination);
      this.masterGain = master;

      // BGM warm hall bus + stereo delay ambience
      const bgmBus = ctx.createGain();
      bgmBus.gain.value = WEDDING.audio.volumes.bgm;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 1900;
      lp.Q.value = 0.65;

      const d1 = ctx.createDelay(1.0);
      d1.delayTime.value = 0.36;
      const d2 = ctx.createDelay(1.0);
      d2.delayTime.value = 0.53;
      const fb1 = ctx.createGain();
      fb1.gain.value = 0.30;
      const fb2 = ctx.createGain();
      fb2.gain.value = 0.24;
      const wet = ctx.createGain();
      wet.gain.value = 0.34;

      bgmBus.connect(lp);
      lp.connect(master);
      lp.connect(d1);
      d1.connect(fb1);
      fb1.connect(d2);
      d2.connect(fb2);
      fb2.connect(d1);
      d1.connect(wet);
      d2.connect(wet);
      wet.connect(master);
      this.bgmGain = bgmBus;

      // SFX bus (slightly brighter, delicate, subtle)
      const sfxBus = ctx.createGain();
      sfxBus.gain.value = WEDDING.audio.volumes.sfx;
      sfxBus.connect(master);
      this.sfxGain = sfxBus;

      // Pre-generate 3-second velvety pink-ish noise buffer for sand brushing & airy whispers
      const len = ctx.sampleRate * 3;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.12) * 0.95;
      }
      this.noiseBuffer = buf;

      // Continuous granular sand-brushing loop (silent until updateSandBrush is driven!)
      const sandSrc = ctx.createBufferSource();
      sandSrc.buffer = buf;
      sandSrc.loop = true;

      const sFilter = ctx.createBiquadFilter();
      sFilter.type = "bandpass";
      sFilter.frequency.value = 1100;
      sFilter.Q.value = 0.9;

      const sGain = ctx.createGain();
      sGain.gain.value = 0.0001;

      // Subtle high airy sand-grain shimmer band
      const shFilter = ctx.createBiquadFilter();
      shFilter.type = "highpass";
      shFilter.frequency.value = 3400;

      const shGain = ctx.createGain();
      shGain.gain.value = 0.0001;

      sandSrc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(sfxBus);

      sandSrc.connect(shFilter);
      shFilter.connect(shGain);
      shGain.connect(sfxBus);

      sandSrc.start();
      this.sandSrc = sandSrc;
      this.sandFilter = sFilter;
      this.sandGain = sGain;
      this.sandShimmerFilter = shFilter;
      this.sandShimmerGain = shGain;

      // Bind visibilitychange once to duck/restore gracefully
      if (!this.visBound) {
        this.visBound = true;
        document.addEventListener("visibilitychange", () => {
          this.tabHidden = document.hidden;
          this.applyMasterTarget(0.65);
        });
      }
    }
    return this.ctx;
  }

  private applyMasterTarget(fadeSec = 0.8) {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const target = this.muted || this.tabHidden
      ? 0.0001
      : WEDDING.audio.volumes.master * (this.ducked ? 0.58 : 1.0);
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), now);
    this.masterGain.gain.linearRampToValueAtTime(target, now + fadeSec);
  }

  private startProceduralBgm() {
    if (this.timer !== null) return;
    this.tickBgm();
    this.timer = window.setInterval(() => this.tickBgm(), 6000);
  }

  private tickBgm() {
    if (!this.ctx || !this.bgmGain || this.muted || this.tabHidden) return;
    const chord = this.chords[this.step % this.chords.length];
    this.playPad(chord, 6.2);
    const pattern = [2, 3, 4, 5, 4, 3, 2, 4];
    pattern.forEach((idx, i) => {
      const f = chord[idx] * (i === 3 ? 2 : 1);
      this.playPianoNote(f, i * 0.74, i === 3 ? 0.052 : 0.038, 3.0);
    });
    if (this.step % 2 === 1) {
      this.playPianoNote(chord[5] * 2, 2.95, 0.026, 3.8);
    }
    this.step++;
  }

  private playPad(freqs: number[], dur: number) {
    if (!this.ctx || !this.bgmGain) return;
    const now = this.ctx.currentTime;
    for (const f of [freqs[0], freqs[1], freqs[2]]) {
      const osc = this.ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.value = f;
      const tri = this.ctx.createOscillator();
      tri.type = "triangle";
      tri.frequency.value = f * 2;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, now);
      g.gain.exponentialRampToValueAtTime(0.055, now + 1.5);
      g.gain.exponentialRampToValueAtTime(0.038, now + dur - 1.5);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.6);

      const g2 = this.ctx.createGain();
      g2.gain.value = 0.012;

      osc.connect(g);
      tri.connect(g2);
      g2.connect(g);
      g.connect(this.bgmGain);
      osc.start(now);
      tri.start(now);
      osc.stop(now + dur + 0.7);
      tri.stop(now + dur + 0.7);
    }
  }

  private playPianoNote(freq: number, delay: number, vol: number, dur: number) {
    if (!this.ctx || !this.bgmGain) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = freq;
    const overtone = this.ctx.createOscillator();
    overtone.type = "sine";
    overtone.frequency.value = freq * 2.002;

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t);
    env.gain.linearRampToValueAtTime(vol, t + 0.04);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    const oGain = this.ctx.createGain();
    oGain.gain.value = 0.22;

    osc.connect(env);
    overtone.connect(oGain);
    oGain.connect(env);
    env.connect(this.bgmGain);
    osc.start(t);
    overtone.start(t);
    osc.stop(t + dur + 0.12);
    overtone.stop(t + dur + 0.12);
  }

  /** Dynamically swap the background track URL (e.g. from PostgreSQL / Dashboard). */
  public setBgmUrl(url: string | null | undefined): void {
    const next = (url ?? "").trim() || WEDDING.audio.bgm;
    if (next === this.bgmUrl) return;
    this.bgmUrl = next;
    if (this.customAudio) {
      const wasPlaying = this.started && !this.muted;
      this.customAudio.src = next;
      this.customAudio.load();
      if (wasPlaying) this.customAudio.play().catch(() => {});
    }
  }

  private initCustomBgm() {
    if (!this.bgmUrl || !this.ctx || !this.masterGain || this.customAudio) return;
    const a = new Audio(this.bgmUrl);
    a.loop = true;
    a.preload = "auto";
    // Route custom vocal/instrumental track cleanly straight to master (bypass procedural 1900Hz LP + delay!)
    const src = this.ctx.createMediaElementSource(a);
    const cleanGain = this.ctx.createGain();
    cleanGain.gain.value = WEDDING.audio.volumes.bgm;
    src.connect(cleanGain);
    cleanGain.connect(this.masterGain);
    this.customAudio = a;
    this.customSource = src;
  }

  /** Activate audio gracefully after user gesture (e.g. clicking BUKA UNDANGAN). */
  public start(): void {
    const ctx = this.ensure();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    this.started = true;
    this.muted = false;

    if (this.bgmUrl) {
      this.initCustomBgm();
      this.customAudio?.play().catch(() => {});
    } else {
      this.startProceduralBgm();
    }
    this.applyMasterTarget(2.4);
  }

  /** Toggle mute/unmute with smooth fade. Returns true if sound is now active. */
  public toggle(): boolean {
    if (!this.started) {
      this.start();
      return true;
    }
    const ctx = this.ensure();
    if (!ctx) return false;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    this.muted = !this.muted;
    if (!this.muted) {
      if (this.customAudio) this.customAudio.play().catch(() => {});
      else this.startProceduralBgm();
    }
    this.applyMasterTarget(0.75);
    return !this.muted;
  }

  public setDucked(duck: boolean): void {
    this.ducked = duck;
    this.applyMasterTarget(0.6);
  }

  public isPlaying(): boolean {
    return this.started && !this.muted;
  }

  // =========================================================================
  // SUBTLE CINEMATIC INTERACTIVE SFX
  // =========================================================================

  /** Very soft, airy silk/brush tick on buttons, tabs, arrows & labels. */
  public playHover(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden || !this.noiseBuffer) return;
    const now = performance.now();
    if (now - this.lastHoverAt < 95) return;
    this.lastHoverAt = now;

    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.value = 2600 + Math.random() * 500;
    filt.Q.value = 3.2;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.8, 0.09);
  }

  /** Delicate muted glass/chime harmonic resonance when hovering a 3D crystal. */
  public playCrystalHover(who: "groom" | "bride"): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden) return;
    const now = performance.now();
    if (now - this.lastCrystalHoverAt < 450) return;
    this.lastCrystalHoverAt = now;

    const t = this.ctx.currentTime;
    const base = who === "groom" ? 587.33 : 659.25; // D5 / E5 warm glass harmonics
    [1, 1.5].forEach((mult, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * mult, t);
      osc.frequency.exponentialRampToValueAtTime(base * mult * 1.008, t + 0.9);

      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.048 : 0.022, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);

      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.3);
    });
  }

  /** Continuous velocity-modulated granular sand-brushing SFX. */
  public updateSandBrush(speed: number): void {
    if (!this.ctx || !this.sandGain || !this.sandFilter || !this.sandShimmerGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || this.tabHidden || speed < 0.02) {
      this.sandGain.gain.setTargetAtTime(0.0001, now, 0.14);
      this.sandShimmerGain.gain.setTargetAtTime(0.0001, now, 0.12);
      return;
    }
    const amt = Math.min(1, speed / 3.2);
    const vol = amt * WEDDING.audio.volumes.sand * 0.42;
    this.sandFilter.frequency.setTargetAtTime(750 + amt * 1850, now, 0.06);
    this.sandGain.gain.setTargetAtTime(Math.max(0.0001, vol), now, 0.07);
    this.sandShimmerGain.gain.setTargetAtTime(Math.max(0.0001, vol * 0.28), now, 0.08);
  }

  /** Deep warm cinematic whoosh / low-frequency swell for scroll & gateway transitions. */
  public playTransition(intensity = 1): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const k = Math.min(1.4, Math.max(0.4, intensity)) * WEDDING.audio.volumes.transition;

    // Warm air rush
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.Q.value = 1.1;
    filt.frequency.setValueAtTime(140, t);
    filt.frequency.exponentialRampToValueAtTime(520, t + 0.55);
    filt.frequency.exponentialRampToValueAtTime(180, t + 1.55);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.18 * k, t + 0.42);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 0.8, 1.7);

    // Subtle deep resonant swell
    const sub = this.ctx.createOscillator();
    sub.type = "sine";
    sub.frequency.setValueAtTime(73.42, t); // D2
    sub.frequency.exponentialRampToValueAtTime(55.0, t + 1.5);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.0001, t);
    sg.gain.linearRampToValueAtTime(0.065 * k, t + 0.45);
    sg.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    sub.connect(sg);
    sg.connect(this.sfxGain);
    sub.start(t);
    sub.stop(t + 1.65);
  }

  /** Soft cascading sand-grain sweep paired with a gentle warm fifth tone for carousel morphs. */
  public playCarouselMorph(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.Q.value = 1.8;
    filt.frequency.setValueAtTime(2200, t);
    filt.frequency.exponentialRampToValueAtTime(900, t + 1.15);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.085, t + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 1.25);

    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.2, 1.35);

    // Gentle resonant harmonic tone (D4 + A4)
    [293.66, 440.0].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const og = this.ctx!.createGain();
      og.gain.setValueAtTime(0.0001, t);
      og.gain.linearRampToValueAtTime(i === 0 ? 0.042 : 0.025, t + 0.08);
      og.gain.exponentialRampToValueAtTime(0.0001, t + 1.35);
      osc.connect(og);
      og.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 1.4);
    });
  }

  /** Refined warm resonant swell when opening a modal or pressing BUKA UNDANGAN. */
  public playModalOpen(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden) return;
    const t = this.ctx.currentTime;
    [293.66, 369.99, 440.0].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      osc.type = "sine";
      osc.frequency.value = freq;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.0001, t + idx * 0.055);
      g.gain.linearRampToValueAtTime(0.036 - idx * 0.007, t + idx * 0.055 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.15);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(t + idx * 0.055);
      osc.stop(t + 1.2);
    });
  }

  /** Soft receding whisper when closing a modal (KEMBALI). */
  public playModalClose(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden || !this.noiseBuffer) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "lowpass";
    filt.frequency.setValueAtTime(1600, t);
    filt.frequency.exponentialRampToValueAtTime(320, t + 0.42);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.055, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
    src.connect(filt);
    filt.connect(g);
    g.connect(this.sfxGain);
    src.start(t, Math.random() * 1.4, 0.5);
  }

  /** Muted warm tactile placement sound when a framed gallery photo settles on the wall. */
  public playFramePlace(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.tabHidden) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(132, t);
    osc.frequency.exponentialRampToValueAtTime(58, t + 0.14);
    const thud = this.ctx.createGain();
    thud.gain.setValueAtTime(0.0001, t);
    thud.gain.linearRampToValueAtTime(0.075, t + 0.014);
    thud.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;
    osc.connect(lp);
    lp.connect(thud);
    thud.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.2);

    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const nf = this.ctx.createBiquadFilter();
      nf.type = "bandpass";
      nf.frequency.value = 900;
      nf.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.0001, t);
      ng.gain.linearRampToValueAtTime(0.022, t + 0.012);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.11);
      n.connect(nf);
      nf.connect(ng);
      ng.connect(this.sfxGain);
      n.start(t, Math.random() * 1.2, 0.14);
    }
  }

  public dispose(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.sandSrc?.stop();
    this.customAudio?.pause();
    this.started = false;
    this.customSource = null;
    this.customAudio = null;
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.bgmGain = null;
      this.sfxGain = null;
    }
  }
}

export const ambientMusic = new MuseumAudioEngine();
