import type { SceneRegion } from "./world.ts";

const MAP_WIDTH = 1200;
const MAP_HEIGHT = 675;

function colorFor(id: number): string {
  return `rgb(${id & 255}, ${(id >> 8) & 255}, ${(id >> 16) & 255})`;
}

function idFromPixel(pixel: Uint8ClampedArray): number {
  return pixel[0] + (pixel[1] << 8) + (pixel[2] << 16);
}

export class SemanticMap {
  private readonly canvas = document.createElement("canvas");
  private readonly context: CanvasRenderingContext2D;
  private readonly lookup = new Map<number, SceneRegion>();

  constructor(regions: SceneRegion[]) {
    this.canvas.width = MAP_WIDTH;
    this.canvas.height = MAP_HEIGHT;
    const context = this.canvas.getContext("2d", { willReadFrequently: true });
    if (!context) throw new Error("浏览器无法创建语义画布");
    this.context = context;

    for (const region of regions) {
      this.lookup.set(region.colorId, region);
      context.beginPath();
      region.polygon.forEach((point, index) => {
        const x = point.x * MAP_WIDTH;
        const y = point.y * MAP_HEIGHT;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.closePath();
      context.fillStyle = colorFor(region.colorId);
      context.fill();
    }
  }

  hitTest(x: number, y: number): SceneRegion | undefined {
    const safeX = Math.max(0, Math.min(MAP_WIDTH - 1, Math.round(x * MAP_WIDTH)));
    const safeY = Math.max(0, Math.min(MAP_HEIGHT - 1, Math.round(y * MAP_HEIGHT)));
    const pixel = this.context.getImageData(safeX, safeY, 1, 1).data;
    return this.lookup.get(idFromPixel(pixel));
  }
}
