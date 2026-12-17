import * as THREE from "three";

export type SceneMode = string;

interface FloatingPaper {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  speed: number;
  drift: number;
  phase: number;
}

export class NightCanvas {
  private readonly host: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(48, 1, 0.1, 100);
  private readonly clock = new THREE.Clock();
  private readonly routeLine: THREE.Line<THREE.BufferGeometry, THREE.LineBasicMaterial>;
  private readonly rain: THREE.Points<THREE.BufferGeometry, THREE.PointsMaterial>;
  private readonly papers: FloatingPaper[] = [];
  private frame = 0;
  private mode: SceneMode = "intro";
  private targetHue = new THREE.Color("#ffbd52");
  private pointer = new THREE.Vector2();
  private reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(host: HTMLElement) {
    this.host = host;
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6));
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.host.append(this.renderer.domElement);

    this.camera.position.set(0, 0.2, 8);

    const rainGeometry = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(260 * 3);
    for (let index = 0; index < 260; index += 1) {
      rainPositions[index * 3] = (Math.random() - 0.5) * 18;
      rainPositions[index * 3 + 1] = (Math.random() - 0.5) * 11;
      rainPositions[index * 3 + 2] = (Math.random() - 0.5) * 8;
    }
    rainGeometry.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
    this.rain = new THREE.Points(
      rainGeometry,
      new THREE.PointsMaterial({
        color: this.targetHue,
        opacity: 0.38,
        size: 0.028,
        transparent: true,
        depthWrite: false,
      }),
    );
    this.scene.add(this.rain);

    const routePoints = [
      new THREE.Vector3(-4.8, -3.2, -0.3),
      new THREE.Vector3(-1.8, -1.5, 0.2),
      new THREE.Vector3(0.6, -2.4, -0.2),
      new THREE.Vector3(4.8, -1.1, 0.1),
    ];
    this.routeLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(routePoints),
      new THREE.LineBasicMaterial({
        color: this.targetHue,
        opacity: 0.35,
        transparent: true,
      }),
    );
    this.scene.add(this.routeLine);

    const paperGeometry = new THREE.PlaneGeometry(0.62, 0.24);
    for (let index = 0; index < 11; index += 1) {
      const material = new THREE.MeshBasicMaterial({
        color: index % 3 === 0 ? "#f1e6ce" : "#b6ae99",
        transparent: true,
        opacity: 0.12 + Math.random() * 0.18,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(paperGeometry, material);
      mesh.position.set(
        (Math.random() - 0.5) * 13,
        (Math.random() - 0.5) * 8,
        -1 + Math.random() * 4,
      );
      mesh.rotation.set(Math.random(), Math.random(), Math.random());
      this.scene.add(mesh);
      this.papers.push({
        mesh,
        speed: 0.08 + Math.random() * 0.16,
        drift: (Math.random() - 0.5) * 0.2,
        phase: Math.random() * Math.PI * 2,
      });
    }

    this.resize();
    window.addEventListener("resize", this.resize);
    window.addEventListener("pointermove", this.handlePointer, { passive: true });
    this.frame = requestAnimationFrame(this.animate);
  }

  setMode(mode: SceneMode, accent = "#ffbd52"): void {
    this.mode = mode;
    this.targetHue.set(accent);
    const finale = mode === "finale" || mode === "atlas";
    this.routeLine.material.opacity = finale ? 0.8 : 0.28;
    this.rain.material.opacity = /planet|modern|grand/.test(mode) ? 0.58 : 0.34;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    window.removeEventListener("resize", this.resize);
    window.removeEventListener("pointermove", this.handlePointer);
    this.renderer.dispose();
    this.host.replaceChildren();
  }

  private readonly handlePointer = (event: PointerEvent): void => {
    this.pointer.x = (event.clientX / window.innerWidth - 0.5) * 2;
    this.pointer.y = (event.clientY / window.innerHeight - 0.5) * 2;
  };

  private readonly resize = (): void => {
    const width = this.host.clientWidth || window.innerWidth;
    const height = this.host.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  };

  private readonly animate = (): void => {
    const elapsed = this.clock.getElapsedTime();
    const rainPositions = this.rain.geometry.attributes.position as THREE.BufferAttribute;
    const rainArray = rainPositions.array as Float32Array;

    if (!this.reducedMotion) {
      for (let index = 0; index < rainPositions.count; index += 1) {
        const offset = index * 3;
        rainArray[offset + 1] -= /planet|modern|grand/.test(this.mode) ? 0.035 : 0.018;
        rainArray[offset] += 0.004;
        if (rainArray[offset + 1] < -5.5) {
          rainArray[offset + 1] = 5.5;
          rainArray[offset] = (Math.random() - 0.5) * 18;
        }
      }
      rainPositions.needsUpdate = true;

      this.papers.forEach((paper) => {
        paper.mesh.position.y += Math.sin(elapsed * paper.speed + paper.phase) * 0.0018;
        paper.mesh.position.x += paper.drift * 0.001;
        paper.mesh.rotation.y += paper.speed * 0.0025;
        paper.mesh.rotation.z += paper.speed * 0.0014;
      });

      this.camera.position.x += (this.pointer.x * 0.34 - this.camera.position.x) * 0.025;
      this.camera.position.y += (-this.pointer.y * 0.2 + 0.2 - this.camera.position.y) * 0.025;
      this.rain.rotation.z = this.pointer.x * 0.016;
    }

    this.rain.material.color.lerp(this.targetHue, 0.025);
    this.routeLine.material.color.lerp(this.targetHue, 0.025);
    this.routeLine.rotation.z = Math.sin(elapsed * 0.22) * 0.018;
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.animate);
  };
}
