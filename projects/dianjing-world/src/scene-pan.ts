import { panSceneFrame, type SceneFrame } from "./scene-layout.ts";

export function bindScenePan(root: HTMLElement, getFrame: () => SceneFrame, setFrame: (frame: SceneFrame) => void): void {
  let drag: { id: number; x: number; y: number; frame: SceneFrame; moved: boolean } | undefined;
  let suppressClick = false;
  root.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return;
    if (event.target.closest(".perspective-panel, .role-switcher, .scene-header, .scene-entry-beat, button:not(.character-hit), a, input, select, textarea")) return;
    suppressClick = false;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, frame: getFrame(), moved: false };
  });
  root.addEventListener("pointermove", event => {
    if (!drag || event.pointerId !== drag.id) return;
    const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    if (!drag.moved) {
      drag.moved = true;
      root.setPointerCapture(event.pointerId);
      root.classList.add("is-dragging");
    }
    event.preventDefault();
    setFrame(panSceneFrame(drag.frame, root.clientWidth, root.clientHeight, dx, dy));
  });
  const finish = (event: PointerEvent) => {
    if (!drag || event.pointerId !== drag.id) return;
    suppressClick = drag.moved;
    drag = undefined;
    root.classList.remove("is-dragging");
    if (root.hasPointerCapture(event.pointerId)) root.releasePointerCapture(event.pointerId);
  };
  root.addEventListener("pointerup", finish);
  root.addEventListener("pointercancel", finish);
  root.addEventListener("lostpointercapture", finish);
  root.addEventListener("click", event => {
    if (!suppressClick || event.detail === 0) return;
    suppressClick = false;
    event.preventDefault();
    event.stopImmediatePropagation();
  }, true);
  root.addEventListener("dragstart", event => {
    if (event.target instanceof Element && event.target.closest(".scene-image-wrap")) event.preventDefault();
  });
}
