import type { SceneState } from "./world.ts";

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
  opacity: number;
}

interface Bird {
  x: number;
  y: number;
  speed: number;
  scale: number;
  phase: number;
}

export class SceneEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly context: CanvasRenderingContext2D;
  private readonly rain: RainDrop[] = [];
  private readonly birds: Bird[] = [];
  private state: SceneState = "vast";
  private frame = 0;
  private width = 0;
  private height = 0;
  private lastTime = 0;
  private readonly reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("浏览器无法创建场景画布");
    this.context = context;
    this.seed();
    this.resize();
    window.addEventListener("resize", this.resize, { passive: true });
  }

  start(): void {
    if (this.frame) return;
    this.lastTime = performance.now();
    this.frame = requestAnimationFrame(this.animate);
  }

  setState(state: SceneState): void {
    this.state = state;
  }

  private readonly resize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    this.width = Math.max(1, rect.width);
    this.height = Math.max(1, rect.height);
    this.canvas.width = Math.round(this.width * ratio);
    this.canvas.height = Math.round(this.height * ratio);
    this.context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  private seed(): void {
    for (let index = 0; index < 180; index += 1) {
      this.rain.push({
        x: Math.random(),
        y: Math.random(),
        speed: 0.42 + Math.random() * 0.72,
        length: 10 + Math.random() * 25,
        opacity: 0.18 + Math.random() * 0.42,
      });
    }
    for (let index = 0; index < 9; index += 1) {
      this.birds.push({
        x: 0.42 + Math.random() * 0.34,
        y: 0.25 + Math.random() * 0.15,
        speed: 0.006 + Math.random() * 0.007,
        scale: 0.7 + Math.random() * 0.7,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private readonly animate = (time: number): void => {
    const delta = Math.min((time - this.lastTime) / 1000, 0.05);
    this.lastTime = time;
    this.context.clearRect(0, 0, this.width, this.height);
    this.drawWater(time);
    if (this.state === "storm") this.drawRain(delta);
    if (this.state === "birds") this.drawBirds(delta, time);
    if (this.state === "wind") this.drawWind(time);
    this.frame = requestAnimationFrame(this.animate);
  };

  private drawWater(time: number): void {
    const calmness = this.state === "storm" ? 3.2 : this.state === "wind" ? 2 : 0.72;
    const opacity = this.state === "night" ? 0.2 : 0.11;
    const speed = this.reducedMotion ? 0 : time * 0.00028;
    this.context.save();
    this.context.strokeStyle = this.state === "night" ? `rgba(245, 215, 145, ${opacity})` : `rgba(245, 235, 198, ${opacity})`;
    this.context.lineWidth = 0.8;
    for (let row = 0; row < 22; row += 1) {
      const y = this.height * (0.58 + row * 0.018);
      this.context.beginPath();
      for (let x = -20; x <= this.width + 20; x += 16) {
        const wave = Math.sin(x * 0.018 + row * 0.72 + speed * (row % 3 + 1)) * calmness;
        if (x === -20) this.context.moveTo(x, y + wave);
        else this.context.lineTo(x, y + wave);
      }
      this.context.stroke();
    }
    this.context.restore();
  }

  private drawRain(delta: number): void {
    this.context.save();
    this.context.lineWidth = 1;
    this.context.lineCap = "round";
    for (const drop of this.rain) {
      drop.x -= delta * drop.speed * 0.18;
      drop.y += delta * drop.speed;
      if (drop.y > 1.1 || drop.x < -0.1) {
        drop.y = -0.1;
        drop.x = Math.random() * 1.15;
      }
      const x = drop.x * this.width;
      const y = drop.y * this.height;
      this.context.strokeStyle = `rgba(218, 228, 224, ${drop.opacity})`;
      this.context.beginPath();
      this.context.moveTo(x, y);
      this.context.lineTo(x - drop.length * 0.28, y + drop.length);
      this.context.stroke();
    }
    this.context.restore();
  }

  private drawBirds(delta: number, time: number): void {
    this.context.save();
    this.context.strokeStyle = "rgba(34, 42, 34, .74)";
    this.context.lineWidth = 1.25;
    this.context.lineCap = "round";
    for (const bird of this.birds) {
      if (!this.reducedMotion) bird.x += bird.speed * delta;
      if (bird.x > 0.86) bird.x = 0.38;
      const x = bird.x * this.width;
      const y = (bird.y + Math.sin(time * 0.0015 + bird.phase) * 0.007) * this.height;
      const wing = (4 + Math.sin(time * 0.009 + bird.phase) * 2) * bird.scale;
      this.context.beginPath();
      this.context.moveTo(x - wing, y + 1);
      this.context.quadraticCurveTo(x - wing * 0.45, y - wing * 0.45, x, y);
      this.context.quadraticCurveTo(x + wing * 0.45, y - wing * 0.45, x + wing, y + 1);
      this.context.stroke();
    }
    this.context.restore();
  }

  private drawWind(time: number): void {
    this.context.save();
    this.context.strokeStyle = "rgba(235, 231, 205, .2)";
    this.context.lineWidth = 1;
    for (let index = 0; index < 11; index += 1) {
      const offset = this.reducedMotion ? 0 : (time * 0.035 + index * 137) % (this.width + 260);
      const x = offset - 220;
      const y = this.height * (0.18 + (index % 7) * 0.09);
      this.context.beginPath();
      this.context.moveTo(x, y);
      this.context.bezierCurveTo(x + 55, y - 11, x + 105, y + 12, x + 180, y - 3);
      this.context.stroke();
    }
    this.context.restore();
  }
}
