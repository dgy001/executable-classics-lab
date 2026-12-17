import * as THREE from "three";
import type { ExhibitionPlan } from "./types";

interface MorphObject extends THREE.Object3D {
  userData: {
    targetPosition?: THREE.Vector3;
    targetRotation?: THREE.Euler;
    phase?: number;
  };
}

export class InfiniteHall {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(48, 1, 0.1, 140);
  private architecture = new THREE.Group();
  private recordCloud = new THREE.Group();
  private frames: MorphObject[] = [];
  private panels: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[] = [];
  private particles: THREE.Points | null = null;
  private frameId = 0;
  private pointer = new THREE.Vector2();
  private targetCameraZ = 8;
  private targetCameraX = 0;
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  private accent = new THREE.Color("#d9ff55");
  private background = new THREE.Color("#070b0a");

  constructor(private canvas: HTMLCanvasElement) {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      canvas.hidden = true;
      return;
    }

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.82;
    this.scene.background = this.background;
    this.scene.fog = new THREE.FogExp2(this.background, 0.034);
    this.camera.position.set(0, 0.2, 8);
    this.scene.add(this.architecture, this.recordCloud);

    this.buildArchitecture();
    this.buildParticles();
    this.resize();
    addEventListener("resize", this.resize, { passive: true });
    addEventListener("pointermove", this.onPointerMove, { passive: true });
    this.render();
  }

  morph(plan: ExhibitionPlan) {
    this.accent.set(plan.palette.accent);
    this.background.set(plan.palette.background);
    this.scene.background = this.background;
    if (this.scene.fog) this.scene.fog.color.copy(this.background);

    const layoutIndex = ["长卷", "行迹", "关系", "银幕", "群像"].indexOf(plan.layout);
    this.frames.forEach((frame, index) => {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      const z = 2 - row * 5.3;
      const wave = Math.sin((plan.seed % 97) * 0.1 + index * 1.2);
      let x = side * 5.2;
      let y = wave * 0.35;
      let rotationY = side * -0.08;

      if (layoutIndex === 0) {
        x = side * (5.1 + row * 0.08);
        y = Math.sin(row * 0.9) * 0.25;
      } else if (layoutIndex === 1) {
        x = side * (4.5 + (row % 3) * 0.55);
        y = ((row % 3) - 1) * 0.8;
        rotationY = side * -0.18;
      } else if (layoutIndex === 2) {
        x = side * (3.9 + Math.abs(wave) * 1.5);
        y = wave * 1.1;
        rotationY = side * -0.34;
      } else if (layoutIndex === 3) {
        x = side * 5.35;
        y = 0;
        rotationY = side * -0.03;
      } else {
        x = side * (4.4 + Math.abs(wave));
        y = wave * 1.6;
        rotationY = side * -0.24;
      }

      frame.userData.targetPosition = new THREE.Vector3(x, y, z);
      frame.userData.targetRotation = new THREE.Euler(0, rotationY, wave * 0.018);
    });

    this.panels.forEach((panel, index) => {
      panel.material.color.copy(index % 4 === 0 ? this.accent : new THREE.Color(plan.palette.ink));
      panel.material.opacity = index % 4 === 0 ? 0.13 : 0.045;
    });

    const particleMaterial = this.particles?.material as THREE.PointsMaterial | undefined;
    particleMaterial?.color.copy(this.accent);
    this.setZone(0);
  }

  setZone(index: number) {
    this.targetCameraZ = 8 - index * 8.2;
    this.targetCameraX = index % 2 === 0 ? -0.18 : 0.18;
    this.panels.forEach((panel, panelIndex) => {
      const activeBand = Math.floor(panelIndex / 2) === index;
      panel.material.opacity = activeBand ? 0.18 : panelIndex % 4 === 0 ? 0.1 : 0.035;
    });
  }

  destroy() {
    cancelAnimationFrame(this.frameId);
    removeEventListener("resize", this.resize);
    removeEventListener("pointermove", this.onPointerMove);
    this.renderer?.dispose();
  }

  private buildArchitecture() {
    const frameMaterial = new THREE.LineBasicMaterial({
      color: 0x5b645f,
      transparent: true,
      opacity: 0.38,
    });
    const panelMaterial = new THREE.MeshBasicMaterial({
      color: 0xeaf0e8,
      transparent: true,
      opacity: 0.045,
      side: THREE.DoubleSide,
      depthWrite: false,
    });

    for (let index = 0; index < 18; index += 1) {
      const side = index % 2 === 0 ? -1 : 1;
      const row = Math.floor(index / 2);
      const group = new THREE.Group() as MorphObject;
      const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(4.1, 4.9, 0.08));
      const frame = new THREE.LineSegments(edges, frameMaterial.clone());
      const panel = new THREE.Mesh(new THREE.PlaneGeometry(3.72, 4.52), panelMaterial.clone());
      panel.position.z = side * 0.01;
      group.add(frame, panel);
      group.position.set(side * 5.2, 0, 2 - row * 5.3);
      group.rotation.y = side * -0.08;
      group.userData.targetPosition = group.position.clone();
      group.userData.targetRotation = group.rotation.clone();
      group.userData.phase = index * 0.37;
      this.architecture.add(group);
      this.frames.push(group);
      this.panels.push(panel);
    }

    const floor = new THREE.GridHelper(90, 90, 0x4f5b53, 0x1f2722);
    floor.position.set(0, -2.55, -34);
    floor.scale.x = 0.24;
    this.scene.add(floor);

    for (let index = 0; index < 10; index += 1) {
      const archGeometry = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-7, -2.5, 4 - index * 5.4),
        new THREE.Vector3(-7, 3.4, 4 - index * 5.4),
        new THREE.Vector3(7, 3.4, 4 - index * 5.4),
        new THREE.Vector3(7, -2.5, 4 - index * 5.4),
      ]);
      const arch = new THREE.Line(archGeometry, frameMaterial.clone());
      this.scene.add(arch);
    }

    const horizonGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, -2.48, 8),
      new THREE.Vector3(0, -2.48, -72),
    ]);
    const horizon = new THREE.Line(
      horizonGeometry,
      new THREE.LineBasicMaterial({ color: 0xd9ff55, transparent: true, opacity: 0.42 }),
    );
    this.scene.add(horizon);
  }

  private buildParticles() {
    const positions = new Float32Array(520 * 3);
    for (let index = 0; index < positions.length; index += 3) {
      positions[index] = (Math.random() - 0.5) * 14;
      positions[index + 1] = (Math.random() - 0.5) * 7;
      positions[index + 2] = 8 - Math.random() * 72;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    this.particles = new THREE.Points(
      geometry,
      new THREE.PointsMaterial({
        color: this.accent,
        size: 0.022,
        transparent: true,
        opacity: 0.48,
        depthWrite: false,
      }),
    );
    this.scene.add(this.particles);
  }

  private onPointerMove = (event: PointerEvent) => {
    this.pointer.x = (event.clientX / innerWidth - 0.5) * 2;
    this.pointer.y = (event.clientY / innerHeight - 0.5) * 2;
  };

  private resize = () => {
    if (!this.renderer) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, innerWidth < 720 ? 1.2 : 1.65));
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  };

  private update() {
    const time = performance.now() * 0.00022;
    this.camera.position.z += (this.targetCameraZ - this.camera.position.z) * 0.045;
    this.camera.position.x += (this.targetCameraX + this.pointer.x * 0.18 - this.camera.position.x) * 0.035;
    this.camera.position.y += (-this.pointer.y * 0.08 + 0.15 - this.camera.position.y) * 0.03;
    this.camera.rotation.z += (-this.pointer.x * 0.004 - this.camera.rotation.z) * 0.035;

    this.frames.forEach((frame) => {
      const targetPosition = frame.userData.targetPosition;
      const targetRotation = frame.userData.targetRotation;
      const phase = frame.userData.phase ?? 0;
      if (targetPosition) {
        frame.position.lerp(targetPosition, 0.035);
        frame.position.y += Math.sin(time + phase) * 0.0009;
      }
      if (targetRotation) {
        frame.rotation.x += (targetRotation.x - frame.rotation.x) * 0.035;
        frame.rotation.y += (targetRotation.y - frame.rotation.y) * 0.035;
        frame.rotation.z += (targetRotation.z - frame.rotation.z) * 0.035;
      }
    });

    if (this.particles) {
      this.particles.rotation.y = Math.sin(time * 0.4) * 0.008;
      this.particles.position.z = this.camera.position.z * 0.015;
    }
  }

  private render = () => {
    if (!this.renderer) return;
    this.update();
    this.renderer.render(this.scene, this.camera);
    if (!this.reducedMotion) this.frameId = requestAnimationFrame(this.render);
  };
}
