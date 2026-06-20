import { rectFromPoints, pointInRect, randomSpread } from "./utils.js";

export class InputController {
  constructor(canvas, scene) {
    this.canvas = canvas;
    this.scene = scene;
    this.dragStart = null;
    this.dragNow = null;
    this.dragging = false;
    this.keys = new Set();

    canvas.addEventListener("pointerdown", (event) => this.onPointerDown(event));
    canvas.addEventListener("pointermove", (event) => this.onPointerMove(event));
    window.addEventListener("pointerup", (event) => this.onPointerUp(event));
    window.addEventListener("keydown", (event) => {
      const key = event.key.toLowerCase();
      if (key === "f" && !event.repeat) this.scene.toggleFocusMode();
      if (["w", "a", "s", "d", "arrowup", "arrowleft", "arrowdown", "arrowright"].includes(key)) {
        event.preventDefault();
        this.keys.add(key);
      }
    });
    window.addEventListener("keyup", (event) => {
      this.keys.delete(event.key.toLowerCase());
    });
    window.addEventListener("blur", () => {
      this.keys.clear();
    });
  }

  leaderMoveVector() {
    const left = this.keys.has("a") || this.keys.has("arrowleft");
    const right = this.keys.has("d") || this.keys.has("arrowright");
    const up = this.keys.has("w") || this.keys.has("arrowup");
    const down = this.keys.has("s") || this.keys.has("arrowdown");
    const x = (right ? 1 : 0) - (left ? 1 : 0);
    const y = (down ? 1 : 0) - (up ? 1 : 0);
    const len = Math.hypot(x, y);
    if (len === 0) return { x: 0, y: 0, active: false };
    return { x: x / len, y: y / len, active: true };
  }

  onPointerDown(event) {
    if (!this.scene.isRunning()) return;
    const world = this.scene.camera.screenToWorld(event.clientX, event.clientY);
    this.dragStart = world;
    this.dragNow = world;
    this.dragging = false;
  }

  onPointerMove(event) {
    if (!this.dragStart) return;
    const world = this.scene.camera.screenToWorld(event.clientX, event.clientY);
    this.dragNow = world;
    const dx = world.x - this.dragStart.x;
    const dy = world.y - this.dragStart.y;
    this.dragging = Math.hypot(dx, dy) > 8;
  }

  onPointerUp(event) {
    if (!this.dragStart || !this.scene.isRunning()) {
      this.dragStart = null;
      return;
    }

    const world = this.scene.camera.screenToWorld(event.clientX, event.clientY);
    if (this.dragging) {
      this.selectInRect(rectFromPoints(this.dragStart, world));
    } else {
      this.handleClick(world, event.shiftKey);
    }

    this.dragStart = null;
    this.dragNow = null;
    this.dragging = false;
  }

  selectInRect(rect) {
    const player = this.scene.playerTeam;
    const selected = player.aliveUnits.filter((unit) => {
      return pointInRect(unit, rect);
    });
    this.scene.setSelectedUnits(selected);
  }

  handleClick(world, addSelection) {
    const playerUnit = this.scene.playerTeam.aliveUnits.find((unit) => {
      const dx = unit.x - world.x;
      const dy = unit.y - world.y;
      return Math.hypot(dx, dy) <= unit.radius + 7;
    });

    const enemy = this.scene.units.find((unit) => {
      if (unit.dead || unit.teamId === this.scene.playerTeam.id) return false;
      const dx = unit.x - world.x;
      const dy = unit.y - world.y;
      return Math.hypot(dx, dy) <= unit.radius + 8;
    });

    if (playerUnit && !enemy) {
      if (addSelection) {
        playerUnit.selected = !playerUnit.selected;
      } else {
        this.scene.setSelectedUnits([playerUnit]);
      }
      return;
    }

    const selected = this.scene.selectedUnits();
    if (selected.length === 0) return;

    if (enemy) {
      selected.forEach((unit) => unit.setCommand({ type: "chase", targetId: enemy.id, source: "player" }));
      this.scene.showToast(`Chasing ${enemy.team.name}`);
      return;
    }

    const tile = this.scene.map.tileAt(world);
    if (tile) {
      selected.forEach((unit) => unit.setCommand({ type: "capture", tileId: tile.id, source: "player" }));
      this.scene.showToast("Capture order set");
      return;
    }

    selected.forEach((unit, index) => {
      const offset = randomSpread(index, selected.length, 42);
      unit.setCommand({
        type: "move",
        x: world.x + offset.x,
        y: world.y + offset.y,
        source: "player",
      });
    });
  }

  draw(ctx) {
    if (!this.dragging || !this.dragStart || !this.dragNow) return;
    const rect = rectFromPoints(this.dragStart, this.dragNow);
    ctx.save();
    ctx.fillStyle = "rgba(248, 250, 252, 0.12)";
    ctx.strokeStyle = "rgba(248, 250, 252, 0.9)";
    ctx.lineWidth = 2 / this.scene.camera.zoom;
    ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    ctx.strokeRect(rect.x, rect.y, rect.w, rect.h);
    ctx.restore();
  }
}
