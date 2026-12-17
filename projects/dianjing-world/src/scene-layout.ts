export interface SceneFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Keep the painting full size; selecting a character moves the view to them.
export function layoutSceneArtwork(width: number, height: number, ratio: number, roles: ReadonlyArray<{ x: number; y: number }>, activeRole?: { x: number; y: number }): SceneFrame {
  width = Math.max(1, width);
  height = Math.max(1, height);
  ratio = Number.isFinite(ratio) && ratio > 0 ? ratio : 16 / 9;
  const imageWidth = Math.max(width, height * ratio);
  const imageHeight = imageWidth / ratio;
  const positions = roles.map(role => role.x).filter(Number.isFinite);
  const focusX = activeRole?.x ?? (positions.length ? (Math.min(...positions) + Math.max(...positions)) / 2 : 50);
  // On desktop the selected person stays opposite their information panel.
  const targetX = activeRole && width > 700 ? (focusX < 50 ? .28 : .72) : .5;
  const x = Math.max(width - imageWidth, Math.min(0, width * targetX - imageWidth * focusX / 100));
  const focusY = activeRole?.y ?? 50;
  const y = Math.max(height - imageHeight, Math.min(0, height * .45 - imageHeight * focusY / 100));
  return { x, y, width: imageWidth, height: imageHeight };
}

export function sceneFramePoint(frame: SceneFrame, width: number, height: number, x: number, y: number): { x: number; y: number } {
  return {
    x: (frame.x + frame.width * x / 100) / Math.max(1, width) * 100,
    y: (frame.y + frame.height * y / 100) / Math.max(1, height) * 100,
  };
}

export function sceneMarker(point: { x: number; y: number }, width: number, height: number): { x: number; y: number; edge: string } {
  const marginX = 32 / Math.max(1, width) * 100;
  const minY = 92 / Math.max(1, height) * 100;
  const maxY = (height - 150) / Math.max(1, height) * 100;
  const edge = point.x < marginX ? "left" : point.x > 100 - marginX ? "right" : point.y < minY ? "top" : point.y > maxY ? "bottom" : "";
  return { x: Math.max(marginX, Math.min(100 - marginX, point.x)), y: Math.max(minY, Math.min(maxY, point.y)), edge };
}

export function panSceneFrame(frame: SceneFrame, width: number, height: number, dx: number, dy: number): SceneFrame {
  return {
    ...frame,
    x: Math.max(Math.min(0, width - frame.width), Math.min(0, frame.x + dx)),
    y: Math.max(Math.min(0, height - frame.height), Math.min(0, frame.y + dy)),
  };
}
