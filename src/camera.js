import { WORLD_SIZE } from "./constants.js";
import { clamp, lerp } from "./utils.js";

export class Camera {
  constructor(canvas) {
    this.canvas = canvas;
    this.x = WORLD_SIZE / 2;
    this.y = WORLD_SIZE / 2;
    this.zoom = 0.55;
    this.targetZoom = 0.55;
  }

  update(dt, scene) {
    const canvas = this.canvas;
    if (scene.focusMode) {
      const focus = scene.selectionCenter() || scene.playerCenter() || { x: WORLD_SIZE / 2, y: WORLD_SIZE / 2 };
      this.targetZoom = Math.min(1.05, Math.max(0.62, Math.min(canvas.width, canvas.height) / 980));
      this.x = lerp(this.x, focus.x, 1 - Math.pow(0.001, dt));
      this.y = lerp(this.y, focus.y, 1 - Math.pow(0.001, dt));
    } else {
      this.targetZoom = Math.min(canvas.width / WORLD_SIZE, canvas.height / WORLD_SIZE) * 0.94;
      this.x = lerp(this.x, WORLD_SIZE / 2, 1 - Math.pow(0.002, dt));
      this.y = lerp(this.y, WORLD_SIZE / 2, 1 - Math.pow(0.002, dt));
    }

    this.zoom = lerp(this.zoom, this.targetZoom, 1 - Math.pow(0.001, dt));
    const halfW = canvas.width / (2 * this.zoom);
    const halfH = canvas.height / (2 * this.zoom);
    this.x = halfW >= WORLD_SIZE / 2 ? WORLD_SIZE / 2 : clamp(this.x, halfW, WORLD_SIZE - halfW);
    this.y = halfH >= WORLD_SIZE / 2 ? WORLD_SIZE / 2 : clamp(this.y, halfH, WORLD_SIZE - halfH);
  }

  apply(ctx) {
    ctx.setTransform(
      this.zoom,
      0,
      0,
      this.zoom,
      this.canvas.width / 2 - this.x * this.zoom,
      this.canvas.height / 2 - this.y * this.zoom,
    );
  }

  screenToWorld(screenX, screenY) {
    const rect = this.canvas.getBoundingClientRect();
    const x = (screenX - rect.left - this.canvas.width / 2) / this.zoom + this.x;
    const y = (screenY - rect.top - this.canvas.height / 2) / this.zoom + this.y;
    return { x, y };
  }
}
