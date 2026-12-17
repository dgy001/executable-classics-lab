import * as THREE from "three";

const ARCHIVE_TEXTURES = [
  "/media/aigc/1935-night-street.jpg",
  "/media/archive/premiere-poster.jpg",
  "/media/archive/still-lu-wang.jpg",
  "/media/archive/still-wang.jpg",
  "/media/archive/huangpu-theatre.jpg",
];

interface ArchivePlane {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  baseX: number;
  baseY: number;
  baseZ: number;
}

export class ProjectorArchive {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 1, 0.1, 90);
  private archive = new THREE.Group();
  private archivePlanes: ArchivePlane[] = [];
  private dust: THREE.Points | null = null;
  private beam: THREE.Mesh | null = null;
  private frame = 0;
  private progress = 0;
  private pointer = new THREE.Vector2();
  private reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;

  constructor(private canvas: HTMLCanvasElement) {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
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
    this.scene.background = new THREE.Color(0x0c0907);
    this.scene.fog = new THREE.FogExp2(0x0c0907, 0.048);
    this.camera.position.set(0, 0.15, 7.2);
    this.scene.add(this.archive);

    this.buildTheatre();
    this.loadArchivePlanes();
    this.resize();
    addEventListener("resize", this.resize, { passive: true });
    addEventListener("pointermove", this.onPointerMove, { passive: true });
    addEventListener("scroll", this.onScroll, { passive: true });
    this.onScroll();
    this.render();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    removeEventListener("resize", this.resize);
    removeEventListener("pointermove", this.onPointerMove);
    removeEventListener("scroll", this.onScroll);
    this.renderer?.dispose();
  }

  private buildTheatre() {
    const velvet = new THREE.MeshStandardMaterial({
      color: 0x250b0a,
      roughness: 0.92,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const brass = new THREE.MeshStandardMaterial({
      color: 0x8b6a2e,
      roughness: 0.48,
      metalness: 0.56,
    });

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 90), velvet);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, -2.85, -28);
    this.scene.add(floor);

    for (let i = 0; i < 12; i += 1) {
      const z = 4 - i * 4.2;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.055, 5.8, 0.055), brass);
      const right = left.clone();
      left.position.set(-4.7, 0, z);
      right.position.set(4.7, 0, z);
      this.scene.add(left, right);

      const lintel = new THREE.Mesh(new THREE.BoxGeometry(9.45, 0.04, 0.04), brass);
      lintel.position.set(0, 2.88, z);
      this.scene.add(lintel);
    }

    const beamMaterial = new THREE.MeshBasicMaterial({
      color: 0xe4bb68,
      transparent: true,
      opacity: 0.065,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    this.beam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 3.8, 18, 32, 1, true),
      beamMaterial,
    );
    this.beam.rotation.x = Math.PI / 2;
    this.beam.position.set(0, 0.45, -1.2);
    this.scene.add(this.beam);

    const positions = new Float32Array(640 * 3);
    for (let i = 0; i < positions.length; i += 3) {
      positions[i] = (Math.random() - 0.5) * 10;
      positions[i + 1] = (Math.random() - 0.5) * 6;
      positions[i + 2] = 8 - Math.random() * 54;
    }
    const dustGeometry = new THREE.BufferGeometry();
    dustGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const dustMaterial = new THREE.PointsMaterial({
      color: 0xe8d8aa,
      size: 0.018,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.dust = new THREE.Points(dustGeometry, dustMaterial);
    this.scene.add(this.dust);

    this.scene.add(new THREE.AmbientLight(0x6d4837, 1.5));
    const point = new THREE.PointLight(0xf2c476, 12, 30, 1.8);
    point.position.set(0, 1, 6);
    this.scene.add(point);
  }

  private loadArchivePlanes() {
    const loader = new THREE.TextureLoader();
    const placements = [
      { x: 2.0, y: 0.15, z: 0.4, w: 5.2, h: 2.92, rot: -0.08 },
      { x: -1.9, y: 0, z: -7.2, w: 3.0, h: 4.25, rot: 0.09 },
      { x: 1.6, y: 0.1, z: -14.7, w: 4.6, h: 3.25, rot: -0.08 },
      { x: -1.5, y: 0.15, z: -22.2, w: 4.7, h: 3.3, rot: 0.07 },
      { x: 1.65, y: 0, z: -29.7, w: 3.15, h: 4.65, rot: -0.06 },
    ];

    ARCHIVE_TEXTURES.forEach((url, index) => {
      const placement = placements[index];
      if (!placement) return;
      const material = new THREE.MeshBasicMaterial({
        color: 0xe7dbc0,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(
        new THREE.PlaneGeometry(placement.w, placement.h),
        material,
      );
      mesh.position.set(placement.x, placement.y, placement.z);
      mesh.rotation.y = placement.rot;
      mesh.renderOrder = 2;
      this.archive.add(mesh);
      this.archivePlanes.push({
        mesh,
        baseX: placement.x,
        baseY: placement.y,
        baseZ: placement.z,
      });

      loader.load(
        url,
        (texture) => {
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = Math.min(8, this.renderer?.capabilities.getMaxAnisotropy() ?? 1);
          material.map = texture;
          material.needsUpdate = true;
          this.renderOnce();
        },
        undefined,
        () => {
          material.color.set(0x3b2920);
          material.opacity = 0.35;
        },
      );
    });
  }

  private onScroll = () => {
    const range = document.documentElement.scrollHeight - innerHeight;
    this.progress = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
    if (this.reducedMotion) this.renderOnce();
  };

  private onPointerMove = (event: PointerEvent) => {
    this.pointer.x = (event.clientX / innerWidth - 0.5) * 2;
    this.pointer.y = (event.clientY / innerHeight - 0.5) * 2;
  };

  private resize = () => {
    if (!this.renderer) return;
    const width = innerWidth;
    const height = innerHeight;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, width < 720 ? 1.35 : 1.8));
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderOnce();
  };

  private update() {
    const targetZ = 7.2 - this.progress * 32;
    this.camera.position.z += (targetZ - this.camera.position.z) * 0.075;
    this.camera.position.x += (this.pointer.x * 0.28 - this.camera.position.x) * 0.035;
    this.camera.position.y += (-this.pointer.y * 0.14 + 0.12 - this.camera.position.y) * 0.035;
    this.camera.rotation.z += (-this.pointer.x * 0.008 - this.camera.rotation.z) * 0.04;

    this.archivePlanes.forEach((plane) => {
      const distance = Math.abs(this.camera.position.z - plane.baseZ);
      plane.mesh.material.opacity = THREE.MathUtils.clamp(1.15 - distance / 8, 0.05, 0.92);
      plane.mesh.position.x =
        plane.baseX + Math.sin(this.progress * Math.PI * 4 + plane.baseZ) * 0.12;
      plane.mesh.position.y =
        plane.baseY + Math.cos(this.progress * Math.PI * 3 + plane.baseZ) * 0.08;
    });

    if (this.dust) {
      this.dust.rotation.z += 0.00018;
      this.dust.position.z = this.camera.position.z * 0.02;
    }
    if (this.beam) {
      const material = this.beam.material as THREE.MeshBasicMaterial;
      material.opacity = 0.052 + Math.sin(performance.now() * 0.002) * 0.008;
    }
  }

  private render = () => {
    if (!this.renderer) return;
    this.update();
    this.renderer.render(this.scene, this.camera);
    if (!this.reducedMotion) this.frame = requestAnimationFrame(this.render);
  };

  private renderOnce() {
    if (!this.renderer) return;
    this.update();
    this.renderer.render(this.scene, this.camera);
  }
}
