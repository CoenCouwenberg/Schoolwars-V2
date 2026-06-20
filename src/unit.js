import { UNIT, WORLD_SIZE } from "./constants.js";
import { clamp, normalize, withAlpha } from "./utils.js";

let nextUnitId = 1;

export class Unit {
  constructor(team, x, y, isLeader = false) {
    this.id = nextUnitId++;
    this.team = team;
    this.teamId = team.id;
    this.x = x;
    this.y = y;
    this.vx = 0;
    this.vy = 0;
    this.radius = isLeader ? UNIT.radius + 4 : UNIT.radius;
    this.maxHp = isLeader ? Math.round(UNIT.maxHp * 1.35) : UNIT.maxHp;
    this.hp = this.maxHp;
    this.isLeader = isLeader;
    this.selected = false;
    this.dead = false;
    this.state = "idle";
    this.command = { type: "idle", source: "none" };
    this.attackCooldown = Math.random() * 0.3;
    this.anim = Math.random() * Math.PI * 2;
    this.hitFlash = 0;
    this.killCreditTeamId = null;
  }

  get speed() {
    const upgrade = this.team.isPlayer ? 1 + this.team.speedLevel * 0.08 : 1;
    return UNIT.speed * upgrade * (this.isLeader ? 1.06 : 1);
  }

  get damage() {
    const upgrade = this.team.isPlayer ? 1 + this.team.attackLevel * 0.16 : 1;
    return UNIT.damage * upgrade * (this.isLeader ? 1.25 : 1);
  }

  setCommand(command) {
    this.command = { ...command };
    this.state = "idle";
  }

  takeDamage(amount, attacker) {
    if (this.dead) return;
    this.hp -= amount;
    this.hitFlash = 0.22;
    this.killCreditTeamId = attacker.teamId;
    if (this.hp <= 0) this.dead = true;
  }

  updateMotion(dt, scene) {
    if (this.dead) return;
    this.anim += dt * (this.state === "walk" ? 10 : 4);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.hitFlash = Math.max(0, this.hitFlash - dt);

    let desired = { x: 0, y: 0 };
    let targetDistance = Infinity;
    const command = this.command;

    if (command.type === "move" || command.type === "regroup") {
      const n = normalize(command.x - this.x, command.y - this.y);
      targetDistance = n.len;
      if (n.len > 10) desired = n;
      if (n.len <= 13) this.setCommand({ type: "idle", source: command.source });
    }

    if (command.type === "manual") {
      desired = { x: command.x, y: command.y };
      targetDistance = 0;
    }

    if (command.type === "capture" || command.type === "defend") {
      const tile = scene.map.getTile(command.tileId);
      if (!tile || tile.ownerId === this.teamId && command.type === "capture") {
        this.setCommand({ type: "idle", source: command.source });
      } else {
        const n = normalize(tile.x - this.x, tile.y - this.y);
        targetDistance = n.len;
        if (n.len > tile.radius * 0.45) desired = n;
      }
    }

    if (command.type === "chase") {
      const target = scene.getUnit(command.targetId);
      if (!target || target.dead) {
        this.setCommand({ type: "idle", source: command.source });
      } else {
        const n = normalize(target.x - this.x, target.y - this.y);
        targetDistance = n.len;
        if (n.len > UNIT.attackRange * 0.82) desired = n;
      }
    }

    const nearbyEnemy = scene.findAttackTarget(this);
    if (nearbyEnemy) {
      this.tryAttack(nearbyEnemy, scene);
      if (targetDistance > UNIT.attackRange && command.type === "idle") {
        const n = normalize(nearbyEnemy.x - this.x, nearbyEnemy.y - this.y);
        if (n.len < UNIT.aggroRange) desired = n;
      }
    }

    const sep = scene.separationVector(this);
    desired.x += sep.x;
    desired.y += sep.y;
    const normalized = normalize(desired.x, desired.y);
    const targetSpeed = normalized.len > 0 ? this.speed : 0;

    this.vx = normalized.x * targetSpeed;
    this.vy = normalized.y * targetSpeed;
    this.x = clamp(this.x + this.vx * dt, this.radius, WORLD_SIZE - this.radius);
    this.y = clamp(this.y + this.vy * dt, this.radius, WORLD_SIZE - this.radius);

    if (nearbyEnemy && this.attackCooldown > UNIT.attackCooldown - 0.15) {
      this.state = "fight";
    } else if (Math.hypot(this.vx, this.vy) > 8) {
      this.state = "walk";
    } else if (this.isCapturing(scene)) {
      this.state = "capture";
    } else {
      this.state = "idle";
    }
  }

  tryAttack(target, scene) {
    if (this.attackCooldown > 0 || target.teamId === this.teamId) return;
    this.attackCooldown = UNIT.attackCooldown;
    target.takeDamage(this.damage, this);
    scene.addHitEffect(target.x, target.y, this.team.color);
  }

  isCapturing(scene) {
    const command = this.command;
    if (command.type !== "capture" && command.type !== "defend") return false;
    const tile = scene.map.getTile(command.tileId);
    if (!tile || tile.ownerId === this.teamId) return false;
    const dx = this.x - tile.x;
    const dy = this.y - tile.y;
    return Math.hypot(dx, dy) <= tile.radius * 0.92;
  }

  draw(ctx, camera) {
    if (this.dead) return;
    const bob = Math.sin(this.anim) * (this.state === "walk" ? 2.5 : 1);
    const color = this.hitFlash > 0 ? "#ffffff" : this.team.color;
    const outline = this.isLeader ? "#fef3c7" : this.team.dark;

    ctx.save();
    ctx.translate(this.x, this.y + bob);

    if (this.selected) {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 9, 0, Math.PI * 2);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 2 / camera.zoom;
      ctx.stroke();
    }

    if (this.state === "capture") {
      ctx.beginPath();
      ctx.arc(0, 0, this.radius + 10 + Math.sin(this.anim) * 2, 0, Math.PI * 2);
      ctx.strokeStyle = withAlpha(this.team.color, 0.48);
      ctx.lineWidth = 4 / camera.zoom;
      ctx.stroke();
    }

    const legSwing = Math.sin(this.anim) * 5;
    ctx.lineCap = "round";
    ctx.strokeStyle = this.team.dark;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-5, this.radius - 3);
    ctx.lineTo(-8 + legSwing, this.radius + 8);
    ctx.moveTo(5, this.radius - 3);
    ctx.lineTo(8 - legSwing, this.radius + 8);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.lineWidth = this.isLeader ? 4 : 2.5;
    ctx.strokeStyle = outline;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(-4, -3, 2.1, 0, Math.PI * 2);
    ctx.arc(5, -3, 2.1, 0, Math.PI * 2);
    ctx.fillStyle = "#172033";
    ctx.fill();

    if (this.isLeader) {
      ctx.beginPath();
      ctx.moveTo(-9, -this.radius - 4);
      ctx.lineTo(0, -this.radius - 15);
      ctx.lineTo(9, -this.radius - 4);
      ctx.closePath();
      ctx.fillStyle = "#facc15";
      ctx.fill();
      ctx.strokeStyle = "#713f12";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (this.state === "fight") {
      ctx.beginPath();
      ctx.arc(12, -4, 10, -0.8, 0.9);
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    ctx.restore();

    const barW = this.isLeader ? 42 : 34;
    const barH = 5;
    const y = this.y - this.radius - (this.isLeader ? 24 : 15);
    ctx.fillStyle = "rgba(15, 23, 42, 0.72)";
    ctx.fillRect(this.x - barW / 2, y, barW, barH);
    ctx.fillStyle = this.hp > this.maxHp * 0.45 ? "#22c55e" : "#ef4444";
    ctx.fillRect(this.x - barW / 2, y, barW * (this.hp / this.maxHp), barH);
  }
}
