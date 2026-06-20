import {
  BASE_CAPTURE_TIME,
  INITIAL_UNITS,
  KILL_COINS,
  MAX_UNITS_PER_TEAM,
  MIN_CAPTURE_TIME,
  TEAM_DEFS,
  UNIT,
  WORLD_SIZE,
} from "./constants.js";
import { AIController } from "./ai.js";
import { Camera } from "./camera.js";
import { InputController } from "./input.js";
import { SchoolMap } from "./map.js";
import { Team } from "./team.js";
import { Unit } from "./unit.js";
import { clamp, distance, normalize, rand, withAlpha } from "./utils.js";

export class GameScene {
  constructor(canvas, ui) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.ui = ui;
    this.camera = new Camera(canvas);
    this.input = new InputController(canvas, this);
    this.focusMode = true;
    this.state = "start";
    this.effects = [];
    this.lastTime = 0;
    this.resize();
    window.addEventListener("resize", () => this.resize());
    this.resetWorld();
  }

  resetWorld() {
    this.map = new SchoolMap();
    this.teams = TEAM_DEFS.map((def) => new Team(def));
    this.playerTeam = this.teams[0];
    this.ai = this.teams.filter((team) => !team.isPlayer).map((team) => new AIController(team));
    this.units = [];
    this.effects = [];
    this.teams.forEach((team) => this.spawnInitialTeam(team));
  }

  start() {
    requestAnimationFrame((time) => this.frame(time));
  }

  startMatch() {
    this.state = "running";
    this.ui.hideStart();
    this.ui.hideEnd();
    this.ui.showHud(true);
  }

  restart() {
    this.resetWorld();
    this.focusMode = true;
    this.state = "running";
    this.ui.hideEnd();
    this.ui.showHud(true);
  }

  isRunning() {
    return this.state === "running";
  }

  resize() {
    this.canvas.width = Math.floor(window.innerWidth);
    this.canvas.height = Math.floor(window.innerHeight);
    this.canvas.style.width = `${window.innerWidth}px`;
    this.canvas.style.height = `${window.innerHeight}px`;
  }

  frame(time) {
    const dt = Math.min(0.05, (time - this.lastTime) / 1000 || 0);
    this.lastTime = time;
    this.update(dt);
    this.draw();
    requestAnimationFrame((nextTime) => this.frame(nextTime));
  }

  update(dt) {
    if (this.state === "running") {
      this.ai.forEach((controller) => controller.update(dt, this));
      this.applyLeaderKeyboardControl();
      this.teams.forEach((team) => this.updateTeam(dt, team));
      this.units.forEach((unit) => unit.updateMotion(dt, this));
      this.updateCapture(dt);
      this.removeDeadUnits();
      this.updateEffects(dt);
      this.checkEndConditions();
    } else {
      this.updateEffects(dt);
    }
    this.camera.update(dt, this);
    this.ui.update(dt, this);
  }

  updateTeam(dt, team) {
    team.updateLeaderCooldown(dt);
    const alive = team.aliveUnits;
    const owned = team.ownedTileCount(this.map.tiles);
    team.eliminated = alive.length === 0 && owned === 0;
    if (team.eliminated || alive.length >= MAX_UNITS_PER_TEAM) return;

    const interval = team.spawnInterval(this.map.tiles);
    if (!Number.isFinite(interval)) {
      team.spawnTimer = 0;
      return;
    }

    team.spawnTimer += dt;
    if (team.spawnTimer >= interval) {
      team.spawnTimer = 0;
      this.spawnUnit(team);
    }
  }

  spawnInitialTeam(team) {
    for (let i = 0; i < INITIAL_UNITS; i += 1) {
      const angle = (i / INITIAL_UNITS) * Math.PI * 2;
      const radius = 24 + (i % 3) * 16;
      this.spawnUnit(
        team,
        team.spawn.x + Math.cos(angle) * radius,
        team.spawn.y + Math.sin(angle) * radius,
        i === 0,
      );
    }
  }

  spawnUnit(team, x = null, y = null, forceLeader = false) {
    const isLeader = forceLeader || team.shouldNextSpawnBeLeader();
    const px = x ?? team.spawn.x + rand(-28, 28);
    const py = y ?? team.spawn.y + rand(-28, 28);
    const unit = new Unit(team, px, py, isLeader);
    if (isLeader) team.leaderAlive = true;
    team.units.push(unit);
    this.units.push(unit);
    this.addSpawnEffect(px, py, team.color);
    return unit;
  }

  updateCapture(dt) {
    this.map.tiles.forEach((tile) => {
      const onTile = this.units.filter((unit) => {
        if (unit.dead || unit.command.tileId !== tile.id) return false;
        return unit.isCapturing(this);
      });
      const byTeam = new Map();
      onTile.forEach((unit) => {
        byTeam.set(unit.teamId, (byTeam.get(unit.teamId) || 0) + 1);
      });

      tile.captureUnitCount = onTile.length;

      if (byTeam.size !== 1) return;
      const [teamId, count] = [...byTeam.entries()][0];
      if (tile.ownerId === teamId) {
        tile.captureProgress = 0;
        tile.captureTeamId = null;
        return;
      }

      if (tile.captureTeamId !== teamId) {
        tile.captureTeamId = teamId;
        tile.captureProgress = 0;
      }

      const captureTime = clamp(BASE_CAPTURE_TIME - (count - 1), MIN_CAPTURE_TIME, BASE_CAPTURE_TIME);
      tile.captureProgress += dt / captureTime;
      if (tile.captureProgress >= 1) {
        tile.ownerId = teamId;
        tile.captureProgress = 0;
        tile.captureTeamId = null;
        this.addCaptureEffect(tile.x, tile.y, this.teams[teamId].color);
      }
    });
  }

  applyLeaderKeyboardControl() {
    const leader = this.playerTeam.aliveUnits.find((unit) => unit.isLeader);
    if (!leader) return;
    const move = this.input.leaderMoveVector();
    if (move.active) {
      leader.setCommand({ type: "manual", x: move.x, y: move.y, source: "player" });
      leader.selected = true;
      return;
    }
    if (leader.command.type === "manual") {
      leader.setCommand({ type: "idle", source: "player" });
    }
  }

  removeDeadUnits() {
    const dead = this.units.filter((unit) => unit.dead);
    if (dead.length === 0) return;
    dead.forEach((unit) => {
      this.addDefeatEffect(unit.x, unit.y, unit.team.color);
      if (unit.isLeader) unit.team.onLeaderDeath();
      if (unit.killCreditTeamId === this.playerTeam.id && unit.teamId !== this.playerTeam.id) {
        this.playerTeam.coins += unit.isLeader ? KILL_COINS * 2 : KILL_COINS;
      }
    });
    this.units = this.units.filter((unit) => !unit.dead);
    this.teams.forEach((team) => {
      team.units = team.units.filter((unit) => !unit.dead);
    });
  }

  findAttackTarget(unit) {
    let best = null;
    let bestScore = Infinity;
    this.units.forEach((other) => {
      if (other.dead || other.teamId === unit.teamId) return;
      const d = distance(unit, other);
      if (d <= UNIT.attackRange + other.radius) {
        const score = d + other.hp * 0.04 - (other.isLeader ? 8 : 0);
        if (score < bestScore) {
          best = other;
          bestScore = score;
        }
      }
    });
    return best;
  }

  separationVector(unit) {
    let x = 0;
    let y = 0;
    this.units.forEach((other) => {
      if (other === unit || other.dead) return;
      const dx = unit.x - other.x;
      const dy = unit.y - other.y;
      const min = unit.radius + other.radius + 5;
      const d = Math.hypot(dx, dy);
      if (d > 0.001 && d < min) {
        const push = (min - d) / min;
        x += (dx / d) * push * 1.25;
        y += (dy / d) * push * 1.25;
      }
    });
    return { x, y };
  }

  countUnitsNear(x, y, radius, teamId) {
    return this.units.filter((unit) => {
      if (unit.dead || unit.teamId !== teamId) return false;
      return Math.hypot(unit.x - x, unit.y - y) <= radius;
    }).length;
  }

  getUnit(id) {
    return this.units.find((unit) => unit.id === id);
  }

  selectedUnits() {
    return this.playerTeam.aliveUnits.filter((unit) => unit.selected);
  }

  setSelectedUnits(units) {
    this.playerTeam.aliveUnits.forEach((unit) => {
      unit.selected = units.includes(unit);
    });
  }

  selectionCenter() {
    const selected = this.selectedUnits();
    if (selected.length === 0) return null;
    return averagePoint(selected);
  }

  playerCenter() {
    const alive = this.playerTeam.aliveUnits;
    if (alive.length === 0) return null;
    return averagePoint(alive);
  }

  toggleFocusMode() {
    this.focusMode = !this.focusMode;
  }

  upgradeCost(type) {
    const level = type === "speed" ? this.playerTeam.speedLevel : this.playerTeam.attackLevel;
    return 24 + level * 18;
  }

  buyUpgrade(type) {
    const cost = this.upgradeCost(type);
    if (this.playerTeam.coins < cost) return;
    this.playerTeam.coins -= cost;
    if (type === "speed") this.playerTeam.speedLevel += 1;
    if (type === "attack") this.playerTeam.attackLevel += 1;
    this.showToast(type === "speed" ? "Speed upgraded" : "Strength upgraded");
  }

  showToast(text) {
    this.ui.showToast(text);
  }

  checkEndConditions() {
    const playerEliminated = this.playerTeam.aliveUnits.length === 0 && this.playerTeam.ownedTileCount(this.map.tiles) === 0;
    if (playerEliminated) {
      this.endMatch(false, "Your team has no active students and no captured plus tiles.");
      return;
    }

    const allTiles = this.map.tiles.every((tile) => tile.ownerId === this.playerTeam.id);
    const allAisGone = this.teams.filter((team) => !team.isPlayer).every((team) => {
      return team.aliveUnits.length === 0 && team.ownedTileCount(this.map.tiles) === 0;
    });
    if (allTiles) this.endMatch(true, "Every plus tile belongs to North Hall.");
    if (allAisGone) this.endMatch(true, "All rival teams have been eliminated.");
  }

  endMatch(victory, reason) {
    this.state = "ended";
    this.ui.showEnd(victory, reason);
  }

  updateEffects(dt) {
    this.effects.forEach((effect) => {
      effect.life -= dt;
      effect.age += dt;
    });
    this.effects = this.effects.filter((effect) => effect.life > 0);
  }

  addHitEffect(x, y, color) {
    this.effects.push({ type: "hit", x, y, color, life: 0.35, age: 0, max: 0.35 });
  }

  addSpawnEffect(x, y, color) {
    this.effects.push({ type: "spawn", x, y, color, life: 0.7, age: 0, max: 0.7 });
  }

  addCaptureEffect(x, y, color) {
    this.effects.push({ type: "capture", x, y, color, life: 0.9, age: 0, max: 0.9 });
  }

  addDefeatEffect(x, y, color) {
    this.effects.push({ type: "defeat", x, y, color, life: 0.75, age: 0, max: 0.75 });
  }

  draw() {
    const ctx = this.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.camera.apply(ctx);
    this.map.draw(ctx, this.teams);
    this.drawCommandLines(ctx);
    this.units.forEach((unit) => unit.draw(ctx, this.camera));
    this.drawEffects(ctx);
    this.input.draw(ctx);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  drawCommandLines(ctx) {
    this.selectedUnits().forEach((unit) => {
      const command = unit.command;
      let target = null;
      if (command.type === "move" || command.type === "regroup") target = { x: command.x, y: command.y };
      if (command.type === "capture" || command.type === "defend") target = this.map.getTile(command.tileId);
      if (command.type === "chase") target = this.getUnit(command.targetId);
      if (!target) return;
      ctx.save();
      ctx.strokeStyle = withAlpha(unit.team.color, 0.45);
      ctx.setLineDash([10, 10]);
      ctx.lineWidth = 2 / this.camera.zoom;
      ctx.beginPath();
      ctx.moveTo(unit.x, unit.y);
      ctx.lineTo(target.x, target.y);
      ctx.stroke();
      ctx.restore();
    });
  }

  drawEffects(ctx) {
    this.effects.forEach((effect) => {
      const t = effect.age / effect.max;
      ctx.save();
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = effect.color;
      ctx.fillStyle = effect.color;
      if (effect.type === "hit") {
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 10 + t * 18, 0, Math.PI * 2);
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      if (effect.type === "spawn") {
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 18 + t * 40, 0, Math.PI * 2);
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      if (effect.type === "capture") {
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 35 + t * 65, 0, Math.PI * 2);
        ctx.lineWidth = 8;
        ctx.stroke();
      }
      if (effect.type === "defeat") {
        for (let i = 0; i < 8; i += 1) {
          const angle = (i / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(effect.x + Math.cos(angle) * t * 32, effect.y + Math.sin(angle) * t * 32, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    });
  }
}

function averagePoint(points) {
  const sum = points.reduce((acc, point) => {
    acc.x += point.x;
    acc.y += point.y;
    return acc;
  }, { x: 0, y: 0 });
  return { x: sum.x / points.length, y: sum.y / points.length };
}
