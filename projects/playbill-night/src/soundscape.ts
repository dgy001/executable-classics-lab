import type { SoundMode } from "./types";

export class Soundscape {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private voices: AudioScheduledSourceNode[] = [];
  private enabled = false;
  private mode: SoundMode = "street";

  get isEnabled(): boolean {
    return this.enabled;
  }

  async toggle(): Promise<boolean> {
    this.enabled = !this.enabled;
    if (this.enabled) {
      await this.ensureContext();
      this.rebuild();
    } else {
      this.stopVoices();
    }
    return this.enabled;
  }

  setMode(mode: SoundMode): void {
    this.mode = mode;
    if (this.enabled) this.rebuild();
  }

  private async ensureContext(): Promise<void> {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.085;
      this.master.connect(this.context.destination);
    }
    if (this.context.state === "suspended") await this.context.resume();
  }

  private stopVoices(): void {
    this.voices.forEach((voice) => {
      try {
        voice.stop();
      } catch {
        // A scheduled voice may already have ended.
      }
      voice.disconnect();
    });
    this.voices = [];
  }

  private rebuild(): void {
    if (!this.context || !this.master) return;
    this.stopVoices();
    this.addNoise(this.mode === "bus" ? 0.07 : 0.035);

    const chordMap: Record<SoundMode, number[]> = {
      street: [110, 164.81],
      strings: [146.83, 220, 293.66],
      planet: [130.81, 196, 311.13],
      ripples: [98, 146.83, 233.08],
      opera: [73.42, 110, 164.81],
      drama: [82.41, 138.59],
      chorus: [123.47, 185, 246.94, 369.99],
      bus: [82.41, 123.47],
    };
    chordMap[this.mode].forEach((frequency, index) => {
      const oscillator = this.context!.createOscillator();
      const gain = this.context!.createGain();
      oscillator.type = this.mode === "planet" || this.mode === "chorus" ? "sine" : "triangle";
      oscillator.frequency.value = frequency;
      oscillator.detune.value = index * 5 - 4;
      gain.gain.value = 0.055 / (index + 1);
      oscillator.connect(gain);
      gain.connect(this.master!);
      oscillator.start();
      this.voices.push(oscillator);
    });
  }

  private addNoise(level: number): void {
    if (!this.context || !this.master) return;
    const length = this.context.sampleRate * 2;
    const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
    const channel = buffer.getChannelData(0);
    let previous = 0;
    for (let index = 0; index < length; index += 1) {
      const white = Math.random() * 2 - 1;
      previous = previous * 0.985 + white * 0.015;
      channel[index] = previous;
    }
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    const filter = this.context.createBiquadFilter();
    source.buffer = buffer;
    source.loop = true;
    filter.type = "lowpass";
    filter.frequency.value =
      this.mode === "ripples" ? 900 : this.mode === "opera" ? 620 : this.mode === "drama" ? 480 : 1450;
    gain.gain.value = level;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
    this.voices.push(source);
  }
}
